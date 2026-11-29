// 诊断：掩码后逐语句解析，定位第一个失败点
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.join(process.env.TEMP, 'pgsql-parse', 'package.json'));
const { parse } = require('pgsql-parser');

const sql = fs.readFileSync(path.resolve('contracts/migrations/001_init.sql'), 'utf8');
const masked = sql.replace(/\$\$[\s\S]*?\$\$/g, () => '$$ SELECT 1 $$');
console.log('掩码了', (sql.match(/\$\$/g) || []).length / 2, '个 $$ 块；掩码后 new 出现', (masked.match(/new\./g) || []).length, '次');

// 按分号粗切，逐条解析，找到第一条失败的
const parts = masked.split(';').map((s) => s.trim()).filter(Boolean);
let bad = 0;
for (let i = 0; i < parts.length; i++) {
  const chunk = parts[i] + ';';
  try {
    await parse(chunk);
  } catch (e) {
    bad += 1;
    if (bad <= 3) {
      console.log('失败语句 #' + (i + 1) + ':', chunk.slice(0, 140).replace(/\n/g, ' '));
      console.log('  错误:', (e.message || '').slice(0, 120));
    }
  }
}
console.log('共', parts.length, '条，失败', bad, '条');
