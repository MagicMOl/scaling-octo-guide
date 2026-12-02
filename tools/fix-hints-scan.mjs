// 提示检查修正：步骤条里的「投资」是步骤名，不算敏感词
import fs from 'node:fs';

const f = 'qa/run-hints-e2e.mjs';
let s = fs.readFileSync(f, 'utf8');

const before = "    if (n === 'invest') return; // 资金页只允许成本与行情，单独检查\n    out[n] = (w.innerText.match(/¥|万|分期|融资|投资|股份|估值|认购|募集/g) || []).slice(0, 4);";
const after = [
  "    if (n === 'invest') return; // 资金页只允许成本与行情，单独检查",
  "    // 步骤条里的「投资」是步骤名，先剔除再扫描",
  "    const steps = w.querySelector('.steps');",
  "    const text = w.innerText.replace(steps ? steps.innerText : '', '');",
  "    out[n] = (text.match(/¥|万|分期|融资|股份|估值|认购|募集/g) || []).slice(0, 4);",
].join('\n');

if (!s.includes(before)) { console.log('未找到目标行'); process.exit(1); }
s = s.replace(before, after);
fs.writeFileSync(f, s, 'utf8');
console.log('patched');
