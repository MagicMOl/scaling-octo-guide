// 验证：团队「下一步」进预算页，步骤名显示预算
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1800);

const teamPhone = page.locator('#stage .pwrap').nth(3);

// 步骤条文案
const steps = await teamPhone.locator('.scr.on .steps span').evaluateAll((els) => els.map((e) => e.textContent.trim()));
rec('步骤名显示预算', steps.includes('预算') && !steps.includes('投资'), steps.join('/'));

// 点「下一步」→ 应进入 invest
await teamPhone.locator('.allin[data-go="invest"]').click({ force: true });
await page.waitForTimeout(600);
const on = await teamPhone.locator('.scr.on').getAttribute('data-name');
rec('团队下一步进预算页', on === 'invest', on);

// 预算页标题仍在
const h1 = await teamPhone.locator('.scr[data-name="invest"] .h1').innerText();
rec('预算页标题为启动资金预估', h1.includes('启动资金预估'), h1);

// 步骤条点击可回到团队
await teamPhone.locator('.scr.on .steps span[data-step="team"]').click({ force: true });
await page.waitForTimeout(400);
const back = await teamPhone.locator('.scr.on').getAttribute('data-name');
rec('步骤条可回团队', back === 'team', back);

// 预算页里的步骤高亮
await teamPhone.locator('.scr.on .steps span[data-step="invest"]').click({ force: true });
await page.waitForTimeout(400);
const onStep = await teamPhone.locator('.scr.on .steps span.on').innerText();
rec('预算步骤高亮正确', onStep.trim() === '预算', onStep.trim());

await teamPhone.screenshot({ path: 'crops9/team-next-invest.png' });
await browser.close();

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
