// API 端到端补同意状态（写法不同，单独处理）
import fs from 'node:fs';

const f = 'qa/run-idea-api-e2e.mjs';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('zuoguo.consent.v1')) {
  console.log('已有，跳过');
  process.exit(0);
}

const marker = "await page.evaluate(() => localStorage.clear());";
if (!s.includes(marker)) {
  console.error('未找到 clear 调用');
  process.exit(1);
}

s = s.replace(
  marker,
  marker + "\nawait page.evaluate(() => localStorage.setItem('zuoguo.consent.v1', JSON.stringify({ v: 1, ai: true, at: Date.now() })));"
);
fs.writeFileSync(f, s, 'utf8');
console.log('ok');
