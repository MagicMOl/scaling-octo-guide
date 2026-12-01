// 收尾：展板说明与记录页副标（原标题换了，副标的「越往上越近」已不成立）
import fs from 'node:fs';

const pairs = [
  ['二　底片 · 螺旋上升（tab 2）', '二　记录 · 奇思妙想（tab 2）'],
  ['越往上越近。点开任意一格，照片可以随时插进去。', '点开任意一年可以补记，照片会自动归到对应年份。'],
];

const files = [
  'design-demos/app/cover.js',
  'design-demos/app/templates.js',
  'design-demos/app/i18n.js',
];

let total = 0;
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  let s = fs.readFileSync(f, 'utf8');
  let n = 0;
  for (const [from, to] of pairs) {
    if (s.includes(from)) { s = s.split(from).join(to); n += 1; }
  }
  if (n) { fs.writeFileSync(f, s, 'utf8'); total += n; console.log(f, '替换', n, '处'); }
}

// 英文词条同步
const en = [
  ['"二　底片 · 螺旋上升（tab 2）": "2 Film · spiralling up (tab 2)"', '"二　记录 · 奇思妙想（tab 2）": "2 Log · Bright ideas (tab 2)"'],
  ['"越往上越近。点开任意一格，照片可以随时插进去。": "The higher you go, the closer you get. Tap any frame to add photos."', '"点开任意一年可以补记，照片会自动归到对应年份。": "Tap any year to add notes; photos are filed by year automatically."'],
];
const i18n = 'design-demos/app/i18n.js';
let s = fs.readFileSync(i18n, 'utf8');
let n2 = 0;
for (const [from, to] of en) {
  if (s.includes(from)) { s = s.split(from).join(to); n2 += 1; }
}
if (n2) fs.writeFileSync(i18n, s, 'utf8');
console.log(JSON.stringify({ total, i18nEn: n2 }, null, 1));
