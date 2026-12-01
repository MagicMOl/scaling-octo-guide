// 下单页：去掉金额计算与单价回填，只保留商家选择
import fs from 'node:fs';

const f = 'design-demos/app/phone.js';
let s = fs.readFileSync(f, 'utf8');
const before = s;

// 1 合计改为固定文案，不再累加金额
s = s.replace(
  `    const sumEl = phone.querySelector('.sum2');
    const recalc = () => {
      let total = 0;
      phone.querySelectorAll('.item2').forEach((it) => {
        const p = it.querySelector('.shop.on');
        if (p) total += Number(p.dataset.price);
      });
      if (sumEl) sumEl.textContent = '¥' + total.toLocaleString('en-US');
    };`,
  `    // 已去掉金额：合计处只显示件数与发货方式，不再累加价格
    const recalc = () => {};`
);

// 2 选中商家时不再回填单价
s = s.replace(
  `          const priceEl = it.querySelector('.price');`,
  `          const priceEl = null; // 不再展示单价`
);

fs.writeFileSync(f, s, 'utf8');
console.log(JSON.stringify({
  changed: s !== before,
  stillSum: /sum2.*¥/.test(s),
  recalcEmpty: s.includes('const recalc = () => {};'),
}, null, 1));
