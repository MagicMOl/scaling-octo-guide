// 诊断：每块 project 屏的步骤数、我的页残留资金文案
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'load' });
await page.waitForTimeout(1400);

const out = await page.evaluate(() => {
  const steps = [...document.querySelectorAll('.scr[data-name="project"]')]
    .map((s) => [...s.querySelectorAll('.steps span')].map((x) => x.textContent).join('/'));
  const me = document.querySelector('.scr[data-name="me"]');
  return {
    stepBars: steps.slice(0, 3),
    meText: me ? me.innerText.replace(/\s+/g, ' ').slice(0, 300) : null,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
