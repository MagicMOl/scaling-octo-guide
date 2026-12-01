/* 灵感的本机存储：IndexedDB 优先，降级到 localStorage
   设计约束：
   - 只存本机，任何情况下都不发网络请求
   - 没有 indexedDB（极少数环境）时降级，接口保持一致
   - 列表排序：待判断在前，其余按时间倒序
   用法：window.RL_IDEA_STORE.addIdea({text}) 等，全部返回 Promise */
(function (global) {
  'use strict';

  var DB_NAME = 'zuoguo';
  var DB_VERSION = 1;
  var STORE = 'ideas';
  var LS_KEY = 'zuoguo.ideas.v1';

  var dbPromise = null;
  var seedInFlight = null;

  function hasIDB() {
    try { return typeof indexedDB !== 'undefined' && indexedDB !== null; } catch (e) { return false; }
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE)) {
          var os = db.createObjectStore(STORE, { keyPath: 'id' });
          os.createIndex('status', 'status', { unique: false });
          os.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('idb_open_failed')); };
    });
    return dbPromise;
  }

  function tx(db, mode) {
    return db.transaction(STORE, mode).objectStore(STORE);
  }

  function reqToPromise(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  // ---------- 降级实现 ----------
  function lsAll() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (e) { return []; }
  }
  function lsSave(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function makeId() {
    return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  // 排序：pending 优先，其余按创建时间倒序
  function sortIdeas(list) {
    return list.slice().sort(function (a, b) {
      var ap = a.status === 'pending' ? 0 : 1;
      var bp = b.status === 'pending' ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  // ---------- 对外接口 ----------
  function addIdea(input) {
    var text = String((input && input.text) || '').trim().slice(0, 300);
    if (!text) return Promise.reject(new Error('empty_text'));
    var item = {
      id: makeId(),
      text: text,
      status: 'pending',
      createdAt: Date.now(),
      analysis: null,
    };
    if (!hasIDB()) {
      var l = lsAll(); l.push(item); lsSave(l);
      return Promise.resolve(item);
    }
    return openDB().then(function (db) {
      return reqToPromise(tx(db, 'readwrite').add(item)).then(function () { return item; });
    });
  }

  function listIdeas() {
    if (!hasIDB()) return Promise.resolve(sortIdeas(lsAll()));
    return openDB().then(function (db) {
      return reqToPromise(tx(db, 'readonly').getAll()).then(function (rows) {
        return sortIdeas(rows || []);
      });
    });
  }

  function getIdea(id) {
    if (!hasIDB()) return Promise.resolve(lsAll().filter(function (x) { return x.id === id; })[0] || null);
    return openDB().then(function (db) {
      return reqToPromise(tx(db, 'readonly').get(id)).then(function (r) { return r || null; });
    });
  }

  function setStatus(id, status, analysis) {
    return getIdea(id).then(function (cur) {
      if (!cur) throw new Error('not_found');
      var next = Object.assign({}, cur, { status: status });
      if (analysis !== undefined) next.analysis = analysis;
      if (!hasIDB()) {
        var l = lsAll().map(function (x) { return x.id === id ? next : x; });
        lsSave(l);
        return next;
      }
      return openDB().then(function (db) {
        return reqToPromise(tx(db, 'readwrite').put(next)).then(function () { return next; });
      });
    });
  }

  function removeIdea(id) {
    if (!hasIDB()) {
      lsSave(lsAll().filter(function (x) { return x.id !== id; }));
      return Promise.resolve(true);
    }
    return openDB().then(function (db) {
      return reqToPromise(tx(db, 'readwrite').delete(id)).then(function () { return true; });
    });
  }

  function clearAll() {
    if (!hasIDB()) { lsSave([]); return Promise.resolve(true); }
    return openDB().then(function (db) {
      return reqToPromise(tx(db, 'readwrite').clear()).then(function () { return true; });
    });
  }

  function counts() {
    return listIdeas().then(function (list) {
      var c = { total: list.length, pending: 0, worth: 0, maybe: 0, not_worth: 0 };
      list.forEach(function (x) {
        if (c[x.status] !== undefined) c[x.status] += 1;
      });
      return c;
    });
  }

  function exportAll() {
    return listIdeas().then(function (list) {
      return { v: 1, app: 'zuoguo', exportedAt: new Date().toISOString(), ideas: list };
    });
  }

  // 首次使用灌入示例，避免空界面；只在库为空时执行
  // 多台手机同时挂载时会并发调用，这里加单飞锁，并容忍主键冲突
  function seedIfEmpty(seed) {
    if (seedInFlight) return seedInFlight;
    seedInFlight = seedOnce(seed).then(function (r) { seedInFlight = null; return r; })
      .catch(function (e) { seedInFlight = null; throw e; });
    return seedInFlight;
  }

  function seedOnce(seed) {
    return listIdeas().then(function (list) {
      if (list.length > 0) return list;
      var now = Date.now();
      var items = (seed || []).map(function (s, i) {
        return {
          id: 'seed' + i,
          text: s.text,
          status: s.status || 'pending',
          createdAt: now - (s.daysAgo || i) * 86400000,
          analysis: null,
        };
      });
      if (!hasIDB()) {
        lsSave(items);
        return sortIdeas(items);
      }
      return openDB().then(function (db) {
        var store = tx(db, 'readwrite');
        return Promise.all(items.map(function (it) {
          return reqToPromise(store.add(it)).catch(function (err) {
            // 并发灌入时同 id 会冲突，忽略即可
            if (err && err.name === 'ConstraintError') return null;
            throw err;
          });
        }))
          .then(function () { return sortIdeas(items); });
      });
    });
  }

  global.RL_IDEA_STORE = {
    addIdea: addIdea,
    listIdeas: listIdeas,
    getIdea: getIdea,
    setStatus: setStatus,
    removeIdea: removeIdea,
    clearAll: clearAll,
    counts: counts,
    exportAll: exportAll,
    seedIfEmpty: seedIfEmpty,
    _hasIDB: hasIDB,
  };
})(typeof window !== 'undefined' ? window : globalThis);
