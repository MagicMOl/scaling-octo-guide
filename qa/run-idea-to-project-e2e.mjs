// 灵感 → 立项 的端到端：点「带去做方案」后跳到主原型，三问被预填，来源条出现
import path from 'node:path';
import { createRequire } from 'node:module';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8092';
const IDEA = BASE + '/design-demos/ui-idea/index.html';
const MOCK = process.env.MOCK_BASE || 'http://127.0.0.1:8802';

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 460, height: 930 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

// 准备：清空 + 指向桩接口 + 填背景
await page.goto(IDEA, { waitUntil: 'load' });
await page.evaluate((mock) => {
  localStorage.clear(); localStorage.setItem('zuoguo.consent.v1', JSON.stringify({ v: 1, ai: true, at: Date.now() }));
  localStorage.setItem('zuoguo.apiBase', mock);
  localStorage.setItem('zuoguo.ctx.v1', JSON.stringify({ doing: '产品经理', hoursWeek: 10, direction: '想做面向个人的小工具' }));
}, MOCK);
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(800);

// 记一条并判断
await page.click('#openComposer');
await page.waitForTimeout(300);
const ideaText = '给小餐馆做扫码可改菜单，老板自己改价';
await page.fill('#composerText', ideaText);
await page.click('#saveAndJudge');
await page.waitForTimeout(2800);
rec('已进入判断结果', (await page.locator('#view-detail.on').count()) === 1, '');

// 带去做方案
await Promise.all([
  page.waitForURL(/dir-1-v7\.html/, { timeout: 8000 }).catch(() => null),
  page.click('#promoteBtn'),
]);
await page.waitForTimeout(1500);
rec('跳转到主原型', /dir-1-v7\.html/.test(page.url()), page.url().split('/').pop());

const filled = await page.evaluate(() => {
  const scr = document.querySelector('#mstage .scr[data-name="project"]') || document.querySelector('.scr[data-name="project"]');
  if (!scr) return null;
  return {
    what: (scr.querySelector('.rq[data-k="what"]') || {}).value || '',
    who: (scr.querySelector('.rq[data-k="who"]') || {}).value || '',
    src: Boolean(scr.querySelector('.idea-src')),
    srcText: (scr.querySelector('.idea-src') || {}).textContent || '',
  };
});
rec('三问「想做什么」已预填', filled && filled.what === ideaText, filled ? filled.what : 'null');
rec('三问「给谁用」用了背景方向', filled && filled.who.includes('个人'), filled ? filled.who : '');
rec('手机模式已切到立项', (await page.locator('#mstage .scr[data-name="project"].on').count()) === 1, await page.locator('#mstep').innerText());
rec('出现来源条', filled && filled.src, filled ? filled.srcText.trim() : '');
rec('来源条标明判定', filled && /值得做/.test(filled.srcText), filled ? filled.srcText.trim() : '');

// 交接数据已消费，刷新后不应重复预填
const left = await page.evaluate(() => localStorage.getItem('zuoguo.handoff.v1'));
rec('交接数据已清理', left === null, String(left));

await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(900);
const afterReload = await page.evaluate(() => {
  const scr = document.querySelector('#mstage .scr[data-name="project"]') || document.querySelector('.scr[data-name="project"]');
  return { src: Boolean(scr && scr.querySelector('.idea-src')), what: (scr.querySelector('.rq[data-k="what"]') || {}).value || '' };
});
rec('刷新后不重复插入来源条', afterReload.src === false, String(afterReload.src));

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
