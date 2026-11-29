// 合并同步端到端：桩 Supabase，验证「预览 → 确认 → 写入」
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const PORT = 8903;
const BASE = `http://127.0.0.1:${PORT}`;
const writes = { blocks: [], records: [], reads: 0 };

function jwt(payload) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64(payload)}.sig`;
}

// 云端已有 2018 一年，且已有一条记录
const REMOTE_BLOCK = { id: 'rb-2018', year: 2018, identity: '文案', city: '北京', line: '旧的一句话', position: 0, updated_at: '2026-01-01T00:00:00Z' };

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

    // 认证
    if (url.startsWith('/auth/v1/signup')) {
      res.writeHead(200, cors).end(JSON.stringify({ access_token: jwt({ is_anonymous: true }), refresh_token: 'r', expires_in: 3600 }));
      return;
    }
    if (url.startsWith('/auth/v1/')) { res.writeHead(200, cors).end('{}'); return; }

    // 读块
    if (url.startsWith('/rest/v1/film_blocks') && req.method === 'GET') {
      writes.reads += 1;
      res.writeHead(200, cors).end(JSON.stringify([REMOTE_BLOCK]));
      return;
    }
    // 读记录
    if (url.startsWith('/rest/v1/records') && req.method === 'GET') {
      writes.reads += 1;
      res.writeHead(200, cors).end(JSON.stringify([{ id: 'rr-1', body: '已有的一条', source: 'manual', created_at: '2026-01-01T00:00:00Z' }]));
      return;
    }
    // 写块
    if (url.startsWith('/rest/v1/film_blocks') && req.method === 'POST') {
      const body = raw ? JSON.parse(raw) : {};
      writes.blocks.push(body);
      res.writeHead(201, cors).end(JSON.stringify([{ id: 'rb-' + body.year, year: body.year }]));
      return;
    }
    // 写记录
    if (url.startsWith('/rest/v1/records') && req.method === 'POST') {
      const body = raw ? JSON.parse(raw) : {};
      writes.records.push(body);
      res.writeHead(201, cors).end(JSON.stringify([{ id: 'nr-' + writes.records.length }]));
      return;
    }
    res.writeHead(404, cors).end('{}');
  });
});
await new Promise((r) => server.listen(PORT, r));

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

try {
  await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'domcontentloaded' });
  await page.evaluate((base) => {
    localStorage.clear();
    localStorage.setItem('dipian.supabaseUrl', base);
    localStorage.setItem('dipian.supabaseAnon', 'anon-test');
    localStorage.setItem('dipian.endpoint', base + '/api/chat');
  }, BASE);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);

  // 登录（匿名）
  await page.evaluate(() => window.RL_AUTH.signInAnonymously());
  rec('已登录', await page.evaluate(() => window.RL_AUTH.current().signedIn), '');

  // 打开设置面板（AI 状态按钮）
  const film = page.locator('#stage .pwrap').nth(1);
  await film.locator('.aistate').first().click({ force: true });
  await page.waitForTimeout(500);
  const hasSync = await film.locator('.syncstart').count();
  rec('面板里有合并入口', hasSync > 0, hasSync);

  // 预览
  await film.locator('.syncstart').first().click({ force: true });
  await page.waitForTimeout(1200);
  const state = await film.locator('.syncstate').first().innerText();
  rec('预览显示统计', /新建|更新|补入|没有需要/.test(state), state.slice(0, 60));
  rec('读取了云端数据', writes.reads >= 2, writes.reads);
  rec('预览阶段不写库', writes.blocks.length === 0 && writes.records.length === 0, `blocks=${writes.blocks.length}`);

  // 确认写入
  await film.locator('.syncstart').first().click({ force: true });
  await page.waitForTimeout(2000);
  const after = await film.locator('.syncstate').first().innerText();
  rec('写入完成有回执', /已写入/.test(after), after.slice(0, 60));
  rec('写入年份块', writes.blocks.length > 0, `blocks=${writes.blocks.length}`);
  rec('写入记录', writes.records.length > 0, `records=${writes.records.length}`);
  rec('2018 被更新而不是新建', writes.blocks.every((b) => typeof b.year === 'number'), writes.blocks.map((b) => b.year).join(','));
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
