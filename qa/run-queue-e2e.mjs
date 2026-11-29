// 离线队列端到端：断网补记进队列 → 恢复网络自动重放
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const PORT = 8921;
const BASE = `http://127.0.0.1:${PORT}`;
const seen = { blocks: [], records: [] };

function jwt(payload) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64(payload)}.sig`;
}
const TOKEN = jwt({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + 3600 });

const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = req.url || '';
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type,apikey,authorization,prefer,idempotency-key',
      'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS',
      'content-type': 'application/json',
    };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }
    if (url.startsWith('/auth/v1/signup')) {
      res.writeHead(200, cors).end(JSON.stringify({ access_token: TOKEN, refresh_token: 'r', expires_in: 3600 }));
      return;
    }
    if (url.startsWith('/auth/v1/')) { res.writeHead(200, cors).end('{}'); return; }
    if (url.startsWith('/rest/v1/film_blocks') && req.method === 'POST') {
      const body = raw ? JSON.parse(raw) : {};
      seen.blocks.push({ body, idem: req.headers['idempotency-key'] || '' });
      res.writeHead(201, cors).end(JSON.stringify([{ id: 'b-' + body.year, year: body.year }]));
      return;
    }
    if (url.startsWith('/rest/v1/records') && req.method === 'POST') {
      const body = raw ? JSON.parse(raw) : {};
      seen.records.push({ body, idem: req.headers['idempotency-key'] || '' });
      res.writeHead(201, cors).end(JSON.stringify([{ id: 'r' + seen.records.length }]));
      return;
    }
    if (url.startsWith('/rest/v1/')) { res.writeHead(200, cors).end('[]'); return; }
    res.writeHead(404, cors).end('{}');
  });
});
await new Promise((r) => server.listen(PORT, r));

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1800, height: 1000 } });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

try {
  await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'domcontentloaded' });
  await page.evaluate(({ base, token }) => {
    localStorage.clear();
    localStorage.setItem('dipian.supabaseUrl', base);
    localStorage.setItem('dipian.supabaseAnon', 'anon-test');
    localStorage.setItem('dipian.token', token);
    localStorage.setItem('dipian.session', JSON.stringify({ access_token: token, refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600 }));
  }, { base: BASE, token: TOKEN });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);

  rec('队列与同步模块已加载', await page.evaluate(() => Boolean(window.RL_QUEUE && window.RL_SYNC)), '');

  // 断网，补一条记录
  await context.setOffline(true);
  await page.evaluate(() => {
    window.RL_QUEUE.push({ type: 'record', year: 2018, body: '断网时补的一条', source: 'manual' });
  });
  const queued = await page.evaluate(() => window.RL_QUEUE.all());
  rec('断网补记进入队列', queued.length === 1 && queued[0].body === '断网时补的一条', JSON.stringify(queued.map((q) => q.body)));
  rec('断网时没有发请求', seen.records.length === 0, seen.records.length);

  // 恢复网络：触发 online 事件，等重放
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForTimeout(1500);

  rec('恢复后自动重放', seen.records.length === 1, seen.records.length);
  rec('重放写了年份块', seen.blocks.length >= 1 && seen.blocks[0].body.year === 2018, JSON.stringify(seen.blocks.map((b) => b.body.year)));
  rec('重放带幂等键', (seen.records[0] || {}).idem && String(seen.records[0].idem).startsWith('op-'), (seen.records[0] || {}).idem);
  rec('重放后队列清空', (await page.evaluate(() => window.RL_QUEUE.size())) === 0, '');

  // 再补一条，确认不会重复写
  await page.evaluate(() => window.RL_QUEUE.push({ id: 'dup-1', type: 'record', year: 2018, body: '同一条', source: 'manual' }));
  await page.evaluate(() => window.RL_QUEUE.push({ id: 'dup-1', type: 'record', year: 2018, body: '同一条', source: 'manual' }));
  rec('同 id 不重复入队', (await page.evaluate(() => window.RL_QUEUE.size())) === 1, '');
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
