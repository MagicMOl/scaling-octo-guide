// 测试口径：资金页保留（成本+行情），其余页面仍无金额
import fs from 'node:fs';

// ---------- 1 run-ui ----------
const uf = 'qa/run-ui.mjs';
let u = fs.readFileSync(uf, 'utf8');

// 索引：invest=4, tech=5, order=6
u = u.split('P(4)').join('P(5)').split('P(5)').join('P(6)'); // 注意顺序会连锁，下面再修

// 上面两行会连锁，改用逐行精确修正
u = fs.readFileSync(uf, 'utf8');
u = u.replace(/const investLeft = await p0\(\)[\s\S]*?rec\('TC-31'[^\n]*\n/, [
  "  const investScr = await p0().locator('.scr[data-name=\"invest\"]').count();",
  "  rec('TC-29', '资金页保留成本与行情', investScr === 1, '资金页 ' + investScr);",
  "  const meText = await p0().locator('.scr[data-name=\"me\"]').innerText().catch(() => '');",
  "  const meClean = meText.replace(/[^。\\n]*不涉及[^。\\n]*/g, '');",
  "  const meMoney = /¥|股份|估值|分期/.test(meClean);",
  "  rec('TC-30', '我的页无金额与股权', !meMoney, meMoney ? '仍有金额或股权' : '干净');",
  "  const stepCount = await p0().locator('.scr[data-name=\"project\"] .steps span').count();",
  "  rec('TC-31', '项目步骤为五项', stepCount === 5, stepCount + ' 项');",
  "  const invText = await P(4).innerText().catch(() => '');",
  "  const invClean = invText.replace(/[^。\\n]*不涉及[^。\\n]*/g, '');",
  "  const invBad = /认购|募集|估值|出让|回购|分红|投资人/.test(invClean);",
  "  rec('TC-34', '资金页无融资类词汇', !invBad, invBad ? '命中' : '未出现');",
  "  const hasMarket = /市场行情/.test(invText) && /投入明细/.test(invText);",
  "  rec('TC-35', '资金页含行情与投入明细', hasMarket, hasMarket ? '两块都在' : '缺失');",
  '',
].join('\n'));

// 展板 7 台
u = u.replace("rec('TC-47', '拉宽后回到展板', phonesBack === 6, `展板 ${phonesBack}`);",
  "rec('TC-47', '拉宽后回到展板', phonesBack === 7, `展板 ${phonesBack}`);");

fs.writeFileSync(uf, u, 'utf8');

// ---------- 2 hints e2e：扫描时排除资金页 ----------
const hf = 'qa/run-hints-e2e.mjs';
let h = fs.readFileSync(hf, 'utf8');
h = h.replace(
  "    out[n] = (w.innerText.match(/¥|万|分期|融资|投资|股份|估值|认购|募集/g) || []).slice(0, 4);",
  "    if (n === 'invest') return; // 资金页只允许成本与行情，单独检查\n    out[n] = (w.innerText.match(/¥|万|分期|融资|投资|股份|估值|认购|募集/g) || []).slice(0, 4);"
);
h = h.replace(
  "rec('六屏无资金敏感词', dirty.length === 0, dirty.length ? JSON.stringify(dirty) : '全部干净');",
  [
    "rec('除资金页外无资金敏感词', dirty.length === 0, dirty.length ? JSON.stringify(dirty) : '全部干净');",
    "  const invText = await page.evaluate(() => {",
    "    const s = document.querySelector('.scr[data-name=\"invest\"]');",
    "    return s ? s.innerText : '';",
    "  });",
    "  const invClean = invText.replace(/[^。\\n]*不涉及[^。\\n]*/g, '');",
    "  rec('资金页无融资类词汇', !/认购|募集|估值|出让|回购|分红|投资人/.test(invClean), invClean.includes('认购') ? '命中' : '未出现');",
    "  rec('资金页明说不涉及资金往来', /不涉及任何资金往来/.test(invText), '');",
  ].join('\n')
);
fs.writeFileSync(hf, h, 'utf8');

console.log(JSON.stringify({
  ui: fs.readFileSync(uf, 'utf8').includes('TC-34'),
  hints: fs.readFileSync(hf, 'utf8').includes('除资金页外'),
}, null, 1));
