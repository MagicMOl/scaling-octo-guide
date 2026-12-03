// 线上验证：团队「下一步」进预算页、步骤名为预算
import path from 'node:path';
import { createRequire } from 'node:module';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const URL = 'https://magicmol.github.io/scaling-octo-guide/design-demos/dir-1-v7.html';

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));
await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(2500);

const team = page.locator('#stage .pwrap').nth(3);
const steps = await team.locator('.scr.on .steps span').evaluateAll((els) => els.map((e) => e.textContent.trim()));
await team.locator('.allin[data-go="invest"]').click({ force: true });
await page.waitForTimeout(700);
const after = await team.locator('.scr.on').getAttribute('data-name');
const title = await team.locator('.scr.on .h1').innerText().catch(() => '');
await page.screenshot({ path: 'crops9/live-team-budget.png' });

console.log(JSON.stringify({ steps, afterNext: after, title, pageErrors: errs }, null, 1));
await browser.close();
