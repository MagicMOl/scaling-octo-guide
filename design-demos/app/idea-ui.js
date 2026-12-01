/* 灵感库并入主原型：给每台手机挂载列表、记录、判断、背景卡与隐私 */
(function () {
  'use strict';
  var store = window.RL_IDEA_STORE;
  var api = window.RL_IDEA_API;
  var CTX_KEY = 'zuoguo.ctx.v1';
  function t(zh) { return (window.RL_I18N && window.RL_I18N.t) ? window.RL_I18N.t(zh) : zh; }

  var VERDICT = { worth: ['值得做', '可以做'], maybe: ['放一放', '先放一放'], not_worth: ['不值得', '不建议做'] };

  function loadCtx() { try { return JSON.parse(localStorage.getItem(CTX_KEY) || '{}'); } catch (e) { return {}; } }
  function saveCtx(c) { try { localStorage.setItem(CTX_KEY, JSON.stringify(c)); } catch (e) {} }
  function ctxFilled(c) { return ['doing','assets','direction'].filter(function (k) { return c && c[k]; }).length + (c && c.hoursWeek ? 1 : 0); }
  function ago(ts) { var d = Math.floor((Date.now() - ts) / 86400000); return d <= 0 ? '今天' : d === 1 ? '昨天' : d < 7 ? d + ' 天前' : Math.floor(d / 7) + ' 周前'; }
  function label(s) { return { pending: '待判断', worth: '值得做', maybe: '放一放', not_worth: '不值得' }[s] || '待判断'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]; }); }

  function mount(phone) {
    var scr = phone.querySelector('.scr[data-name="idea"]');
    if (!scr || scr.dataset.mounted) return;
    scr.dataset.mounted = '1';

    var listEl = scr.querySelector('[data-list]');
    var countEl = scr.querySelector('[data-count]');
    var pill = scr.querySelector('[data-ctx-pill]');
    var sheetCompose = scr.querySelector('[data-sheet="compose"]');
    var sheetDetail = scr.querySelector('[data-sheet="detail"]');
    var sheetCtx = scr.querySelector('[data-sheet="ctx"]');
    var sheetPriv = scr.querySelector('[data-sheet="privacy"]');
    var current = null;

    function open(sheet) { sheet.classList.add('on'); }
    function close(sheet) { sheet.classList.remove('on'); }
    function closeAll() { [sheetCompose, sheetDetail, sheetCtx, sheetPriv].forEach(close); }

    function labelCapture() {
      var el = scr.querySelector('[data-compose]');
      if (el) el.textContent = '＋ ' + t('记一条灵感，想到什么就写什么');
    }

    function refreshPill() {
      var n = ctxFilled(loadCtx());
      pill.textContent = n ? '背景 已填 ' + n + ' 项' : '背景 未填';
      pill.classList.toggle('on', n > 0);
    }

    function render(items) {
      if (!items.length) { listEl.innerHTML = '<div class="idea-empty">还没有灵感，点上面记一条</div>'; }
      else {
        listEl.innerHTML = items.map(function (it) {
          return '<div class="idea-item" data-id="' + it.id + '">'
            + '<div class="t">' + esc(it.text) + '</div>'
            + '<div class="m"><i class="dot ' + (it.status === 'worth' ? 'worth' : '') + '"></i>' + ago(it.createdAt) + ' · ' + t(label(it.status)) + '</div>'
            + '</div>';
        }).join('');
      }
      var pending = items.filter(function (x) { return x.status === 'pending'; }).length;
      countEl.textContent = window.RL_I18N && window.RL_I18N.lang && window.RL_I18N.lang() === 'en'
        ? pending + ' ' + t('条待判断 · 想法只存在这台手机')
        : pending + ' 条待判断 · 想法只存在这台手机';
      var chips = scr.querySelectorAll('.idea-chip');
      var worthN = items.filter(function (x) { return x.status === 'worth'; }).length;
      var parkN = items.filter(function (x) { return x.status === 'maybe'; }).length;
      if (chips[0]) chips[0].textContent = t('待判断') + ' ' + pending;
      if (chips[1]) chips[1].textContent = t('值得做') + ' ' + worthN;
      if (chips[2]) chips[2].textContent = t('放一放') + ' ' + parkN;
    }

    function refresh() { return store.listIdeas().then(render); }

    function showDetail(item) {
      current = item;
      var a = item.analysis && item.analysis.verdict ? item.analysis : null;
      var v = document.querySelector('.idea-verdict');
      var card = scr.querySelector('[data-verdict]');
      var pair = VERDICT[a ? a.verdict : 'pending'] || VERDICT.maybe;
      card.classList.toggle('maybe', !a || a.verdict !== 'worth');
      scr.querySelector('[data-verdict-text]').textContent = pair[0];
      scr.querySelector('[data-head]').textContent = (a && a.headline) || '点「出发判断」看看结论';
      var body = scr.querySelector('[data-body]');
      if (!a) {
        body.innerHTML = '<div class="kv"><div><i>原文</i><span>' + esc(item.text) + '</span></div></div>';
      } else {
        body.innerHTML = '<div class="kv">'
          + '<div><i>原文</i><span>' + esc(item.text) + '</span></div>'
          + '<div><i>价值点</i><span>' + esc(a.valuePoint || '') + '</span></div>'
          + '<div><i>评分</i><span>需求 ' + (a.scores && a.scores.need) + ' · 差异 ' + (a.scores && a.scores.diff) + ' · 可做 ' + (a.scores && a.scores.doable) + '</span></div>'
          + (a.evidence && a.evidence[0] ? '<div><i>依据</i><span>' + esc(a.evidence[0].text) + '</span></div>' : '')
          + (a.missing ? '<div><i>最缺</i><span>' + esc(a.missing) + '</span></div>' : '')
          + (a.nextStep ? '<div><i>7 天内</i><span>' + esc(a.nextStep) + '</span></div>' : '')
          + '</div>' + (a.demo ? '<div class="idea-fine">这次没连上服务，显示的是演示结论</div>' : '');
      }
      open(sheetDetail);
    }

    function judge(text, done) {
      api.analyze(text, loadCtx()).then(function (res) {
        if (res.ok && res.data && res.data.verdict) {
          store.setStatus(current.id, api.statusOf(res.data.verdict), res.data).then(function (upd) {
            refresh(); showDetail(upd); if (done) done(true);
          });
        } else {
          var demo = { v: 1, verdict: 'maybe', headline: '演示结论：没连上服务，先按待判断处理', valuePoint: '—', scores: { need: 3, diff: 2, doable: 3 }, evidence: [{ type: 'user', text: text }], missing: '一次成功的判断', nextStep: '稍后重试判断', demo: true };
          store.setStatus(current.id, 'maybe', demo).then(function (upd) { refresh(); showDetail(upd); if (done) done(false); });
        }
      });
    }

    // 事件
    scr.querySelector('[data-compose]').onclick = function () { open(sheetCompose); };
    scr.querySelector('[data-ctx-pill]').onclick = function () {
      var c = loadCtx();
      scr.querySelectorAll('[data-ctx]').forEach(function (el) { el.value = c[el.dataset.ctx] || ''; });
      open(sheetCtx);
    };

    listEl.addEventListener('click', function (e) {
      var el = e.target.closest('.idea-item');
      if (!el) return;
      store.getIdea(el.dataset.id).then(function (it) { if (it) showDetail(it); });
    });

    scr.querySelector('[data-save]').onclick = function () {
      var t = scr.querySelector('[data-input]').value.trim();
      if (!t) return;
      scr.querySelector('[data-input]').value = '';
      close(sheetCompose);
      store.addIdea({ text: t }).then(refresh);
    };

    scr.querySelector('[data-judge]').onclick = function () {
      var t = scr.querySelector('[data-input]').value.trim();
      if (!t) return;
      scr.querySelector('[data-input]').value = '';
      close(sheetCompose);
      store.addIdea({ text: t }).then(function (item) {
        current = item;
        judge(t, function () {});
      });
    };

    scr.querySelector('[data-park]').onclick = function () {
      if (!current) return;
      store.setStatus(current.id, 'maybe').then(function () { close(sheetDetail); refresh(); });
    };

    scr.querySelector('[data-promote]').onclick = function () {
      if (!current) return;
      var item = current;
      store.setStatus(item.id, 'worth').then(function () {
        try {
          localStorage.setItem('zuoguo.handoff.v1', JSON.stringify({ text: item.text, verdict: (item.analysis && item.analysis.verdict) || 'maybe', ctx: loadCtx(), at: Date.now() }));
        } catch (e) {}
        close(sheetDetail);
        // 同页跳立项：交给 data-go 机制
        var tab = phone.querySelector('.tab[data-tab="project"]');
        if (tab) tab.click();
        if (window.RL_IDEA_HANDOFF) window.RL_IDEA_HANDOFF.applyNow();
      });
    };

    scr.querySelector('[data-ctx-save]').onclick = function () {
      var c = {};
      scr.querySelectorAll('[data-ctx]').forEach(function (el) {
        var k = el.dataset.ctx;
        if (k === 'hoursWeek') { var n = Number(el.value); c.hoursWeek = Number.isFinite(n) && n > 0 ? Math.min(168, Math.round(n)) : null; }
        else c[k] = el.value.trim().slice(0, 40);
      });
      saveCtx(c); refreshPill(); close(sheetCtx);
    };
    scr.querySelector('[data-ctx-skip]').onclick = function () { close(sheetCtx); };

    scr.querySelector('[data-export]').onclick = function () {
      store.exportAll().then(function (dump) {
        var blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'zuoguo-ideas.json';
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      });
    };
    var armed = false;
    scr.querySelector('[data-clear]').onclick = function () {
      var b = scr.querySelector('[data-clear]');
      if (!armed) { armed = true; b.textContent = '确认删除？'; setTimeout(function () { armed = false; b.textContent = '删除全部'; }, 3500); return; }
      store.clearAll().then(function () { armed = false; b.textContent = '已删除'; refresh(); });
    };

    // 云端同步：点一下执行一次，未配置则提示
    var syncRow = scr.querySelector('[data-sync-row]');
    if (syncRow) {
      syncRow.onclick = function () {
        var state = scr.querySelector('[data-sync-state]');
        var sync = window.RL_CLOUD_SYNC;
        if (!sync || !sync.configured()) {
          if (state) state.textContent = '未配置同步地址';
          return;
        }
        if (state) state.textContent = '同步中…';
        sync.syncOnce(store).then(function (r) {
          if (state) {
            state.textContent = r.ok
              ? ('已同步 · 推送 ' + r.pushed + ' · 更新 ' + r.updated)
              : ('同步失败 · ' + (r.error && r.error.code));
          }
          refresh();
        });
      };
    }

    [sheetCompose, sheetDetail, sheetCtx, sheetPriv].forEach(function (sh) {
      sh.addEventListener('click', function (e) { if (e.target === sh) close(sh); });
    });

    // 首次使用灌一份示例（只在库为空时执行）
    store.seedIfEmpty([
      { text: '给老人做一个大字版记账，子女能远程看', status: 'pending', daysAgo: 3 },
      { text: '租相机按天算，学生党拍作业用', status: 'worth', daysAgo: 7 },
      { text: '做一个只记录好事的日记，不好的不存', status: 'maybe', daysAgo: 14 },
      { text: '帮小餐馆把菜单做成扫码能改的', status: 'pending', daysAgo: 21 },
    ]).then(function () {
      refresh();
      refreshPill();
    window.addEventListener('dipian:lang', function () { labelCapture(); refresh(); refreshPill(); });
    });
  }

  window.RL_IDEA_UI = { mount: mount };
})();
