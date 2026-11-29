// 验证站点产物：本地起静态服务，检查招募页与 /try/ 原型都能打开
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const ROOT = path.resolve('site');
const PORT = 8941;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent((req.url || '/').split('?')[0]);
  if (rel.endsWith('/')) rel += 'index.html';
  const abs = path.join(ROOT, rel.replace(/^\/+/, ''));
  if (!abs.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  fs.readFile(abs, (err, buf) => {
    if (err) { res.writeHead(404).end('404 ' + rel); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(abs)] || 'application/octet-stream' });
    res.end(buf);
  });
});
await new Promise((r) => server.listen(PORT, r));

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 900, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));

try {
  // 首页 = 招募页
  const r1 = await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  rec('首页可打开', r1.status() === 200, r1.status());
  const h1 = await page.locator('h1').innerText();
  rec('首页是招募页', /找 10 个人/.test(h1), h1.slice(0, 20));
  const tryLink = await page.locator('a[href="./try/"]').count();
  rec('有「先试试」入口', tryLink > 0, tryLink);

  // /try/ = 原型
  const r2 = await page.goto(`http://127.0.0.1:${PORT}/try/`, { waitUntil: 'load' });
  rec('原型页可打开', r2.status() === 200, r2.status());
  await page.waitForTimeout(1200);
  const phones = await page.locator('#stage .pwrap').count();
  rec('原型渲染出七屏', phones >= 7, phones);
  const cover = await page.locator('#stage .pwrap .cov2-title').first().innerText().catch(() => '');
  rec('封面标题正确', /想做/.test(cover.replace(/\s/g, '')), cover.replace(/\s+/g, ' ').slice(0, 24));

  // Service Worker（Pages 是 https，本地 http 也允许 localhost 注册）
  const swReady = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    return await Promise.race([
      navigator.serviceWorker.ready.then(() => true),
      new Promise((r) => setTimeout(() => r(false), 6000)),
    ]);
  });
  rec('Service Worker 可用', swReady === true, String(swReady));

  // manifest 可读
  const mf = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return null;
    const res = await fetch(link.getAttribute('href'));
    return res.ok ? (await res.json()).name : null;
  });
  rec('manifest 可读', typeof mf === 'string' && mf.length > 0, mf);
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
