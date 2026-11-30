// 接入同意逻辑：首次弹出、勾选才能继续、可拒绝 AI、可回看
import fs from 'node:fs';

const page = 'design-demos/ui-idea/index.html';
let html = fs.readFileSync(page, 'utf8');
const start = html.indexOf('<script>\n(function () {');
const end = html.indexOf('</script>', start);
let script = html.slice(start + '<script>\n'.length, end);

const logic = [
  '  // ---------- 首次同意 ----------',
  "  var CONSENT_KEY = 'zuoguo.consent.v1';",
  '  function loadConsent() {',
  "    try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null'); } catch (e) { return null; }",
  '  }',
  '  function saveConsent(obj) {',
  '    try { localStorage.setItem(CONSENT_KEY, JSON.stringify(obj)); } catch (e) {}',
  '  }',
  '  function aiEnabled() {',
  '    var c = loadConsent();',
  '    return !c || c.ai !== false; // 没同意过时默认按同意处理，但界面会挡',
  '  }',
  '  function showConsent() {',
  "    var box = document.getElementById('consent');",
  '    if (!box) return;',
  "    box.classList.add('on');",
  "    var check = document.getElementById('consentCheck');",
  "    var ok = document.getElementById('consentOk');",
  '    check.checked = false;',
  '    ok.disabled = true;',
  '    check.onchange = function () { ok.disabled = !check.checked; };',
  '    ok.onclick = function () {',
  '      saveConsent({ v: 1, ai: true, at: Date.now() });',
  "      box.classList.remove('on');",
  "      toast('已记录你的选择');",
  '    };',
  "    document.getElementById('consentNoAi').onclick = function () {",
  '      saveConsent({ v: 1, ai: false, at: Date.now() });',
  "      box.classList.remove('on');",
  "      var sw = document.getElementById('swAI');",
  "      if (sw) sw.classList.remove('on');",
  "      toast('已关闭 AI 判断，仍可记录与查看');",
  '    };',
  '  }',
  '',
  '  // ---------- 启动 ----------',
].join('\n');

if (!script.includes('showConsent()')) {
  script = script.replace('  // ---------- 启动 ----------', logic);
  // 启动时：没同意就弹
  script = script.replace(
    "  ]).then(function () {\n    refresh();\n    refreshCtxPill();\n    refreshPrivacy();\n  });",
    "  ]).then(function () {\n    refresh();\n    refreshCtxPill();\n    refreshPrivacy();\n    if (!loadConsent()) showConsent();\n  });"
  );
  // 判断入口尊重 AI 开关
  script = script.replace(
    "    store.addIdea({ text: text }).then(function (item) {\n      var anim = playDrop(1050);",
    "    if (!aiEnabled()) {\n      store.addIdea({ text: text }).then(function () {\n        refresh();\n        toast('AI 判断已关闭，这条已保存，可在隐私里打开');\n      });\n      return;\n    }\n    store.addIdea({ text: text }).then(function (item) {\n      var anim = playDrop(1050);"
  );
  // 隐私中心：加两个入口
  script = script.replace(
    "  document.getElementById('exportBtn').onclick = function () {",
    [
      "  var policyBtn = document.getElementById('policyBtn');",
      "  if (policyBtn) policyBtn.onclick = function () { window.open('../privacy.html', '_blank'); };",
      "  var consentBtn = document.getElementById('consentBtn');",
      "  if (consentBtn) consentBtn.onclick = function () { showConsent(); };",
      '',
      "  document.getElementById('exportBtn').onclick = function () {",
    ].join('\n')
  );
}

html = html.slice(0, start + '<script>\n'.length) + script + html.slice(end);

// 隐私中心加按钮
if (!html.includes('id="policyBtn"')) {
  html = html.replace(
    '        <button class="pbtn" id="exportBtn">导出全部数据（JSON）</button>',
    [
      '        <button class="pbtn" id="exportBtn">导出全部数据（JSON）</button>',
      '        <button class="pbtn" id="policyBtn">查看隐私政策</button>',
      '        <button class="pbtn" id="consentBtn">重新查看首次说明</button>',
    ].join('\n')
  );
}

fs.writeFileSync(page, html, 'utf8');
fs.writeFileSync('design-demos/ui-idea/app-script.js', script, 'utf8');

console.log(JSON.stringify({
  hasConsentLogic: html.includes('function showConsent'),
  gatesAI: html.includes('if (!aiEnabled())'),
  hasPolicyBtn: html.includes('id="policyBtn"'),
  hasConsentBtn: html.includes('id="consentBtn"'),
}, null, 1));
