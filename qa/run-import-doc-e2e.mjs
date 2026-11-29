// 日历与简历导入端到端：真选文件 → 预览 → 确认 → 写进本地
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dipian-doc-'));
fs.writeFileSync(path.join(tmp, 'cal.ics'), [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT', 'DTSTART:20180503T120000Z', 'SUMMARY:产品评审', 'END:VEVENT',
  'BEGIN:VEVENT', 'DTSTART:20180701T090000', 'SUMMARY:团队出行', 'END:VEVENT',
  'BEGIN:VEVENT', 'DTSTART:20210202', 'SUMMARY:年度复盘', 'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n'), 'utf8');

fs.writeFileSync(path.join(tmp, 'cv.txt'), [
  '张三 产品经理',
  '2018.05 - 2021.07 某某科技 高级产品经理',
  '2021.08 - 至今 另一家科技 产品负责人',
].join('\n'), 'utf8');

const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

try {
  await page.goto(pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('dipian.lang', 'zh'); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);

  const film = page.locator('#stage .pwrap').nth(1);
  await film.locator('.aistate').first().click({ force: true });
  await page.waitForTimeout(500);
  rec('面板有日历/简历入口', (await film.locator('.importdocbtn').count()) > 0, '');

  // ---------- 日历 ----------
  await film.locator('.importdoc').setInputFiles(path.join(tmp, 'cal.ics'));
  await page.waitForTimeout(1000);
  const calPreview = await film.locator('.importstate2').first().innerText();
  rec('日历预览显示年份与条数', calPreview.includes('2018 年 2 条') && calPreview.includes('2021 年 1 条'), calPreview.slice(0, 70));
  rec('预览阶段未写入', await page.evaluate(() => !localStorage.getItem('dipian.logs')), '');
  await film.locator('.importdocbtn').first().click({ force: true });
  await page.waitForTimeout(2500);
  const logs1 = await page.evaluate(() => JSON.parse(localStorage.getItem('dipian.logs') || '{}'));
  rec('日历写入 2018', Array.isArray(logs1['2018']) && logs1['2018'][0].includes('日历事件 2 条'), JSON.stringify(logs1['2018'] || null));

  // ---------- 简历（重开面板） ----------
  await page.locator('#stage .pwrap').nth(1).locator('.aistate').first().click({ force: true });
  await page.waitForTimeout(500);
  const film2 = page.locator('#stage .pwrap').nth(1);
  await film2.locator('.importdoc').setInputFiles(path.join(tmp, 'cv.txt'));
  await page.waitForTimeout(1000);
  const cvPreview = await film2.locator('.importstate2').first().innerText();
  rec('简历预览显示年份', cvPreview.includes('2018 年') && cvPreview.includes('2021 年'), cvPreview.slice(0, 70));
  await film2.locator('.importdocbtn').first().click({ force: true });
  await page.waitForTimeout(2500);
  const logs2 = await page.evaluate(() => JSON.parse(localStorage.getItem('dipian.logs') || '{}'));
  rec('简历写入 2018', (logs2['2018'] || []).some((s) => s.includes('某某科技')), JSON.stringify(logs2['2018'] || null));
  rec('两次导入不互相覆盖', (logs2['2018'] || []).length === 2, (logs2['2018'] || []).length);
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
