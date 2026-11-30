// 抓取软著说明书用的界面截图（新版玻璃拟态 + 灵感库）
// 前置：静态服务 8092、桩接口 8802
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const OUT = path.resolve('softcopyright-output/shots-v2');
fs.mkdirSync(OUT, { recursive: true });

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8092';
const MOCK = process.env.MOCK_BASE || 'http://127.0.0.1:8802';

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const saved = [];

async function shot(name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p });
  saved.push(name);
}

// ---------- 1 展板七屏（逐台截） ----------
await page.goto(BASE + '/design-demos/dir-1-v7.html', { waitUntil: 'load' });
await page.waitForTimeout(1500);
const frames = page.locator('#stage .pwrap');
const n = await frames.count();
const names = ['01-cover', '02-film', '03-project', '04-team', '05-invest', '06-tech', '07-order'];
for (let i = 0; i < Math.min(n, names.length); i++) {
  await frames.nth(i).screenshot({ path: path.join(OUT, names[i] + '.png') });
  saved.push(names[i] + '.png');
}

// ---------- 2 我的（不在展板上，单独渲染模板） ----------
await page.evaluate(() => {
  const html = window.RL_TEMPLATES['tpl-me'];
  const box = document.createElement('div');
  box.id = '__me';
  box.style.cssText = 'position:fixed;left:0;top:0;width:393px;height:852px;z-index:99999;overflow:hidden;border-radius:44px;background:#edeeef';
  box.innerHTML = html;
  const s = box.querySelector('.scr');
  if (s) { s.classList.add('on'); s.style.display = 'block'; s.style.position = 'relative'; s.style.width = '393px'; s.style.height = '852px'; }
  document.body.appendChild(box);
});
await page.waitForTimeout(300);
await page.locator('#__me').screenshot({ path: path.join(OUT, '08-me.png') });
saved.push('08-me.png');

// ---------- 3 灵感库五屏（手机模式） ----------
const mob = await browser.newContext({ viewport: { width: 460, height: 930 }, deviceScaleFactor: 2 });
const m = await mob.newPage();
await m.goto(BASE + '/design-demos/ui-idea/index.html', { waitUntil: 'load' });
await m.evaluate((mock) => {
  localStorage.clear();
  localStorage.setItem('zuoguo.apiBase', mock);
}, MOCK);
await m.reload({ waitUntil: 'load' });
await m.waitForTimeout(900);

// 同意页
await m.screenshot({ path: path.join(OUT, '09-consent.png') });
saved.push('09-consent.png');
await m.click('#consentCheck');
await m.click('#consentOk');
await m.waitForTimeout(500);

// 灵感库列表
await m.screenshot({ path: path.join(OUT, '10-idea-list.png') });
saved.push('10-idea-list.png');

// 记录浮层
await m.click('#openComposer');
await m.waitForTimeout(400);
await m.fill('#composerText', '给外卖骑手做一个雨天路线提醒：哪条路积水、哪段好走');
await m.screenshot({ path: path.join(OUT, '11-idea-compose.png') });
saved.push('11-idea-compose.png');

// 判断结果
await m.click('#saveAndJudge');
await m.waitForTimeout(3000);
await m.screenshot({ path: path.join(OUT, '12-idea-detail.png') });
saved.push('12-idea-detail.png');
await m.click('#backBtn');
await m.waitForTimeout(300);

// 背景卡
await m.click('#toCtx');
await m.waitForTimeout(300);
await m.fill('#ctxDoing', '在一家 20 人的公司做产品经理');
await m.fill('#ctxAssets', '会写前端，认识两个设计师');
await m.fill('#ctxHours', '10');
await m.fill('#ctxDirection', '想做面向个人的小工具');
await m.screenshot({ path: path.join(OUT, '13-context.png') });
saved.push('13-context.png');
await m.click('#ctxSave');
await m.waitForTimeout(300);

// 隐私中心
await m.click('#toPrivacy');
await m.waitForTimeout(500);
await m.screenshot({ path: path.join(OUT, '14-privacy.png') });
saved.push('14-privacy.png');

// 政策页
await m.goto(BASE + '/design-demos/privacy.html', { waitUntil: 'load' });
await m.waitForTimeout(400);
await m.screenshot({ path: path.join(OUT, '15-policy.png'), fullPage: false });
saved.push('15-policy.png');

await browser.close();
console.log(JSON.stringify({ out: OUT, count: saved.length, files: saved }, null, 1));
