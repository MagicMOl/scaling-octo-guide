// 云同步端到端：推上去、服务端合并、按 updatedAt 拉回较新版本
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8092';
const SYNC = process.env.SYNC_BASE || 'http://127.0.0.1:8798';

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

await page.goto(BASE + '/design-demos/dir-1-v7.html', { waitUntil: 'load' });
await page.evaluate((syncBase) => {
  localStorage.clear();
  localStorage.setItem('zuoguo.syncUrl', syncBase);
  localStorage.setItem('zuoguo.syncUser', 'user-test-1');
}, SYNC);
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1600);

rec('同步已配置', await page.evaluate(() => window.RL_CLOUD_SYNC.configured()), '');

// 本机新增一条，然后同步
const localId = await page.evaluate(async () => {
  const it = await window.RL_IDEA_STORE.addIdea({ text: '同步测试：给骑手做雨天提醒' });
  return it.id;
});
const r1 = await page.evaluate(async () => window.RL_CLOUD_SYNC.syncOnce(window.RL_IDEA_STORE));
rec('首次同步推送成功', r1.ok && r1.pushed >= 1, JSON.stringify(r1));

// 服务端应存有该条
const server = await page.evaluate(async (syncBase) => {
  const res = await fetch(syncBase + '/api/ideas/sync', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ userId: 'user-test-1', items: [] }),
  });
  return res.json();
}, SYNC);
rec('服务端已保存', (server.server || []).some((x) => x.text.includes('同步测试')), (server.server || []).length + ' 条');

// 模拟另一台设备把该条改成「值得做」且时间更新
const target = (server.server || []).find((x) => x.id === localId);
if (!target) console.log('警告：服务端没有本轮条目');
await page.evaluate(async ({ syncBase, item }) => {
  const newer = { ...item, status: 'worth', updatedAt: Date.now() + 10000, analysis: { v: 1, verdict: 'worth', headline: '远端判定' } };
  await fetch(syncBase + '/api/ideas/sync', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ userId: 'user-test-1', items: [newer] }),
  });
}, { syncBase: SYNC, item: target });

// 本机再同步一次，应拉回较新的版本
const r2 = await page.evaluate(async () => window.RL_CLOUD_SYNC.syncOnce(window.RL_IDEA_STORE));
rec('二次同步拉回更新', r2.ok && r2.updated >= 1, JSON.stringify(r2));
const localStatus = await page.evaluate(async (id) => {
  const list = await window.RL_IDEA_STORE.listIdeas();
  const it = list.find((x) => x.id === id);
  return it && it.status;
}, localId);
rec('本机状态被远端覆盖', localStatus === 'worth', localStatus);

// 未配置时不发请求
await page.evaluate(() => { localStorage.removeItem('zuoguo.syncUrl'); localStorage.removeItem('zuoguo.syncUser'); });
const r3 = await page.evaluate(async () => window.RL_CLOUD_SYNC.syncOnce(window.RL_IDEA_STORE));
rec('未配置时直接返回不联网', r3.ok === false && r3.error.code === 'not_configured', JSON.stringify(r3));

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
