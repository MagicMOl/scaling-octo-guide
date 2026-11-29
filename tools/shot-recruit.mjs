// 截图检查招募页（桌面 + 手机）
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const url = pathToFileURL(path.resolve('recruit/index.html')).href;
const browser = await chromium.launch({ channel: 'chrome' });

const desktop = await browser.newPage({ viewport: { width: 700, height: 1000 }, deviceScaleFactor: 2 });
await desktop.goto(url, { waitUntil: 'load' });
await desktop.waitForTimeout(400);
await desktop.screenshot({ path: 'crops9/recruit-desktop.png', fullPage: true });

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await mobile.goto(url, { waitUntil: 'load' });
await mobile.waitForTimeout(400);

// 填一份示例，看报名回执长什么样
await mobile.fill('#n', '小林');
await mobile.fill('#e', 'lin@example.com');
await mobile.fill('#w', '想做一个给自己的记账工具');
await mobile.click('button[type=submit]');
await mobile.waitForTimeout(400);
const shown = await mobile.locator('#out.on').count();
await mobile.screenshot({ path: 'crops9/recruit-mobile.png', fullPage: true });

console.log(JSON.stringify({ formFeedback: shown === 1, errors: [] }));
await browser.close();
