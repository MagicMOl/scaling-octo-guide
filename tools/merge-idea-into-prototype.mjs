// 把灵感库并进主原型：新增模板、样式、挂载脚本
import fs from 'node:fs';

// ---------- 1 新增模板 tpl-idea ----------
const tplFile = 'design-demos/app/templates.js';
let tpl = fs.readFileSync(tplFile, 'utf8');

if (!tpl.includes('"tpl-idea"')) {
  const html = [
    '<div class="scr" data-name="idea">',
    '  <div class="idea-page">',
    '    <div class="idea-hd">',
    '      <div><div class="kicker">灵感</div><div class="idea-title-h">灵感库</div></div>',
    '      <div class="idea-ctx" data-ctx-pill>背景 未填</div>',
    '    </div>',
    '    <div class="idea-sub" data-count>0 条待判断 · 想法只存在这台手机</div>',
    '    <div class="idea-capture" data-compose>＋ 记一条灵感，想到什么就写什么</div>',
    '    <div class="idea-chips">',
    '      <div class="idea-chip on">待判断</div><div class="idea-chip">值得做</div><div class="idea-chip">放一放</div>',
    '    </div>',
    '    <div class="idea-list" data-list></div>',
    '  </div>',
    '  <!-- 记录浮层 -->',
    '  <div class="idea-sheet" data-sheet="compose">',
    '    <div class="idea-sheet-in">',
    '      <div class="idea-sheet-h">想到什么？</div>',
    '      <textarea data-input placeholder="一句话就行，比如：给外卖骑手做一个雨天路线提醒"></textarea>',
    '      <div class="idea-row"><button class="idea-btn ghost" data-save>先存着</button><button class="idea-btn solid" data-judge>现在就判断</button></div>',
    '    </div>',
    '  </div>',
    '  <!-- 判断结果浮层 -->',
    '  <div class="idea-sheet" data-sheet="detail">',
    '    <div class="idea-sheet-in tall">',
    '      <div class="idea-verdict" data-verdict>',
    '        <div class="k">判断结果</div><div class="v" data-verdict-text>待判断</div><div class="h" data-head></div>',
    '      </div>',
    '      <div class="idea-body" data-body></div>',
    '      <div class="idea-row">',
    '        <button class="idea-btn ghost" data-park>放一放</button>',
    '        <button class="idea-btn solid" data-promote>带去做方案</button>',
    '      </div>',
    '      <div class="idea-fine"><b>AI 生成</b> 仅供参考，不构成投资或商业建议</div>',
    '    </div>',
    '  </div>',
    '  <!-- 背景卡浮层 -->',
    '  <div class="idea-sheet" data-sheet="ctx">',
    '    <div class="idea-sheet-in">',
    '      <div class="idea-sheet-h">背景</div>',
    '      <div class="idea-fine" style="margin:0 0 10px">填了判断会贴合你；不填也能用，只是建议更通用</div>',
    '      <input data-ctx="doing" placeholder="你在做什么，例：在一家 20 人的公司做产品">',
    '      <input data-ctx="assets" placeholder="手里有什么，例：会写代码，认识两个设计师">',
    '      <input data-ctx="hoursWeek" type="number" placeholder="每周能投入几小时，例：10">',
    '      <input data-ctx="direction" placeholder="想去的方向，例：想做面向个人的小工具">',
    '      <div class="idea-row"><button class="idea-btn ghost" data-ctx-skip>先跳过</button><button class="idea-btn solid" data-ctx-save>保存</button></div>',
    '    </div>',
    '  </div>',
    '  <!-- 隐私浮层 -->',
    '  <div class="idea-sheet" data-sheet="privacy">',
    '    <div class="idea-sheet-in">',
    '      <div class="idea-sheet-h">隐私</div>',
    '      <div class="idea-kv"><div><span>灵感</span><b data-pv-total>0 条</b></div><div><span>已判断</span><b data-pv-done>0 条</b></div><div><span>云端</span><b>未登录 · 未开启同步</b></div></div>',
    '      <div class="idea-fine" style="margin-top:10px">灵感只存在这台手机；判断时正文发给模型，服务端不保存。</div>',
    '      <div class="idea-row"><button class="idea-btn ghost" data-export>导出 JSON</button><button class="idea-btn ghost danger" data-clear>删除全部</button></div>',
    '    </div>',
    '  </div>',
    '</div>',
  ].join('');
  tpl = tpl.replace(/\n\};\n\n\(function injectTemplates/, ',\n  "tpl-idea": ' + JSON.stringify(html) + '\n};\n\n(function injectTemplates');
  fs.writeFileSync(tplFile, tpl, 'utf8');
}

// ---------- 2 样式 ----------
const cssFile = 'design-demos/app/theme-glass-idea.css';
if (!fs.existsSync(cssFile)) {
  fs.writeFileSync(cssFile, `/* 灵感库（并入主原型）：列表 / 记录 / 判断 / 背景卡 / 隐私 */
.scr[data-name="idea"] .idea-page { padding: 0 24px 96px; height: 100%; overflow-y: auto; }
.scr[data-name="idea"] .idea-page::-webkit-scrollbar { width: 0; }
.idea-hd { display: flex; align-items: flex-start; justify-content: space-between; margin-top: 22px; }
.idea-title-h { font-size: 26px; font-weight: 700; letter-spacing: -.01em; margin-top: 4px; }
.idea-ctx {
  height: 28px; padding: 0 12px; border-radius: 14px; display: inline-flex; align-items: center;
  background: rgba(255,255,255,.55); font-size: 11px; color: var(--g-sec); cursor: pointer;
}
.idea-ctx.on { background: var(--g-dark); color: #fff; }
.idea-sub { margin-top: 6px; font-size: 12px; color: var(--g-ter); }
.idea-capture {
  margin-top: 16px; height: 54px; padding: 0 16px; border-radius: 18px; display: flex; align-items: center;
  background: rgba(255,255,255,.62); backdrop-filter: blur(26px); box-shadow: var(--g-shadow);
  font-size: 13px; color: var(--g-ter); cursor: pointer;
}
.idea-chips { display: flex; gap: 8px; margin-top: 14px; }
.idea-chip { height: 28px; padding: 0 12px; border-radius: 14px; font-size: 11px; color: var(--g-sec); background: rgba(255,255,255,.45); display: flex; align-items: center; }
.idea-chip.on { background: var(--g-dark); color: #fff; font-weight: 600; }
.idea-list { margin-top: 12px; display: grid; gap: 12px; }
.idea-item { padding: 14px; border-radius: 18px; background: var(--g-card); backdrop-filter: blur(26px); box-shadow: var(--g-shadow); cursor: pointer; }
.idea-item .t { font-size: 13.5px; font-weight: 600; line-height: 1.5; }
.idea-item .m { margin-top: 6px; font-size: 11px; color: var(--g-ter); display: flex; align-items: center; gap: 6px; }
.idea-item .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--g-ter); }
.idea-item .dot.worth { background: var(--g-dark); }
.idea-empty { padding: 26px 14px; text-align: center; font-size: 12px; color: var(--g-ter); }

/* 浮层 */
.idea-sheet { position: absolute; inset: 0; background: rgba(20,24,28,.28); backdrop-filter: blur(6px); display: none; z-index: 30; }
.idea-sheet.on { display: block; }
.idea-sheet-in {
  position: absolute; left: 0; right: 0; bottom: 0; padding: 20px 24px 26px;
  background: rgba(255,255,255,.94); backdrop-filter: blur(30px); border-radius: 24px 24px 0 0;
  max-height: 82%; overflow-y: auto;
}
.idea-sheet-in.tall { max-height: 92%; }
.idea-sheet-h { font-size: 15px; font-weight: 700; }
.idea-sheet textarea, .idea-sheet input {
  width: 100%; margin-top: 10px; border: 0; border-radius: 12px; padding: 12px;
  background: rgba(255,255,255,.75); font: 400 13px/1.6 inherit; color: var(--g-ink); outline: none;
}
.idea-sheet textarea { height: 86px; resize: none; }
.idea-row { display: flex; gap: 10px; margin-top: 14px; }
.idea-btn { flex: 1; height: 44px; border: 0; border-radius: 22px; font: 600 13px/1 inherit; cursor: pointer; }
.idea-btn.ghost { background: rgba(255,255,255,.75); color: var(--g-ink); }
.idea-btn.solid { background: var(--g-dark); color: #fff; }
.idea-btn.danger { color: #b03a28; }
.idea-verdict { padding: 16px; border-radius: 18px; background: var(--g-dark); color: #f4f5f6; }
.idea-verdict.maybe { background: rgba(255,255,255,.8); color: var(--g-ink); }
.idea-verdict .k { font-size: 10px; letter-spacing: .18em; opacity: .6; }
.idea-verdict .v { font-size: 26px; font-weight: 700; margin-top: 4px; }
.idea-verdict .h { font-size: 12px; margin-top: 4px; opacity: .72; }
.idea-body { margin-top: 12px; font-size: 12.5px; color: #43454b; line-height: 1.7; }
.idea-body b { color: var(--g-ink); }
.idea-body .kv { margin-top: 10px; display: grid; gap: 6px; }
.idea-body .kv div { display: flex; gap: 8px; }
.idea-body .kv i { flex: 0 0 auto; font-style: normal; color: var(--g-ter); min-width: 46px; font-size: 11px; }
.idea-fine { margin-top: 12px; font-size: 10.5px; color: var(--g-ter); line-height: 1.6; }
.idea-fine b { color: var(--g-ink); }
.idea-kv { display: grid; gap: 8px; margin-top: 10px; }
.idea-kv div { display: flex; justify-content: space-between; font-size: 12.5px; }
.idea-kv span { color: var(--g-sec); }
`, 'utf8');
}

// ---------- 3 挂载脚本 ----------
const uiFile = 'design-demos/app/idea-ui.js';
if (!fs.existsSync(uiFile)) {
  fs.writeFileSync(uiFile, `/* 灵感库并入主原型：给每台手机挂载列表、记录、判断、背景卡与隐私 */
(function () {
  'use strict';
  var store = window.RL_IDEA_STORE;
  var api = window.RL_IDEA_API;
  var CTX_KEY = 'zuoguo.ctx.v1';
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
            + '<div class="m"><i class="dot ' + (it.status === 'worth' ? 'worth' : '') + '"></i>' + ago(it.createdAt) + ' · ' + label(it.status) + '</div>'
            + '</div>';
        }).join('');
      }
      var pending = items.filter(function (x) { return x.status === 'pending'; }).length;
      countEl.textContent = pending + ' 条待判断 · 想法只存在这台手机';
      var chips = scr.querySelectorAll('.idea-chip');
      if (chips[0]) chips[0].textContent = '待判断 ' + pending;
      if (chips[1]) chips[1].textContent = '值得做 ' + items.filter(function (x) { return x.status === 'worth'; }).length;
      if (chips[2]) chips[2].textContent = '放一放 ' + items.filter(function (x) { return x.status === 'maybe'; }).length;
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

    [sheetCompose, sheetDetail, sheetCtx, sheetPriv].forEach(function (sh) {
      sh.addEventListener('click', function (e) { if (e.target === sh) close(sh); });
    });

    refresh();
    refreshPill();
  }

  window.RL_IDEA_UI = { mount: mount };
})();
`, 'utf8');
}

console.log(JSON.stringify({
  template: fs.readFileSync(tplFile, 'utf8').includes('"tpl-idea"'),
  css: fs.existsSync(cssFile),
  ui: fs.existsSync(uiFile),
}, null, 1));
