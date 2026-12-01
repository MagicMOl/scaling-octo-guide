// 校验：资金页已删、步骤条四项、我的页无金额；采购价格仍在
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'load' });
await page.waitForTimeout(1600);

const info = await page.evaluate(() => {
  const board = document.querySelectorAll('#stage .pwrap');
  const invest = document.querySelectorAll('.scr[data-name="invest"]').length;
  const steps = document.querySelectorAll('.scr[data-name="project"] .steps span').length;
  const me = document.querySelector('.scr[data-name="me"]');
  const meText = me ? me.innerText : '';
  const tech = document.querySelector('.scr[data-name="tech"]');
  const order = document.querySelector('.scr[data-name="order"]');
  return {
    phones: board.length,
    investScreens: invest,
    stepsPerProject: steps,
    meHasMoney: /¥|股份|投资/.test(meText),
    techHasPrice: /¥/.test(tech ? tech.innerText : ''),
    orderHasPrice: /¥/.test(order ? order.innerText : ''),
  };
});

await page.screenshot({ path: 'crops9/no-money-board.png' });
await page.locator('#stage .pwrap').nth(4).screenshot({ path: 'crops9/no-money-tech.png' });
await page.locator('#stage .pwrap').nth(5).screenshot({ path: 'crops9/no-money-order.png' });

const meBox = await page.evaluate(() => {
  const html = window.RL_TEMPLATES['tpl-me'];
  const box = document.createElement('div');
  box.id = '__me';
  box.style.cssText = 'position:fixed;left:0;top:0;width:393px;height:852px;z-index:99999;overflow:hidden;border-radius:44px;background:#edeeef';
  box.innerHTML = html;
  const s = box.querySelector('.scr');
  if (s) { s.classList.add('on'); s.style.display = 'block'; s.style.position = 'relative'; s.style.width = '393px'; s.style.height = '852px'; }
  document.body.appendChild(box);
  return true;
});
await page.waitForTimeout(300);
await page.locator('#__me').screenshot({ path: 'crops9/no-money-me.png' });

console.log(JSON.stringify({ info, errs }, null, 1));
await browser.close();
if (errs.length) process.exitCode = 1;
