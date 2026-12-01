// 合并后的主原型：灵感屏交互与「带去做方案」同页跳转
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const FILE = pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href;
const MOCK = process.env.MOCK_BASE || 'http://127.0.0.1:8802';

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

await page.goto(FILE, { waitUntil: 'load' });
await page.evaluate((mock) => {
  localStorage.clear();
  localStorage.setItem('zuoguo.apiBase', mock);
  localStorage.setItem('zuoguo.ctx.v1', JSON.stringify({ doing: '产品经理', hoursWeek: 10, direction: '想做面向个人的小工具' }));
}, MOCK);
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(2000);

const ideaPhone = page.locator('#stage .pwrap').nth(1);

// 1 灵感屏
rec('展板有灵感屏', (await page.locator('.scr[data-name="idea"]').count()) >= 2, await page.locator('.scr[data-name="idea"]').count());
rec('导航有灵感', (await page.locator('.tab[data-tab="idea"]').count()) >= 2, '');
rec('列表渲染出示例', (await ideaPhone.locator('.idea-item').count()) >= 3, await ideaPhone.locator('.idea-item').count());

// 2 记录并判断
await ideaPhone.locator('[data-compose]').click({ force: true });
await page.waitForTimeout(400);
rec('记录浮层可打开', (await ideaPhone.locator('[data-sheet="compose"].on').count()) === 1, '');
await ideaPhone.locator('[data-input]').fill('给小餐馆做扫码可改菜单，老板自己改价');
await ideaPhone.locator('[data-judge]').click({ force: true });
await page.waitForTimeout(2800);
rec('判断结果浮层出现', (await ideaPhone.locator('[data-sheet="detail"].on').count()) === 1, '');
const verdict = await ideaPhone.locator('[data-verdict-text]').innerText();
rec('给出三档结论', ['值得做', '放一放', '不值得', '待判断'].includes(verdict), verdict);
const body = await ideaPhone.locator('[data-body]').innerText();
rec('展示价值点与评分', /价值点/.test(body) && /需求/.test(body), body.replace(/\s+/g, ' ').slice(0, 40));

// 3 带去做方案
await ideaPhone.locator('[data-promote]').click({ force: true });
await page.waitForTimeout(1400);
const onProject = await ideaPhone.locator('.scr.on').getAttribute('data-name').catch(() => null);
rec('切到立项屏', onProject === 'project', onProject);
const proj = ideaPhone.locator('.scr[data-name="project"]');
const what = await proj.locator('.rq[data-k="what"]').inputValue();
rec('立项已预填灵感', what.includes('扫码可改菜单'), what);
rec('立项有来源条', (await proj.locator('.idea-src').count()) === 1, '');

// 4 背景卡
await ideaPhone.locator('.tab[data-tab="idea"]').click({ force: true });
await page.waitForTimeout(300);
await ideaPhone.locator('[data-ctx-pill]').click({ force: true });
await page.waitForTimeout(300);
rec('背景卡可打开', (await ideaPhone.locator('[data-sheet="ctx"].on').count()) === 1, '');
rec('背景卡回显已填值', (await ideaPhone.locator('[data-ctx="doing"]').inputValue()).includes('产品经理'), '');
await ideaPhone.locator('[data-ctx-save]').click({ force: true });
await page.waitForTimeout(300);
rec('背景胶囊显示已填项', /已填 3 项/.test(await ideaPhone.locator('[data-ctx-pill]').innerText()), await ideaPhone.locator('[data-ctx-pill]').innerText());

// 5 手机模式：分页到灵感
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
const dots = await page.locator('#mdots i').count();
rec('手机模式分页为 4', dots === 4, dots);
await page.locator('#mstage .tab[data-tab="idea"]').click({ force: true });
await page.waitForTimeout(500);
const mobileOn = await page.locator('#mstage .scr[data-name="idea"].on').count();
rec('手机模式可切到灵感', mobileOn === 1, mobileOn);
const mobileItems = await page.locator('#mstage .idea-item').count();
rec('手机模式列表有内容', mobileItems >= 1, mobileItems);

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
