// PWA 端到端：注册 SW → 缓存外壳 → 断网仍能打开
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const ROOT = path.resolve('design-demos');
const PORT = 8911;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
  const abs = path.join(ROOT, rel);
  if (!abs.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  fs.readFile(abs, (err, buf) => {
    if (err) { res.writeHead(404).end('404'); return; }
    res.writeHead(200, {
      'content-type': MIME[path.extname(abs)] || 'application/octet-stream',
      'cache-control': 'no-cache',
      'service-worker-allowed': '/',
    });
    res.end(buf);
  });
});
await new Promise((r) => server.listen(PORT, r));

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 900, height: 800 } });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

try {
  await page.goto(`http://127.0.0.1:${PORT}/dir-1-v7.html`, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  rec('PWA 模块已加载', await page.evaluate(() => Boolean(window.RL_PWA)), '');

  // 等 SW 就绪
  const ready = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const reg = await Promise.race([
      navigator.serviceWorker.ready.then((r) => r.active ? true : false),
      new Promise((r) => setTimeout(() => r(false), 8000)),
    ]);
    return reg;
  });
  rec('Service Worker 已激活', ready === true, String(ready));

  // 缓存里应有外壳与脚本
  const names = await page.evaluate(() => caches.keys());
  rec('创建了缓存', names.length > 0, names.join(','));
  const cachedShell = await page.evaluate(async () => {
    const keys = await caches.keys();
    for (const k of keys) {
      const c = await caches.open(k);
      if (await c.match('./dir-1-v7.html')) return true;
    }
    return false;
  });
  rec('外壳已缓存', cachedShell === true, '');
  const cachedApp = await page.evaluate(async () => {
    const keys = await caches.keys();
    for (const k of keys) {
      const c = await caches.open(k);
      if (await c.match('./app/phone.js')) return true;
    }
    return false;
  });
  rec('脚本已缓存', cachedApp === true, '');

  // 守卫：外壳里引用的每个脚本与样式都必须在缓存里，
  // 否则离线打开会出现「页面在、功能少一半」这种最难查的问题
  const missing = await page.evaluate(async () => {
    const refs = [...document.querySelectorAll('script[src], link[rel="stylesheet"][href], link[rel="manifest"][href]')]
      .map((el) => el.getAttribute('src') || el.getAttribute('href'))
      .filter((u) => u && !/^https?:/i.test(u));
    const keys = await caches.keys();
    const out = [];
    for (const ref of refs) {
      const rel = ref.replace(/^\.\//, '');
      let hit = false;
      for (const k of keys) {
        const c = await caches.open(k);
        if (await c.match('./' + rel)) { hit = true; break; }
      }
      if (!hit) out.push(rel);
    }
    return out;
  });
  rec('外壳引用的资源全被缓存', missing.length === 0, missing.length ? '缺失：' + missing.join(', ') : '无缺失');

  // 断网后用「新页面」打开：只有 SW 真把外壳发回来，才可能成功
  await context.setOffline(true);
  const offlinePage = await context.newPage();
  let offlineOpened = false;
  try {
    await offlinePage.goto(`http://127.0.0.1:${PORT}/dir-1-v7.html`, { waitUntil: 'load', timeout: 8000 });
    offlineOpened = true;
  } catch (e) { offlineOpened = false; }
  await offlinePage.waitForTimeout(800);
  const offlinePhones = await offlinePage.locator('#stage .pwrap').count().catch(() => 0);
  rec('断网后能从缓存打开', offlineOpened && offlinePhones >= 7, `opened=${offlineOpened} 手机=${offlinePhones}`);
  const offlineClass = await offlinePage.evaluate(() => document.documentElement.classList.contains('is-offline')).catch(() => false);
  rec('显示离线状态', offlineClass === true, String(offlineClass));

  // 恢复网络
  await context.setOffline(false);
  await offlinePage.close();
  await page.waitForTimeout(400);
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
