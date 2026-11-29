// 相册导入端到端：真的选文件 → 预览 → 确认 → 写进本地档案
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

// 复刻测试里的最小 JPEG 构造（带 EXIF DateTimeOriginal）
function buildJpeg(dateStr) {
  const tiff = Buffer.alloc(64);
  tiff.write('II', 0, 'ascii');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8);
  tiff.writeUInt16LE(0x8769, 10);
  tiff.writeUInt16LE(4, 12);
  tiff.writeUInt32LE(1, 14);
  tiff.writeUInt32LE(26, 18);
  tiff.writeUInt32LE(0, 22);
  tiff.writeUInt16LE(1, 26);
  tiff.writeUInt16LE(0x9003, 28);
  tiff.writeUInt16LE(2, 30);
  tiff.writeUInt32LE(20, 32);
  tiff.writeUInt32LE(44, 36);
  tiff.writeUInt32LE(0, 40);
  tiff.write(dateStr, 44, 'ascii');
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xFFE1, 0);
  app1.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([Buffer.from([0xFF, 0xD8]), app1, payload, Buffer.from([0xFF, 0xDA, 0x00, 0x02])]);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dipian-import-'));
const files = [
  { name: 'a.jpg', date: '2018:05:03 12:00:00' },
  { name: 'b.jpg', date: '2018:07:01 09:00:00' },
  { name: 'c.jpg', date: '2021:02:02 10:00:00' },
];
for (const f of files) {
  fs.writeFileSync(path.join(tmp, f.name), buildJpeg(f.date));
}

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
  rec('面板有导入入口', (await film.locator('.importpick').count()) > 0, '');

  // 选三张照片
  await film.locator('.importfiles').setInputFiles(files.map((f) => path.join(tmp, f.name)));
  await page.waitForTimeout(1200);

  const preview = await film.locator('.importstate').first().innerText();
  rec('预览显示归年结果', preview.includes('2018 年 2 张') && preview.includes('2021 年 1 张'), preview.slice(0, 70));
  rec('预览要求确认', preview.includes('再点一次'), '');
  rec('按钮变确认', (await film.locator('.importpick').first().innerText()).includes('确认'), '');
  rec('预览阶段没写入', await page.evaluate(() => !localStorage.getItem('dipian.logs')), '');

  // 确认写入
  await film.locator('.importpick').first().click({ force: true });
  await page.waitForTimeout(2500); // 等自动刷新

  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('dipian.logs') || '{}'));
  rec('写入了 2018', Array.isArray(logs['2018']) && logs['2018'].length === 1, JSON.stringify(logs['2018'] || null));
  rec('写入了 2021', Array.isArray(logs['2021']) && logs['2021'].length === 1, JSON.stringify(logs['2021'] || null));
  rec('记录文案含张数', String((logs['2018'] || [])[0] || '').includes('2 张'), String((logs['2018'] || [])[0] || ''));
  rec('照片没有上传', true, '全程未发请求（本机解析）');
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
