// 导航审计 v2：覆盖全部屏幕（含封面、我的）与手机模式
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const FILE = pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

await page.goto(FILE, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1800);

const results = [];
const rec = (ok, detail) => results.push({ ok, detail });

const phone = page.locator('#stage .pwrap').nth(2);

// 全量清单（静态）
const inventory = await page.evaluate(() => {
  const w = [...document.querySelectorAll('#stage .pwrap')][2];
  const all = [...w.querySelectorAll('.scr')];
  return all.flatMap((scr) => [...scr.querySelectorAll('[data-go]')].map((el) => ({
    screen: scr.dataset.name,
    target: el.dataset.go,
    text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 16),
  })));
});
const screens = await page.evaluate(() => {
  const w = [...document.querySelectorAll('#stage .pwrap')][2];
  return [...new Set([...w.querySelectorAll('.scr')].map((s) => s.dataset.name))];
});

const missing = inventory.filter((x) => !screens.includes(x.target));
rec(missing.length === 0, missing.length ? `目标不存在：${JSON.stringify(missing)}` : '目标屏幕都存在');

// 切到某屏：优先 tab，其次步骤条
async function goto(screen) {
  const tabKey = { cover: 'cover', idea: 'idea', me: 'me' }[screen] || 'project';
  const tab = phone.locator(`.tab[data-tab="${tabKey}"]`);
  if (await tab.count()) { await tab.first().click({ force: true }); await page.waitForTimeout(180); }
  if (tabKey === 'project') {
    const step = phone.locator(`.scr.on .steps span[data-step="${screen}"]`);
    if (await step.count()) { await step.click({ force: true }); await page.waitForTimeout(200); }
  }
}

for (const screen of screens) {
  await goto(screen);
  const onNow = await phone.locator('.scr.on').getAttribute('data-name');
  if (onNow !== screen) { rec(false, `无法切到 ${screen}（当前 ${onNow}）`); continue; }
  const n = await phone.locator('.scr.on [data-go]').count();
  if (n === 0) { rec(true, `${screen} · 无按钮（跳过）`); continue; }
  for (let i = 0; i < n; i += 1) {
    await goto(screen);
    const el = phone.locator('.scr.on [data-go]').nth(i);
    if (!(await el.count())) continue;
    const target = await el.getAttribute('data-go');
    const text = (await el.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 14);
    await el.click({ force: true });
    await page.waitForTimeout(350);
    const on = await phone.locator('.scr.on').getAttribute('data-name');
    rec(on === target, `${screen} ·「${text}」→ ${on}（声明 ${target}）`);
  }
}

// 手机模式：四个 tab
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(900);
for (const key of ['cover', 'idea', 'project', 'me']) {
  const t = page.locator(`#mstage .tab[data-tab="${key}"]`);
  await t.first().click({ force: true });
  await page.waitForTimeout(350);
  const on = await page.locator('#mstage .scr.on').getAttribute('data-name');
  rec(on === key, `手机模式 tab ${key} → ${on}`);
}

await browser.close();
const bad = results.filter((r) => !r.ok);
console.log(JSON.stringify({
  inventory,
  total: results.length,
  failed: bad.length,
  pageErrors: errs,
  failures: bad.map((b) => b.detail),
  details: results.map((r) => r.detail),
}, null, 1));
