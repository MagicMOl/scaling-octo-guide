// 投资页：补两个小标题，强调色移到「前 6 个月合计」
import fs from 'node:fs';

const tplFile = 'design-demos/app/templates.js';
let t = fs.readFileSync(tplFile, 'utf8');
if (!t.includes('idea-inv-lab')) {
  t = t.replace('<div class=\\"plist\\">', '<div class=\\"idea-inv-lab\\">市场行情</div><div class=\\"plist\\">');
  t = t.replace('<div class=\\"terms\\">', '<div class=\\"idea-inv-lab\\">投入明细</div><div class=\\"terms\\">');
  fs.writeFileSync(tplFile, t, 'utf8');
}

const cssFile = 'design-demos/app/theme-glass-rest.css';
let c = fs.readFileSync(cssFile, 'utf8');
if (!c.includes('.idea-inv-lab')) {
  c += [
    '',
    '/* 投资页小标题（市场行情 / 投入明细） */',
    '.scr[data-name="invest"] .idea-inv-lab { margin: 18px 0 8px; font-size: 13px; font-weight: 600; color: var(--g-ink) !important; }',
    '',
  ].join('\n');
}
// 强调卡从第 2 张改到第 3 张
c = c.replace(
  '.scr[data-name="invest"] .round > div:nth-child(2) {',
  '.scr[data-name="invest"] .round > div:nth-child(3) {'
);
c = c.replace(
  '.scr[data-name="invest"] .round > div:nth-child(2) b { color: #f4f5f6 !important; }',
  '.scr[data-name="invest"] .round > div:nth-child(3) b { color: #f4f5f6 !important; }'
);
c = c.replace(
  '.scr[data-name="invest"] .round > div:nth-child(2) span { color: rgba(255, 255, 255, .72) !important; }',
  '.scr[data-name="invest"] .round > div:nth-child(3) span { color: rgba(255, 255, 255, .72) !important; }'
);
fs.writeFileSync(cssFile, c, 'utf8');

console.log(JSON.stringify({
  labels: fs.readFileSync(tplFile, 'utf8').includes('idea-inv-lab'),
  dark3: fs.readFileSync(cssFile, 'utf8').includes('div:nth-child(3) {'),
}, null, 1));
