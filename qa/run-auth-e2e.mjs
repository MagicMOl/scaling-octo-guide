// 认证端到端：用桩 GoTrue 验证发链接、收回跳、匿名登录、续期、退出
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const PORT = 8901;
const BASE = `http://127.0.0.1:${PORT}`;
const seen = [];

function jwt(payload) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64(payload)}.sig`;
}

const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const url = req.url || '';
    seen.push({ url, method: req.method, body: raw ? JSON.parse(raw) : null, auth: req.headers.authorization || '' });
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type,apikey,authorization',
      'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
      'content-type': 'application/json',
    };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }

    if (url.startsWith('/auth/v1/otp')) {
      res.writeHead(200, cors).end('{}');
      return;
    }
    if (url.startsWith('/auth/v1/signup')) {
      res.writeHead(200, cors).end(JSON.stringify({
        access_token: jwt({ is_anonymous: true, exp: Math.floor(Date.now() / 1000) + 3600 }),
        refresh_token: 'refresh-anon',
        expires_in: 3600,
      }));
      return;
    }
    if (url.startsWith('/auth/v1/token')) {
      res.writeHead(200, cors).end(JSON.stringify({
        access_token: jwt({ email: 'a@b.com', exp: Math.floor(Date.now() / 1000) + 3600 }),
        refresh_token: 'refresh-2',
        expires_in: 3600,
      }));
      return;
    }
    if (url.startsWith('/auth/v1/logout')) { res.writeHead(204, cors).end(); return; }
    res.writeHead(404, cors).end('{}');
  });
});
await new Promise((r) => server.listen(PORT, r));

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));

const FILE = pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href;

try {
  await page.goto(FILE, { waitUntil: 'domcontentloaded' });
  await page.evaluate((base) => {
    localStorage.clear();
    localStorage.setItem('dipian.supabaseUrl', base);
    localStorage.setItem('dipian.supabaseAnon', 'anon-test');
  }, BASE);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);

  rec('认证模块已加载', await page.evaluate(() => Boolean(window.RL_AUTH)), '');

  // 1 发登录链接
  const sent = await page.evaluate(() => window.RL_AUTH.sendMagicLink('a@b.com'));
  rec('发送登录链接', sent && sent.sent === true, JSON.stringify(sent));
  rec('otp 请求体正确', seen.some((s) => s.url.startsWith('/auth/v1/otp') && s.body && s.body.email === 'a@b.com' && s.body.create_user === true), '');

  // 2 邮箱格式校验
  const bad = await page.evaluate(async () => {
    try { await window.RL_AUTH.sendMagicLink('not-an-email'); return 'no-error'; } catch (e) { return e.message; }
  });
  rec('拒绝非法邮箱', bad.includes('格式'), bad);

  // 3 匿名登录
  const anon = await page.evaluate(() => window.RL_AUTH.signInAnonymously());
  const token = await page.evaluate(() => localStorage.getItem('dipian.token'));
  rec('匿名登录拿到 token', Boolean(anon && anon.access_token), '');
  rec('token 写进本地', Boolean(token && token.split('.').length === 3), '');
  rec('当前状态为匿名', await page.evaluate(() => window.RL_AUTH.current().anonymous) === true, '');

  // 4 续期：把过期时间改到过去，ensureToken 应触发 refresh
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('dipian.session'));
    s.expires_at = Math.floor(Date.now() / 1000) - 10;
    localStorage.setItem('dipian.session', JSON.stringify(s));
  });
  const refreshed = await page.evaluate(() => window.RL_AUTH.ensureToken());
  rec('过期自动续期', Boolean(refreshed), '');
  rec('调用了 refresh 端点', seen.some((s) => s.url.includes('grant_type=refresh_token')), '');

  // 5 回跳链接：把 token 放进 hash，刷新后应收下并清掉 hash
  // 注意：同页改 hash 不会重新执行脚本，必须真的 reload 一次
  await page.goto(FILE + '#access_token=' + jwt({ email: 'a@b.com' }) + '&refresh_token=rt&expires_in=3600', { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const afterRedirect = await page.evaluate(() => ({
    hasToken: Boolean(localStorage.getItem('dipian.token')),
    hash: location.hash,
    signed: window.RL_AUTH.current().signedIn,
  }));
  rec('收下回跳 session', afterRedirect.hasToken, '');
  rec('清掉地址栏 hash', afterRedirect.hash === '', afterRedirect.hash);
  rec('状态为已登录', afterRedirect.signed === true, '');

  // 6 退出
  await page.evaluate(() => window.RL_AUTH.logout());
  const afterLogout = await page.evaluate(() => ({ t: localStorage.getItem('dipian.token'), s: window.RL_AUTH.current().signedIn }));
  rec('退出清空 token', !afterLogout.t && afterLogout.s === false, JSON.stringify(afterLogout));
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
