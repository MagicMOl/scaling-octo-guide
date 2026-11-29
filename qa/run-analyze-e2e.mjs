// 端到端：前端走 /api/analyze，服务端用桩替身返回契约数据
// 验证：请求形状、鉴权头、渲染出的结论、状态标记
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const EXAMPLE = JSON.parse(fs.readFileSync(path.resolve('contracts/analysis.example.json'), 'utf8'));
const PORT = 8899;
const BFF = `http://127.0.0.1:${PORT}`;

let seen = null;
const server = http.createServer((req, res) => {
  if (req.url !== '/api/analyze') { res.writeHead(404).end('{}'); return; }
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    seen = { auth: req.headers.authorization || '', body: raw ? JSON.parse(raw) : null };
    res.writeHead(200, {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type,authorization',
    });
    res.end(JSON.stringify({ ok: true, data: EXAMPLE, usage: { prompt_tokens: 900, completion_tokens: 160 }, cost_cents: 1, persisted: true }));
  });
});
await new Promise((r) => server.listen(PORT, r));

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));

try {
  // 预检：桩服务要能处理 OPTIONS
  server.on('request', () => {});

  await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'domcontentloaded' });
  await page.evaluate((base) => {
    localStorage.clear();
    localStorage.setItem('dipian.lang', 'zh');
    localStorage.setItem('dipian.endpoint', base + '/api/chat');
    localStorage.setItem('dipian.token', 'fake-token-123');
  }, BFF);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);

  const film = page.locator('#stage .pwrap').nth(1);
  const btn = film.locator('.aibtn').first();
  rec('找到 AI 入口', (await btn.count()) > 0, await btn.count());
  await btn.click({ force: true });
  await page.waitForTimeout(1200);

  const big = await film.locator('.ai-big').first().innerText().catch(() => '');
  const meta = await film.locator('.ai-meta').first().innerText().catch(() => '');

  rec('请求打到 /api/analyze', seen !== null, seen ? '已收到' : '未收到');
  rec('带 Bearer 令牌', seen && seen.auth === 'Bearer fake-token-123', seen && seen.auth);
  rec('请求体是 blocks 数组', seen && seen.body && Array.isArray(seen.body.blocks) && seen.body.blocks.length > 0,
    seen && seen.body ? `blocks=${seen.body.blocks && seen.body.blocks.length}` : '空');
  rec('blocks 字段符合契约', seen && seen.body.blocks.every((b) => Number.isInteger(b.year) && Array.isArray(b.records)),
    seen && seen.body.blocks[0] && JSON.stringify(seen.body.blocks[0]).slice(0, 70));
  rec('渲染出服务端结论', big.includes(EXAMPLE.strength), big.slice(0, 30));
  rec('元信息含 token 用量', /输入 900/.test(meta), meta.slice(0, 40));
  rec('未标注「未经服务端校验」', !meta.includes('未经服务端校验'), meta.slice(0, 40));
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
