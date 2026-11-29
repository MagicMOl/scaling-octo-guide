// 截图检查内测指引 + 验证反馈表单能生成文本
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const url = pathToFileURL(path.resolve('guide/index.html')).href;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));

await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(300);
await page.screenshot({ path: 'crops9/guide-top.png' });

await page.fill('#q1', '4 年，外加相册导入 60 张');
await page.fill('#q2', '有点像，但太笼统');
await page.fill('#q3', '第二条年份写错了');
await page.fill('#q4', '会想试 B，因为周期短');
await page.fill('#q5', '读完那一屏太长了，想更快看到结论');
await page.click('button[type=submit]');
await page.waitForTimeout(400);

const txt = await page.locator('#txt').innerText();
const shown = await page.locator('#out.on').count();
await page.screenshot({ path: 'crops9/guide-feedback.png', fullPage: false });

console.log(JSON.stringify({
  feedbackShown: shown === 1,
  hasAllFive: ['1 建档', '2 结论', '3 证据', '4 会不会', '5 最想改'].every((k) => txt.includes(k)),
  preview: txt.split('\n').slice(0, 3).join(' / '),
  errs,
}, null, 1));
await browser.close();
if (errs.length || shown !== 1) process.exitCode = 1;
