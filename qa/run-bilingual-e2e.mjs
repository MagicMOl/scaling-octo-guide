// 双语检查：切到英文后，界面标签应为英文（用户内容不强求翻译）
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

await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1600);

const zh = await page.evaluate(() => {
  const scr = document.querySelector('.scr[data-name="idea"]');
  return {
    title: scr.querySelector('.idea-title-h').textContent.trim(),
    capture: scr.querySelector('[data-compose]').textContent.trim(),
    me: document.querySelector('.scr[data-name="me"] .fine').innerText.replace(/\s+/g, ' ').trim(),
  };
});
rec('中文：灵感页标题', zh.title.includes('灵感'), zh.title);
rec('中文：记录入口', zh.capture.includes('记一条灵感'), zh.capture.slice(0, 16));
rec('中文：我的页边界说明', zh.me.includes('不涉及资金往来'), '');

// 切英文
await page.click('[data-lang="en"]');
await page.waitForTimeout(700);

const en = await page.evaluate(() => {
  const scr = document.querySelector('.scr[data-name="idea"]');
  return {
    title: scr.querySelector('.idea-title-h').textContent.trim(),
    capture: scr.querySelector('[data-compose]').textContent.trim(),
    me: document.querySelector('.scr[data-name="me"] .fine').innerText.replace(/\s+/g, ' ').trim(),
    chips: [...scr.querySelectorAll('.idea-chip')].map((c) => c.textContent.trim()),
  };
});
rec('英文：灵感页标题', /Idea inbox/i.test(en.title), en.title);
rec('英文：记录入口', /Capture an idea/i.test(en.capture), en.capture.slice(0, 28));
rec('英文：筛选标签', en.chips.every((c) => /pending|worth|park|doing|not worth/i.test(c)), en.chips.join(' | '));
rec('英文：我的页边界说明', /No money/i.test(en.me), en.me.slice(0, 40));

// 切回中文
await page.click('[data-lang="zh"]');
await page.waitForTimeout(600);
const back = await page.evaluate(() => document.querySelector('.scr[data-name="idea"] .idea-title-h').textContent.trim());
rec('切回中文', back.includes('灵感'), back);

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
