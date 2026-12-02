// 敏感提示的自动化检查：同意页第五条、我的页边界说明、结果页免责
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

// ---------- 主原型：我的页 ----------
await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'load' });
await page.waitForTimeout(1500);
const meText = await page.evaluate(() => {
  const me = document.querySelector('.scr[data-name="me"]');
  return me ? me.innerText : '';
});
rec('我的页有职责边界说明', /不涉及资金往来/.test(meText), meText.includes('不涉及资金往来') ? '已显示' : '缺失');
rec('我的页同时说明数据在本机', /只存在本机/.test(meText), '');

// 全屏扫敏感词
const scan = await page.evaluate(() => {
  const out = {};
  document.querySelectorAll('#stage .pwrap').forEach((w) => {
    const s = w.querySelector('.scr.on');
    const n = s && s.dataset.name;
    if (n === 'invest') return; // 资金页只允许成本与行情，单独检查
    // 步骤条里的「投资」是步骤名，先剔除再扫描
    const steps = w.querySelector('.steps');
    const text = w.innerText.replace(steps ? steps.innerText : '', '');
    out[n] = (text.match(/¥|万|分期|融资|股份|估值|认购|募集/g) || []).slice(0, 4);
  });
  return out;
});
const dirty = Object.entries(scan).filter(([, v]) => v.length);
rec('除资金页外无资金敏感词', dirty.length === 0, dirty.length ? JSON.stringify(dirty) : '全部干净');
  const invText = await page.evaluate(() => {
    const s = document.querySelector('.scr[data-name="invest"]');
    return s ? s.innerText : '';
  });
  const invClean = invText.replace(/[^。\n]*不涉及[^。\n]*/g, '');
  rec('资金页无融资类词汇', !/认购|募集|估值|出让|回购|分红|投资人/.test(invClean), invClean.includes('认购') ? '命中' : '未出现');
  rec('资金页明说不涉及资金往来', /不涉及任何资金往来/.test(invText), '');

// ---------- 灵感库：同意页第五条 ----------
const ideaPage = pathToFileURL(path.resolve('design-demos/ui-idea/index.html')).href;
await page.setViewportSize({ width: 460, height: 930 });
await page.goto(ideaPage, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(900);
const consent = await page.locator('#consent').innerText();
rec('同意页有「不做建议」一条', /不做建议/.test(consent), '');
rec('同意页明说不做投资/法律/医疗', /投资、法律、医疗建议/.test(consent), '');
rec('同意页明说不涉及资金往来', /资金往来/.test(consent), '');
const points = await page.locator('#consent .pt').count();
rec('同意页共五条说明', points === 5, points);

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
