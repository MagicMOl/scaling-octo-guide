// 截取预算页（含新按钮）与更新截图
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'load' });
await page.waitForTimeout(1600);
const inv = page.locator('#stage .pwrap').nth(4);
await inv.locator('.inv').evaluate((n) => { n.scrollTop = n.scrollHeight; });
await page.waitForTimeout(300);
await inv.screenshot({ path: 'crops9/budget-with-next.png' });
await browser.close();
console.log('ok');
