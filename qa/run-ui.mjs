// 可执行用例（M1/M2/M5/M6/M7），编号对应 qa/cases.md
// 展板是七台手机，每台各有一套屏幕：
//   0 封面 / 1 底片 / 2 项目·立项 / 3 团队 / 4 投资 / 5 选型 / 6 下单与物流
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const FILE = pathToFileURL(path.resolve('design-demos/dir-1-v7.html')).href;
// 募资类词汇：出现任何一个即视为不合规（app 商店会因此拒审）
const BANNED = /认购|募集|打款|立即投资|参与投资|本金全损|合格投资者/;

const results = [];
const rec = (id, name, pass, detail) => results.push({ id, name, pass, detail });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));

async function fresh(lang = 'zh') {
  await page.goto(FILE, { waitUntil: 'domcontentloaded' });
  await page.evaluate((l) => { localStorage.clear(); localStorage.setItem('dipian.lang', l); }, lang);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
}
const P = (i) => page.locator('#stage .pwrap').nth(i);
const p0 = () => P(0);

try {
  // ---------- M1 ----------
  await fresh();
  const title = await p0().locator('.cov2-title').innerText().catch(() => '');
  rec('TC-01', '封面显示标题', /把|想做/.test(title.replace(/\s/g, '')), title.replace(/\s+/g, ' ').slice(0, 30));

  await p0().locator('.cov2').click({ force: true });
  await page.waitForTimeout(400);
  const afterCover = await p0().locator('.scr.on').getAttribute('data-name').catch(() => null);
  rec('TC-02', '点封面进底片页', afterCover === 'film', afterCover);

  const tabs = ['film', 'project', 'me', 'cover'];
  let tabOk = true; const trace = [];
  for (const t of tabs) {
    await p0().locator(`.tab[data-tab="${t}"]`).click({ force: true });
    await page.waitForTimeout(220);
    const on = await p0().locator('.scr.on').getAttribute('data-name').catch(() => null);
    trace.push(`${t}→${on}`);
    if (on !== t) tabOk = false;
  }
  rec('TC-03', '四个导航都能切', tabOk, trace.join(' '));

  // ---------- M2 ----------
  await p0().locator('.tab[data-tab="film"]').click({ force: true });
  await page.waitForTimeout(300);
  const cells = await P(1).locator('.cell').count();
  rec('TC-06', '底片页显示年份块', cells >= 4, `年份块 ${cells}`);

  await P(1).locator('.cell').first().click({ force: true });
  await page.waitForTimeout(400);
  const sheet = await P(1).locator('.ysheet.on').count();
  rec('TC-07', '点年份弹出详情', sheet === 1, `弹层 ${sheet}`);

  // ---------- M5 ----------
  await fresh();
  const invText = await P(4).innerText().catch(() => '');
  // 先剔掉否定句（「不提供认购」「不构成投资建议」），再匹配，否则会误报
  const cleaned = invText.replace(/[^。\n]*(不提供|不构成|不可|仅展示|仅信息|无需)[^。\n]*/g, '');
  const banned = cleaned.match(BANNED);
  rec('TC-29', '投资页无募资类词汇', !banned, banned ? '命中：' + banned[0] : '未出现');

  const confirm = P(6).locator('.confirm');
  if (await confirm.count()) {
    await confirm.click({ force: true });
    await page.waitForTimeout(500);
    const trackVisible = await P(6).locator('.track').count();
    rec('TC-32', '确认下单后进物流视图', trackVisible >= 1, `物流块 ${trackVisible}`);

    for (let i = 0; i < 4; i++) {
      const next = P(6).locator('.track .next');
      if (await next.count()) { await next.click({ force: true }); await page.waitForTimeout(280); }
    }
    const trackText = await P(6).innerText().catch(() => '');
    rec('TC-33', '推进到签收', /已签收/.test(trackText), /已签收/.test(trackText) ? '已签收' : '未到签收');
  } else {
    rec('TC-32', '确认下单后进物流视图', false, '未找到确认按钮');
    rec('TC-33', '推进到签收', false, '前置失败');
  }

  // ---------- M6 ----------
  await fresh('zh');
  const zhTitle = (await p0().locator('.cov2-title').innerText().catch(() => '')).replace(/\s/g, '');
  await page.evaluate(() => localStorage.setItem('dipian.lang', 'en'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  const enTitle = (await p0().locator('.cov2-title').innerText().catch(() => '')).replace(/\s/g, '');
  rec('TC-37', '中文切英文', /Develop|doing/i.test(enTitle) && enTitle !== zhTitle, enTitle.slice(0, 24));

  await page.evaluate(() => localStorage.setItem('dipian.lang', 'zh'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  const backTitle = (await p0().locator('.cov2-title').innerText().catch(() => '')).replace(/\s/g, '');
  rec('TC-38', '英文切回中文', backTitle === zhTitle, backTitle.slice(0, 16));

  // ---------- M7 ----------
  await fresh();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(700);
  const mobileVisible = await page.locator('#mobile').isVisible().catch(() => false);
  rec('TC-42', '窄屏自动切单机模式', mobileVisible, String(mobileVisible));

  const dots = await page.locator('#mdots i').count().catch(() => 0);
  rec('TC-43', '单机模式有分页圆点', dots >= 4, `圆点 ${dots}`);

  await page.setViewportSize({ width: 1800, height: 1000 });
  await page.waitForTimeout(700);
  const phonesBack = await page.locator('#stage .pwrap').count();
  rec('TC-47', '拉宽后回到展板', phonesBack >= 7, `展板 ${phonesBack}`);
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
