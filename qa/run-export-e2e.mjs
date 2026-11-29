// 导出与删除端到端：桩 Supabase，验证下载内容、两段式删除、24 小时回执
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const PORT = 8905;
const BASE = `http://127.0.0.1:${PORT}`;
const seen = { patches: [], gets: 0 };

function jwt(payload) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64(payload)}.sig`;
}
const TOKEN = jwt({ sub: 'user-1', is_anonymous: true, exp: Math.floor(Date.now() / 1000) + 3600 });

const data = {
  profiles: [{ id: 'user-1', display_name: '我', locale: 'zh', created_at: '2026-11-01T00:00:00Z' }],
  film_blocks: [{ id: 'b1', year: 2018, identity: '文案' }, { id: 'b2', year: 2021, identity: '设计' }],
  records: [{ id: 'r1', body: '访谈 40 人', source: 'manual', created_at: '2026-11-01T00:00:00Z' }],
  projects: [{ id: 'p1', title: '一个项目' }],
  orders: [{ id: 'o1', amount_cents: 2719700 }],
  analyses: [{ id: 'a1', payload: { v: 1 }, model: 'deepseek-chat' }],
};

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

    // 删除：PATCH profiles
    if (url.startsWith('/rest/v1/profiles') && req.method === 'PATCH') {
      seen.patches.push(raw ? JSON.parse(raw) : null);
      res.writeHead(204, cors).end();
      return;
    }
    for (const t of Object.keys(data)) {
      if (url.startsWith('/rest/v1/' + t)) {
        if (req.method === 'GET') seen.gets += 1;
        res.writeHead(200, cors).end(JSON.stringify(data[t]));
        return;
      }
    }
    res.writeHead(404, cors).end('{}');
  });
});
await new Promise((r) => server.listen(PORT, r));

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 }, acceptDownloads: true });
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

  const film = page.locator('#stage .pwrap').nth(1);
  await film.locator('.aistate').first().click({ force: true });
  await page.waitForTimeout(500);

  // 导出
  const downloadPromise = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await film.locator('.exportbtn').first().click({ force: true });
  const download = await downloadPromise;
  rec('触发了下载', Boolean(download), download ? download.suggestedFilename() : '未触发');
  if (download) {
    const p = await download.path();
    const fs = await import('node:fs');
    const text = fs.readFileSync(p, 'utf8');
    const obj = JSON.parse(text);
    rec('导出内容含六个部分', ['profile', 'blocks', 'records', 'projects', 'orders', 'analyses'].every((k) => k in obj), Object.keys(obj).join(','));
    rec('导出含年份块', obj.blocks.length === 2, obj.blocks.length);
    rec('导出不含密钥字段', !/apiKey|anon_key|service_role/i.test(text), '');
    rec('文件名带日期', /dipian-export-\d{8}\.json/.test(download.suggestedFilename()), download.suggestedFilename());
  }
  const stateAfterExport = await film.locator('.datastate').first().innerText();
  rec('导出后有回执', /已导出/.test(stateAfterExport), stateAfterExport.slice(0, 50));

  // 删除：第一次点不删
  await film.locator('.delbtn').first().click({ force: true });
  await page.waitForTimeout(300);
  const armedText = await film.locator('.datastate').first().innerText();
  rec('第一次点只举起不删', seen.patches.length === 0 && /再点一次/.test(armedText), armedText.slice(0, 40));
  rec('按钮变成确认', (await film.locator('.delbtn').first().innerText()).includes('确认'), '');

  // 第二次点才删
  await film.locator('.delbtn').first().click({ force: true });
  await page.waitForTimeout(800);
  rec('第二次点执行删除', seen.patches.length === 1, seen.patches.length);
  rec('删除是软删', seen.patches[0] && typeof seen.patches[0].deleted_at === 'string', JSON.stringify(seen.patches[0]));
  const doneText = await film.locator('.datastate').first().innerText();
  rec('提示 24 小时内清除', /已提交删除/.test(doneText), doneText.slice(0, 50));
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
