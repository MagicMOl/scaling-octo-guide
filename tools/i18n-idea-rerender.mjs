// 语言事件 + 灵感屏按语言重绘
import fs from 'node:fs';

// ---------- 1 i18n.js：切语言时派发事件 ----------
const i18nFile = 'design-demos/app/i18n.js';
let s = fs.readFileSync(i18nFile, 'utf8');
if (!s.includes('dipian:lang')) {
  const re = /(    syncLangUI\(\);\r?\n    translateAll\(\);\r?\n)(  \})/;
  if (re.test(s)) {
    s = s.replace(re, '$1    window.dispatchEvent(new Event(\'dipian:lang\'));\n$2');
    fs.writeFileSync(i18nFile, s, 'utf8');
  }
}
const eventOk = fs.readFileSync(i18nFile, 'utf8').includes('dipian:lang');

// ---------- 2 idea-ui.js：用 t() 渲染 + 监听语言变化 ----------
const uiFile = 'design-demos/app/idea-ui.js';
let u = fs.readFileSync(uiFile, 'utf8');

if (!u.includes('RL_I18N')) {
  // 取词函数
  u = u.replace(
    "  var VERDICT = {",
    "  function t(zh) { return (window.RL_I18N && window.RL_I18N.t) ? window.RL_I18N.t(zh) : zh; }\n\n  var VERDICT = {"
  );
  // 列表与计数文案走 t()
  u = u.replace("label(it.status)", "t(label(it.status))");
  u = u.replace(
    "countEl.textContent = pending + ' 条待判断 · 想法只存在这台手机';",
    "countEl.textContent = window.RL_I18N && window.RL_I18N.lang && window.RL_I18N.lang() === 'en'\n        ? pending + ' ' + t('条待判断 · 想法只存在这台手机')\n        : pending + ' 条待判断 · 想法只存在这台手机';"
  );
  // 语言切换后重绘
  u = u.replace(
    "    refresh();\n    refreshPill();",
    "    window.addEventListener('dipian:lang', function () { refresh(); refreshPill(); });\n\n    refresh();\n    refreshPill();"
  );
  fs.writeFileSync(uiFile, u, 'utf8');
}

console.log(JSON.stringify({
  event: eventOk,
  t: fs.readFileSync(uiFile, 'utf8').includes('function t(zh)'),
  listener: fs.readFileSync(uiFile, 'utf8').includes("dipian:lang"),
}, null, 1));
