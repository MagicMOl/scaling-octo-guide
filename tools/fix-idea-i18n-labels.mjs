// 灵感屏：记录入口与筛选标签改为按语言拼接
import fs from 'node:fs';

const f = 'design-demos/app/idea-ui.js';
let s = fs.readFileSync(f, 'utf8');

// 1 记录入口
if (!s.includes("t('记一条灵感，想到什么就写什么')")) {
  s = s.replace(
    "    function refreshPill() {",
    "    function labelCapture() {\n      var el = scr.querySelector('[data-compose]');\n      if (el) el.textContent = '＋ ' + t('记一条灵感，想到什么就写什么');\n    }\n\n    function refreshPill() {"
  );
  s = s.replace(
    "    window.addEventListener('dipian:lang', function () { refresh(); refreshPill(); });",
    "    window.addEventListener('dipian:lang', function () { labelCapture(); refresh(); refreshPill(); });"
  );
  s = s.replace(
    "    refresh();\n    refreshPill();",
    "    labelCapture();\n    refresh();\n    refreshPill();"
  );
}

// 2 筛选标签：用 t() + 数字
s = s.replace(
  "      if (chips[0]) chips[0].textContent = '待判断 ' + pending;\n      if (chips[1]) chips[1].textContent = '值得做 ' + items.filter(function (x) { return x.status === 'worth'; }).length;\n      if (chips[2]) chips[2].textContent = '放一放 ' + items.filter(function (x) { return x.status === 'maybe'; }).length;",
  [
    "      var worthN = items.filter(function (x) { return x.status === 'worth'; }).length;",
    "      var parkN = items.filter(function (x) { return x.status === 'maybe'; }).length;",
    "      if (chips[0]) chips[0].textContent = t('待判断') + ' ' + pending;",
    "      if (chips[1]) chips[1].textContent = t('值得做') + ' ' + worthN;",
    "      if (chips[2]) chips[2].textContent = t('放一放') + ' ' + parkN;",
  ].join('\n')
);

fs.writeFileSync(f, s, 'utf8');
console.log(JSON.stringify({
  capture: fs.readFileSync(f, 'utf8').includes("t('记一条灵感"),
  chips: fs.readFileSync(f, 'utf8').includes("t('待判断') + ' ' + pending"),
}, null, 1));
