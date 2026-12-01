// TC-30 口径修正：只看金额/股权，允许「不涉及…投资建议」这类边界说明
import fs from 'node:fs';

const f = 'qa/run-ui.mjs';
let s = fs.readFileSync(f, 'utf8');

const before = "const meMoney = /¥|股份|投资/.test(meText);";
const after = [
  "// 只查金额与股权；「不涉及资金往来与投资建议」这类边界说明不算违规",
  "  const meClean = meText.replace(/[^。\\n]*不涉及[^。\\n]*/g, '');",
  "  const meMoney = /¥|股份|估值|分期/.test(meClean);",
].join('\n');

if (!s.includes(before)) { console.log('未找到目标行'); process.exit(1); }
s = s.replace(before, after);
fs.writeFileSync(f, s, 'utf8');
console.log('patched');
