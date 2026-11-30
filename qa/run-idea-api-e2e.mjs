// 验证原型真的调接口：接口通时渲染真实结论，接口挂时降级并提示
// 前置：静态服务 8092、桩接口 8802（由外层启动）
import path from 'node:path';
import { createRequire } from 'node:module';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const PAGE = process.env.PAGE_URL || 'http://127.0.0.1:8092/design-demos/ui-idea/index.html';
const MOCK = process.env.MOCK_BASE || 'http://127.0.0.1:8802';
const DEAD = 'http://127.0.0.1:8809'; // 没有服务，用于测降级

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 460, height: 930 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

await page.goto(PAGE, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());

// ---------- 1 接口通 ----------
await page.evaluate((base) => localStorage.setItem('zuoguo.apiBase', base), MOCK);
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(900);

await page.click('#openComposer');
await page.waitForTimeout(300);
await page.fill('#composerText', '给老人做一个大字版记账');
await page.click('#saveAndJudge');
await page.waitForTimeout(2600);

rec('接口通时进入详情', (await page.locator('#view-detail.on').count()) === 1, '');
const head = await page.locator('#vHead').innerText();
rec('渲染了接口返回的结论', head.includes('人群具体'), head);
const next = await page.locator('#dNext').innerText();
rec('渲染了接口返回的下一步', next.includes('2 个人'), next);
const scores = await page.evaluate(() => [
  document.getElementById('sNeed').textContent,
  document.getElementById('sDiff').textContent,
  document.getElementById('sDoable').textContent,
].join('/'));
rec('三维分数来自接口', scores === '4/3/3', scores);
const evidCount = await page.locator('#dEvid > div').count();
rec('依据条数来自接口', evidCount === 1, evidCount);
const storedVerdict = await page.evaluate(async () => {
  const list = await window.RL_IDEA_STORE.listIdeas();
  const mine = list.filter((x) => x.text.includes('大字版记账')).sort((a, b) => b.createdAt - a.createdAt)[0];
  return { status: mine && mine.status, verdict: mine && mine.analysis && mine.analysis.verdict };
});
rec('判定写入本机存储', storedVerdict.status === 'worth' && storedVerdict.verdict === 'worth', JSON.stringify(storedVerdict));

// 带背景卡时请求体含 ctx
await page.click('#backBtn');
await page.waitForTimeout(300);
await page.click('#toCtx');
await page.waitForTimeout(300);
await page.fill('#ctxDoing', '产品经理');
await page.fill('#ctxHours', '8');
await page.click('#ctxSave');
await page.waitForTimeout(300);
await page.click('#openComposer');
await page.waitForTimeout(300);
await page.fill('#composerText', '给骑手做一个雨天路线提醒');
const reqBody = page.waitForRequest((r) => r.url().includes('/api/idea/analyze'));
await page.click('#saveAndJudge');
const req = await reqBody;
const posted = req.postDataJSON();
rec('请求带上了背景卡', posted.ctx && posted.ctx.hoursWeek === 8, JSON.stringify(posted.ctx || null));
rec('请求不含身份信息', !('userId' in posted) && !('email' in posted), Object.keys(posted).join(','));
await page.waitForTimeout(2400);

// ---------- 2 接口挂 ----------
await page.evaluate((base) => localStorage.setItem('zuoguo.apiBase', base), DEAD);
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(800);
await page.click('#openComposer');
await page.waitForTimeout(300);
await page.fill('#composerText', '给老人做一个大字版记账（离线测试）');
await page.click('#saveAndJudge');
await page.waitForTimeout(2600);

rec('接口挂时仍进详情', (await page.locator('#view-detail.on').count()) === 1, '');
const toastText = await page.locator('#toast').innerText().catch(() => '');
rec('接口挂时给出提示', /接口没通/.test(toastText), toastText);
const demoHead = await page.locator('#vHead').innerText();
rec('降级用演示结论并标注', /演示/.test(demoHead), demoHead);
const offlineStatus = await page.evaluate(async () => {
  const list = await window.RL_IDEA_STORE.listIdeas();
  const mine = list.filter((x) => x.text.includes('离线测试')).sort((a, b) => b.createdAt - a.createdAt)[0];
  return mine && mine.analysis && mine.analysis.demo;
});
rec('降级结果标记为 demo', offlineStatus === true, String(offlineStatus));

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
