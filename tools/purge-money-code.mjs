// 彻底清理 phone.js 里的资金相关代码：下单合计、单价回填、投资浮层、我的页订单金额
import fs from 'node:fs';

const f = 'design-demos/app/phone.js';
let s = fs.readFileSync(f, 'utf8');
const startLen = s.length;

// 1 我的页订单状态文案
s = s.replace("el.textContent = '¥27,197 · ' + (delivered ? '已到货' : '运输中');",
  "el.textContent = (delivered ? '已到货' : '运输中');");

// 2 下单合计：不再累加金额
const recalcStart = s.indexOf('const recalc = () => {');
if (recalcStart >= 0) {
  const recalcEnd = s.indexOf('};', recalcStart);
  if (recalcEnd > recalcStart) {
    s = s.slice(0, recalcStart) + 'const recalc = () => {};' + s.slice(recalcEnd + 2);
  }
}

// 3 选中商家时的单价回填
const priceLine = s.indexOf("if (priceEl) priceEl.textContent = '¥'");
if (priceLine >= 0) {
  const lineStart = s.lastIndexOf('\n', priceLine);
  const lineEnd = s.indexOf('\n', priceLine);
  s = s.slice(0, lineStart) + s.slice(lineEnd);
}

// 4 投资浮层整段（含 ¥ 与估值文案）
const invStart = s.indexOf('// 投资信息展示（不做资金流）');
if (invStart >= 0) {
  const invEnd = s.indexOf('wrap.appendChild(phone);', invStart);
  if (invEnd > invStart) {
    s = s.slice(0, invStart) + s.slice(invEnd);
  }
}

fs.writeFileSync(f, s, 'utf8');

const left = (s.match(/¥/g) || []).length;
console.log(JSON.stringify({
  removedBytes: startLen - s.length,
  yenLeft: left,
  invGone: !s.includes('投资信息展示'),
}, null, 1));
