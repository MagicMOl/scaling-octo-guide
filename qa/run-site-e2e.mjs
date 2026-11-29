// 仓库根发布验证：模拟 GitHub Pages（branch 根目录）
// 检查：/ 是招募页、原型页可跑、SW 注册、manifest 可读
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const ROOT = path.resolve('.');
const PORT = 8943;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent((req.url || '/').split('?')[0]);
  if (rel.endsWith('/')) rel += 'index.html';
  const abs = path.join(ROOT, rel.replace(/^\/+/, ''));
  if (!abs.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  fs.readFile(abs, (err, buf) => {
    if (err) { res.writeHead(404).end('404'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(abs)] || 'application/octet-stream' });
    res.end(buf);
  });
});
await new Promise((r) => server.listen(PORT, r));

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 900, height: 1000 } });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));

try {
  // 1 根路径 = 招募页
  const r1 = await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  rec('根路径 200', r1.status() === 200, r1.status());
  const h1 = await page.locator('h1').innerText().catch(() => '');
  rec('根路径是招募页', /找 10 个人/.test(h1), h1.replace(/\s+/g, ' ').slice(0, 18));
  const link = await page.locator('a[href="./design-demos/dir-1-v7.html"]').count();
  rec('有原型入口', link > 0, link);

  // 2 原型页
  const r2 = await page.goto(`http://127.0.0.1:${PORT}/design-demos/dir-1-v7.html`, { waitUntil: 'load' });
  rec('原型页 200', r2.status() === 200, r2.status());
  await page.waitForTimeout(1200);
  const phones = await page.locator('#stage .pwrap').count();
  rec('渲染出七屏', phones >= 7, phones);
  const title = await page.locator('#stage .pwrap .cov2-title').first().innerText().catch(() => '');
  rec('封面标题正确', /想做/.test(title.replace(/\s/g, '')), title.replace(/\s+/g, ' ').slice(0, 20));

  // 3 SW 与 manifest（相对 design-demos/ 解析）
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    return await Promise.race([
      navigator.serviceWorker.ready.then((r) => (r.active ? 'active' : 'inactive')),
      new Promise((r) => setTimeout(() => r('timeout'), 7000)),
    ]);
  });
  rec('Service Worker 激活', sw === 'active', sw);

  const mf = await page.evaluate(async () => {
    const l = document.querySelector('link[rel="manifest"]');
    if (!l) return null;
    const res = await fetch(l.getAttribute('href'));
    return res.ok ? (await res.json()).name : null;
  });
  rec('manifest 可读', typeof mf === 'string' && mf.length > 0, mf);

  // 4 断网仍能打开（Pages 上这是关键体验）
  const ctx = page.context();
  await ctx.setOffline(true);
  const p2 = await ctx.newPage();
  let opened = false;
  try {
    await p2.goto(`http://127.0.0.1:${PORT}/design-demos/dir-1-v7.html`, { waitUntil: 'load', timeout: 8000 });
    opened = true;
  } catch (e) { opened = false; }
  const phones2 = await p2.locator('#stage .pwrap').count().catch(() => 0);
  rec('断网可打开', opened && phones2 >= 7, `opened=${opened} 手机=${phones2}`);
  await context.setOffline(false);
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
