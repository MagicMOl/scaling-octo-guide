// 导入接云端：登录后导入 → 直连写库；断网 → 进队列，恢复后重放
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

function buildJpeg(dateStr) {
  const tiff = Buffer.alloc(64);
  tiff.write('II', 0, 'ascii');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8);
  tiff.writeUInt16LE(0x8769, 10);
  tiff.writeUInt16LE(4, 12);
  tiff.writeUInt32LE(1, 14);
  tiff.writeUInt32LE(26, 18);
  tiff.writeUInt32LE(0, 22);
  tiff.writeUInt16LE(1, 26);
  tiff.writeUInt16LE(0x9003, 28);
  tiff.writeUInt16LE(2, 30);
  tiff.writeUInt32LE(20, 32);
  tiff.writeUInt32LE(44, 36);
  tiff.writeUInt32LE(0, 40);
  tiff.write(dateStr, 44, 'ascii');
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xFFE1, 0);
  app1.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([Buffer.from([0xFF, 0xD8]), app1, payload, Buffer.from([0xFF, 0xDA, 0x00, 0x02])]);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dipian-cloud-'));
fs.writeFileSync(path.join(tmp, 'a.jpg'), buildJpeg('2018:05:03 12:00:00'));
fs.writeFileSync(path.join(tmp, 'b.jpg'), buildJpeg('2021:02:02 10:00:00'));

const PORT = 8931;
const BASE = `http://127.0.0.1:${PORT}`;
const seen = { blocks: [], records: [] };

function jwt(p) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b({ alg: 'none' })}.${b(p)}.sig`;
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
      seen.blocks.push(body);
      res.writeHead(201, cors).end(JSON.stringify([{ id: 'b-' + body.year, year: body.year }]));
      return;
    }
    if (url.startsWith('/rest/v1/records') && req.method === 'POST') {
      const body = raw ? JSON.parse(raw) : {};
      seen.records.push(body);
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

async function openPanel() {
  const film = page.locator('#stage .pwrap').nth(1);
  await film.locator('.aistate').first().click({ force: true });
  await page.waitForTimeout(400);
  return film;
}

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

  // ---------- 在线导入：应直连写库 ----------
  let film = await openPanel();
  await film.locator('.importfiles').setInputFiles([path.join(tmp, 'a.jpg'), path.join(tmp, 'b.jpg')]);
  await page.waitForTimeout(1000);
  await film.locator('.importpick').first().click({ force: true });
  await page.waitForTimeout(2000);

  rec('在线导入写了记录', seen.records.length >= 2, seen.records.length);
  rec('来源标为 import_photo', seen.records.every((r) => r.source === 'import_photo'), seen.records.map((r) => r.source).join(','));
  rec('按年建了块', seen.blocks.some((b) => b.year === 2018) && seen.blocks.some((b) => b.year === 2021), seen.blocks.map((b) => b.year).join(','));
  rec('记录挂在对应块上', seen.records.every((r) => String(r.block_id || '').startsWith('b-')), JSON.stringify(seen.records.map((r) => r.block_id)));

  // ---------- 断网导入：应进队列 ----------
  const before = seen.records.length;
  await context.setOffline(true);
  film = await openPanel();
  await film.locator('.importdoc').setInputFiles({ name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from('2019.03 - 2022.06 某公司 产品经理') });
  await page.waitForTimeout(900);
  await film.locator('.importdocbtn').first().click({ force: true });
  await page.waitForTimeout(1200);
  const queued = await page.evaluate(() => window.RL_QUEUE.all());
  rec('断网导入进了队列', queued.some((q) => q.source === 'import_resume'), JSON.stringify(queued.map((q) => q.source)));
  rec('断网时没发请求', seen.records.length === before, `${seen.records.length - before} 条`);

  // ---------- 恢复网络：队列重放 ----------
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForTimeout(1800);
  const replay = seen.records.find((r) => r.source === 'import_resume');
  rec('恢复后重放了导入记录', Boolean(replay), replay ? replay.body.slice(0, 30) : '未重放');
  rec('重放后队列清空', (await page.evaluate(() => window.RL_QUEUE.size())) === 0, '');
} finally {
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
