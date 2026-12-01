// run-ui 适配：资金页已删、步骤四项、索引前移
import fs from 'node:fs';

const f = 'qa/run-ui.mjs';
let s = fs.readFileSync(f, 'utf8');

// 索引：confirm / track 由 P(6) 前移为 P(5)
s = s.split('P(6)').join('P(5)');

// TC-29/30 重写：资金页移除 + 我的页无金额
const oldBlock = /  const invText = await P\(4\)\.innerText\(\)\.catch\(\(\) => ''\);[\s\S]*?rec\('TC-30'[^\n]*\n/;
const newBlock = [
  "  const investLeft = await p0().locator('.scr[data-name=\"invest\"]').count();",
  "  rec('TC-29', '资金页已移除', investLeft === 0, '残留 ' + investLeft);",
  "  const meText = await P(0).locator('.scr[data-name=\"me\"]').innerText().catch(() => '');",
  "  const meMoney = /¥|股份|投资/.test(meText);",
  "  rec('TC-30', '我的页无金额与股权', !meMoney, meMoney ? '仍有金额或股权' : '干净');",
  "  const stepCount = await p0().locator('.scr[data-name=\"project\"] .steps span').count();",
  "  rec('TC-31', '项目步骤为四项', stepCount === 4, stepCount + ' 项');",
  '',
].join('\n');
if (oldBlock.test(s)) s = s.replace(oldBlock, newBlock);
else console.log('警告：TC-29 区块未匹配');

fs.writeFileSync(f, s, 'utf8');
console.log(JSON.stringify({
  noInvest: s.includes('资金页已移除'),
  steps4: s.includes('TC-31'),
  idx5: s.includes('P(5)'),
  oldGone: !s.includes('TC-29\', \'投资页无募资类词汇'),
}, null, 1));
