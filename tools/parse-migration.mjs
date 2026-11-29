// 用真实 Postgres 语法解析器校验建表脚本（不连库）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.join(process.env.TEMP, 'pgsql-parse', 'package.json'));
const { parse } = require('pgsql-parser');

const SQL = path.resolve('contracts/migrations/001_init.sql');
const sql = fs.readFileSync(SQL, 'utf8');

// 解析器不理解 PL/pgSQL 的函数体，但它们只在 DO $$ ... $$ / CREATE FUNCTION 里，
// 这里把 $$ 之间的内容替换成占位符，只校验外层 DDL 语法。
let masked = sql;
const bodies = [];
masked = masked.replace(/\$\$[\s\S]*?\$\$/g, () => {
  bodies.push(true);
  return "$$ SELECT 1 $$";
});

let stmts = 0;
try {
  const parsed = await parse(masked);
  stmts = Array.isArray(parsed.stmts) ? parsed.stmts.length : 1;
  console.log(JSON.stringify({
    ok: true,
    statements: stmts,
    maskedBodies: bodies.length,
    bytes: sql.length,
  }, null, 1));
} catch (e) {
  console.log(JSON.stringify({
    ok: false,
    error: (e && e.message ? e.message : String(e)).slice(0, 400),
    position: e && e.cursorpos,
    maskedBodies: bodies.length,
  }, null, 1));
  process.exitCode = 1;
}
