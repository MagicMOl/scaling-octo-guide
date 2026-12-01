// 云同步客户端：把本机灵感推上去，并把服务端的合并结果拉回来
// 约定：
//   POST {base}/api/ideas/sync  { userId, items:[{id,text,status,createdAt,updatedAt,analysis}] }
//   → { ok:true, accepted:[id], rejected:[id], server:[item] }
// 没有配置同步地址时不做任何网络请求，开关保持「未配置」
(function (global) {
  'use strict';

  var URL_KEY = 'zuoguo.syncUrl';
  var USER_KEY = 'zuoguo.syncUser';

  function base() {
    try { return (localStorage.getItem(URL_KEY) || '').replace(/\/+$/, ''); } catch (e) { return ''; }
  }
  function setBase(url) {
    try { localStorage.setItem(URL_KEY, String(url || '').replace(/\/+$/, '')); } catch (e) {}
  }
  function user() {
    try { return localStorage.getItem(USER_KEY) || ''; } catch (e) { return ''; }
  }
  function setUser(id) {
    try { localStorage.setItem(USER_KEY, String(id || '')); } catch (e) {}
  }
  function configured() { return Boolean(base() && user()); }

  // 把本机条目整理成同步载荷（只带必要字段）
  function toPayload(items) {
    return (items || []).map(function (x) {
      return {
        id: x.id,
        text: x.text,
        status: x.status,
        createdAt: x.createdAt,
        updatedAt: x.updatedAt || x.createdAt || Date.now(),
        analysis: x.analysis || null,
      };
    });
  }

  // 合并服务端结果：以 updatedAt 较新者为准
  function merge(local, remote) {
    var map = new Map();
    (local || []).forEach(function (x) { map.set(x.id, x); });
    (remote || []).forEach(function (r) {
      var cur = map.get(r.id);
      if (!cur || (r.updatedAt || 0) >= (cur.updatedAt || cur.createdAt || 0)) map.set(r.id, r);
    });
    return Array.from(map.values());
  }

  async function syncOnce(store) {
    if (!configured()) return { ok: false, error: { code: 'not_configured' } };
    var local = await store.listIdeas();
    var res;
    try {
      var r = await fetch(base() + '/api/ideas/sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId: user(), items: toPayload(local) }),
      });
      var json = await r.json().catch(function () { return {}; });
      if (!r.ok || !json || json.ok !== true) {
        return { ok: false, error: { code: (json && json.error && json.error.code) || 'http_' + r.status } };
      }
      res = { ok: true, accepted: json.accepted || [], server: json.server || [] };
    } catch (e) {
      return { ok: false, error: { code: 'network', message: String(e && e.message || e) } };
    }

    // 把服务端较新的条目写回本机
    var merged = merge(local, res.server);
    var changed = 0;
    for (var i = 0; i < merged.length; i += 1) {
      var m = merged[i];
      var cur = local.find(function (x) { return x.id === m.id; });
      if (!cur) {
        // 服务端独有的条目：仅当本机已有它的 id 时不重复插入
        continue;
      }
      if ((m.updatedAt || 0) > (cur.updatedAt || cur.createdAt || 0)) {
        await store.setStatus(m.id, m.status, m.analysis);
        changed += 1;
      }
    }
    return { ok: true, pushed: res.accepted.length, updated: changed, total: merged.length };
  }

  global.RL_CLOUD_SYNC = {
    base: base, setBase: setBase, user: user, setUser: setUser,
    configured: configured, toPayload: toPayload, merge: merge, syncOnce: syncOnce,
  };
})(typeof window !== 'undefined' ? window : globalThis);
