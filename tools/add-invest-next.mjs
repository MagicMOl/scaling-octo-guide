// 预算页补一个「下一步：选型」，让流程能连续走完
import fs from 'node:fs';

const f = 'design-demos/app/templates.js';
let s = fs.readFileSync(f, 'utf8');

const anchor = '<div class=\\"fine\\" style=\\"margin-top: 10px;\\">行情数据为演示用途 · 实际情况请自行核实</div>';
const add = anchor + '\n      <button class=\\"allin\\" data-go=\\"tech\\" style=\\"margin-top: 14px;\\">下一步：选型</button>';

if (!s.includes('下一步：选型')) {
  if (!s.includes(anchor)) throw new Error('找不到投资页 fine 锚点');
  s = s.split(anchor).join(add);
  fs.writeFileSync(f, s, 'utf8');
}

// 英文词条
const i18n = 'design-demos/app/i18n.js';
let e = fs.readFileSync(i18n, 'utf8');
if (!e.includes('"下一步：选型":')) {
  e = e.replace('};', '  "下一步：选型": "Next: build list",\n};');
  fs.writeFileSync(i18n, e, 'utf8');
}

console.log(JSON.stringify({
  added: fs.readFileSync(f, 'utf8').includes('下一步：选型'),
  i18n: fs.readFileSync(i18n, 'utf8').includes('Next: build list'),
}, null, 1));
