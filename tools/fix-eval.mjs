// 一次性修复：评测脚本里被字面量 \n 破坏的一行
import fs from 'node:fs';

const p = 'eval/run-idea.mjs';
let s = fs.readFileSync(p, 'utf8');

const good = [
  'const valueRows = rows.filter((x) => x.cat === \'value\');',
  '// 真价值样本不要求一定 worth，但绝不该被判 not_worth',
  'const valueRecall = valueRows.filter((x) => x.verdict !== \'not_worth\').length / Math.max(1, valueRows.length);',
].join('\n');

const start = s.indexOf('const valueRows = rows.filter');
const end = s.indexOf('const rejectRows = rows.filter');
if (start < 0 || end < 0) {
  console.error('定位失败');
  process.exit(1);
}
s = s.slice(0, start) + good + '\n' + s.slice(end);
fs.writeFileSync(p, s, 'utf8');
console.log('已修复，片段预览：');
console.log(s.slice(start, start + 260));
