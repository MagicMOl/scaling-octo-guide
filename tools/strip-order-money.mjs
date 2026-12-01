// 下单页去金额：删掉 recalc 的累加与 ¥ 文案，并清理残留的投资代码块
import fs from 'node:fs';

const f = 'design-demos/app/phone.js';
let s = fs.readFileSync(f, 'utf8');
const before = s.length;

// 1 合计不再累加金额
const oldRecalc = `    // 商家比价
    const sumEl = phone.querySelector('.sum2');
    const recalc = () => {
      let total = 0;
      phone.querySelectorAll('.item2').forEach((it) => {
        const p = it.querySelector('.shop.on');
        if (p) total += Number(p.dataset.price);
      });
      if (sumEl) sumEl.textContent = '¥' + total.toLocaleString('en-US');
    };`;
const newRecalc = `    // 已去掉金额：合计处只显示件数与发货方式，选择商家不再影响文案
    const recalc = () => {};`;
s = s.replace(oldRecalc, newRecalc);

// 2 单价回填那行删掉
s = s.replace(
  "          const priceEl = null; // 不再展示单价\n          if (priceEl) priceEl.textContent = '¥' + Number(sh.dataset.price).toLocaleString('en-US');\n",
  ''
);

fs.writeFileSync(f, s, 'utf8');
console.log(JSON.stringify({
  grew: s.length - before,
  noYen: !s.includes("'¥'"),
  recalcEmpty: s.includes('const recalc = () => {};'),
}, null, 1));
