// 清理记录页留痕：封面文案、封面去向、立项编号、我的页入口、展板说明
import fs from 'node:fs';

function patch(file, pairs) {
  let s = fs.readFileSync(file, 'utf8');
  let n = 0;
  for (const [from, to] of pairs) {
    if (s.includes(from)) { s = s.split(from).join(to); n += 1; }
  }
  fs.writeFileSync(file, s, 'utf8');
  return n;
}

const tpl = 'design-demos/app/templates.js';
let n1 = patch(tpl, [
  // 封面点击去向（原先进记录页）
  ['<div class=\\"cov2\\" data-go=\\"film\\">', '<div class=\\"cov2\\" data-go=\\"project\\">'],
  // 封面文案：没有经历页了，改成指向灵感库
  ['<div class=\\"cov2-author\\">25 号底片</div>', '<div class=\\"cov2-author\\">做过</div>'],
  ['<p class=\\"cov2-sub\\">十一年，四格已显影<br>还剩二十一格，等你走到</p>',
   '<p class=\\"cov2-sub\\">记一条灵感，看它值不值得做<br>再拆成能开工的清单</p>'],
  ['<span>轻触开始</span>', '<span>开始记录</span>'],
  // 立项页的旧编号
  ['<div class=\\"fnum\\">第 25 格</div>', ''],
  // 我的页：去掉指向记录页的入口
  ['<div data-go=\\"film\\"><span>我的底片</span><em>十一年 · 5 格</em></div>', ''],
]);

// 展板说明：七屏 → 六屏
const shell = 'design-demos/dir-1-v7.html';
let n2 = patch(shell, [
  ['玻璃拟态版 · 按 film-25.kui-4.fig 换皮 · 七屏（另「我的」为第八屏）', '玻璃拟态版 · 六屏：封面 + 项目五步（「我的」另计）'],
  ['底部四个导航（封面 / 底片 / 项目 / 我）', '底部三个导航（封面 / 项目 / 我）'],
]);

// 英文词条同步
const i18n = 'design-demos/app/i18n.js';
let n3 = patch(i18n, [
  ['"十一年，四格已显影": "Eleven years, four frames developed"', '"记一条灵感，看它值不值得做": "One line in, a verdict out"'],
  ['"轻触开始": "Tap to start"', '"开始记录": "Start capturing"'],
  ['"25 号底片": "Frame 25"', '"做过": "Zuoguo"'],
]);

console.log(JSON.stringify({ templates: n1, shell: n2, i18n: n3 }, null, 1));
