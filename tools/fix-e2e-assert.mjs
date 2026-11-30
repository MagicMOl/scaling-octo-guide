// 修正 e2e 里最后一处断言：用当前实际条数而不是刷新时的条数
import fs from 'node:fs';

const p = 'qa/run-idea-e2e.mjs';
let s = fs.readFileSync(p, 'utf8');

const before = "rec('本机条数与存储一致', new RegExp(`${afterReload} 条`).test(priv), priv.match(/\\d+ 条/)?.[0] || '');";
const after = "rec('本机条数与存储一致', new RegExp(parked.total + ' 条').test(priv), (priv.match(/\\d+ 条/) || [])[0] || '');";

if (!s.includes(before)) {
  console.error('未找到目标行');
  process.exit(1);
}
s = s.replace(before, after);
fs.writeFileSync(p, s, 'utf8');
console.log('ok');
