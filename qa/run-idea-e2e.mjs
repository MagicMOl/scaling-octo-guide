// 灵感库端到端：三屏 + 动效 + 本机持久化
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const url = pathToFileURL(path.resolve('design-demos/ui-idea/index.html')).href;
const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 460, height: 930 }, deviceScaleFactor: 2, acceptDownloads: true });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

await page.goto(url, { waitUntil: 'load' });
await page.evaluate(() => { localStorage.setItem('zuoguo.consent.v1', JSON.stringify({ v: 1, ai: true, at: Date.now() })); });
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(700);

// ---------- 首屏 ----------
rec('首屏渲染出示例灵感', (await page.locator('#ideaList .idea').count()) >= 3, await page.locator('#ideaList .idea').count());
rec('显示待判断计数', /条待判断/.test(await page.locator('#view-list .sub').innerText()), await page.locator('#view-list .sub').innerText());
rec('隐私提示在首屏', /只存在这台手机/.test(await page.locator('#view-list .sub').innerText()), '');
rec('用的是 IndexedDB', await page.evaluate(() => window.RL_IDEA_STORE._hasIDB()), '');

// ---------- 新增并持久化 ----------
const before = await page.locator('#ideaList .idea').count();
await page.click('#openComposer');
await page.waitForTimeout(350);
await page.fill('#composerText', '给外卖骑手做一个雨天路线提醒');
await page.click('#saveOnly');
await page.waitForTimeout(500);
const after = await page.locator('#ideaList .idea').count();
rec('新增一条后列表 +1', after === before + 1, `${before} → ${after}`);

await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(800);
const afterReload = await page.locator('#ideaList .idea').count();
rec('刷新后仍在（真的落库）', afterReload === after, `${afterReload}`);
rec('刷新后没重复灌示例', afterReload === after && after !== 8, afterReload);

// ---------- 判断并归档 ----------
await page.click('#openComposer');
await page.waitForTimeout(300);
await page.fill('#composerText', '给老人做一个大字版记账');
await page.click('#saveAndJudge');
await page.waitForTimeout(2200);
rec('进入判断结果', (await page.locator('#view-detail.on').count()) === 1, '');
rec('详情显示刚输入的文本', /大字版记账/.test(await page.locator('#idea-title').innerText()), '');
const verdict = await page.locator('#vText').innerText();
rec('给出三档结论之一', ['值得做', '放一放', '不值得', '待判断'].includes(verdict), verdict);
await page.click('#archiveBtn');
await page.waitForTimeout(900);
rec('归档后回到列表', (await page.locator('#view-list.on').count()) === 1, '');
const parked = await page.evaluate(async () => {
  const list = await window.RL_IDEA_STORE.listIdeas();
  // 取最新一条（示例里也有「大字版记账」，按创建时间取最新的）
  const mine = list.filter((x) => x.text.includes('大字版记账')).sort((a, b) => b.createdAt - a.createdAt)[0];
  return { status: mine && mine.status, total: list.length };
});
rec('状态已写入存储', parked.status === 'maybe', parked.status);

// ---------- 详情可重复打开 ----------
await page.locator('#ideaList .idea').first().click();
await page.waitForTimeout(400);
rec('列表项可打开详情', (await page.locator('#view-detail.on').count()) === 1, '');
await page.click('#backBtn');
await page.waitForTimeout(300);

// ---------- 隐私中心 ----------
await page.click('#toPrivacy');
await page.waitForTimeout(500);
const priv = await page.locator('#view-privacy').innerText();
rec('隐私中心可打开', (await page.locator('#view-privacy.on').count()) === 1, '');
rec('本机条数与存储一致', new RegExp(parked.total + ' 条').test(priv), (priv.match(/\d+ 条/) || [])[0] || '');
rec('同步默认关闭', /未开启/.test(priv), '');

// 导出
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 8000 }).catch(() => null),
  page.click('#exportBtn'),
]);
rec('导出触发下载', Boolean(download), download ? download.suggestedFilename() : '无');

// 删除
await page.click('#delBtn');
await page.waitForTimeout(200);
rec('删除需二次确认', /确认删除/.test(await page.locator('#delBtn').innerText()), '');
await page.click('#delBtn');
await page.waitForTimeout(600);
const left = await page.evaluate(async () => (await window.RL_IDEA_STORE.listIdeas()).length);
rec('删除后本机为空', left === 0, left);
await page.click('#backBtn2');
await page.waitForTimeout(400);
rec('删除后列表为空态', (await page.locator('#ideaList').innerText()).includes('还没有灵感'), '');

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
