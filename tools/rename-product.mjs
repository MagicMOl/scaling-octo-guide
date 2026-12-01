// 产品名更名：做过 → 奇思妙想（只改产品名出现处，保留「做过的事」这类动词用法）
import fs from 'node:fs';

const edits = [
  // 主原型外壳
  ['design-demos/dir-1-v7.html', [
    ['<title>做过 · 个人经历与项目孵化</title>', '<title>奇思妙想 · 个人经历与项目孵化</title>'],
    ['<h1>做过</h1>', '<h1>奇思妙想</h1>'],
    ['<div class="mbar"><b>做过</b>', '<div class="mbar"><b>奇思妙想</b>'],
  ]],
  // 封面 chip（模板里是转义引号）
  ['design-demos/app/templates.js', [
    ['<div class=\\"cov2-author\\">做过</div>', '<div class=\\"cov2-author\\">奇思妙想</div>'],
  ]],
  // 英文词条
  ['design-demos/app/i18n.js', [
    ['"做过": "Zuoguo"', '"奇思妙想": "Bright Ideas"'],
  ]],
  // 灵感库原型
  ['design-demos/ui-idea/index.html', [
    ['<title>灵感库 · 做过</title>', '<title>灵感库 · 奇思妙想</title>'],
    ['做过 · 灵感库', '奇思妙想 · 灵感库'],
  ]],
  // 隐私页
  ['design-demos/privacy.html', [
    ['<title>隐私政策 · 做过</title>', '<title>隐私政策 · 奇思妙想</title>'],
    ['<div class="kicker">做过 · 隐私政策</div>', '<div class="kicker">奇思妙想 · 隐私政策</div>'],
  ]],
  // 招募页
  ['index.html', [
    ['<title>找 10 个人 · 做过内测</title>', '<title>找 10 个人 · 奇思妙想内测</title>'],
    ['<div class="kicker">做过 · 内测招募</div>', '<div class="kicker">奇思妙想 · 内测招募</div>'],
    ['<p><b>做过</b> · 个人经历档案与项目孵化 · 当前为内测版本</p>', '<p><b>奇思妙想</b> · 个人经历档案与项目孵化 · 当前为内测版本</p>'],
  ]],
  // 指引页
  ['guide/index.html', [
    ['<title>内测指引 · 做过</title>', '<title>内测指引 · 奇思妙想</title>'],
    ['<div class="kicker">做过 · 内测指引</div>', '<div class="kicker">奇思妙想 · 内测指引</div>'],
    ['<p><b>做过</b> · 内测版 · 有任何问题直接找我，不用客气。</p>', '<p><b>奇思妙想</b> · 内测版 · 有任何问题直接找我，不用客气。</p>'],
  ]],
  // 软著脚本
  ['tools/build-softcopyright-pdf.mjs', [
    ["const NAME = '做过个人经历与项目孵化系统';", "const NAME = '奇思妙想个人经历与项目孵化系统';"],
    ["const SHORT = '做过';", "const SHORT = '奇思妙想';"],
  ]],
  ['tools/build-manual-v2.mjs', [
    ["const NAME = '做过个人经历与项目孵化系统';", "const NAME = '奇思妙想个人经历与项目孵化系统';"],
    ["const SHORT = '做过';", "const SHORT = '奇思妙想';"],
  ]],
  // 隐私政策正文
  ['docs/隐私政策.md', [
    ['# 做过 · 隐私政策', '# 奇思妙想 · 隐私政策'],
  ]],
];

let changed = 0;
for (const [file, pairs] of edits) {
  if (!fs.existsSync(file)) { console.log('缺文件', file); continue; }
  let s = fs.readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (s.includes(from)) { s = s.split(from).join(to); changed += 1; }
  }
  fs.writeFileSync(file, s, 'utf8');
}

// manifest 名称
const mf = 'design-demos/manifest.webmanifest';
if (fs.existsSync(mf)) {
  let m = fs.readFileSync(mf, 'utf8');
  m = m.replace(/"name":\s*"[^"]*"/, '"name": "奇思妙想 · 个人经历档案"');
  m = m.replace(/"short_name":\s*"[^"]*"/, '"short_name": "奇思妙想"');
  fs.writeFileSync(mf, m, 'utf8');
  changed += 2;
}

console.log(JSON.stringify({ changed }, null, 1));
