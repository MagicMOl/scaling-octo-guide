// 三屏截图 + 交互自检：灵感库 / 判断结果 / 隐私中心，含落点与归档动效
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
const page = await browser.newPage({ viewport: { width: 460, height: 930 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(400);

// 屏 1
await page.screenshot({ path: 'crops9/idea-1-list.png' });
rec('灵感库首屏', await page.locator('#view-list.on').count() === 1, '');
rec('显示待判断计数', /7 条待判断/.test(await page.locator('#view-list').innerText()), '');
rec('隐私提示在首屏', /只存在这台手机/.test(await page.locator('#view-list').innerText()), '');

// 打开记录浮层
await page.click('#openComposer');
await page.waitForTimeout(400);
rec('记录浮层可打开', await page.locator('.composer.on').count() === 1, '');
await page.fill('#composerText', '给外卖骑手做一个雨天路线提醒');
await page.screenshot({ path: 'crops9/idea-2-composer.png' });

// 判断：捕获落点动效
await page.click('#saveAndJudge');
await page.waitForTimeout(320);
const dotsOn = await page.locator('#dots.on i').count();
await page.screenshot({ path: 'crops9/idea-3-drop.png' });
rec('落点动效有光点', dotsOn >= 6, dotsOn);

// 结果屏
await page.waitForTimeout(1200);
rec('进入判断结果', await page.locator('#view-detail.on').count() === 1, '');
const detail = await page.locator('#view-detail').innerText();
rec('给出三档结论', /值得做|再看看|不值得/.test(detail), '');
rec('有三维评分', /需求/.test(detail) && /差异/.test(detail) && /可做/.test(detail), '');
rec('有最缺什么', /最缺/.test(detail), '');
rec('有 7 天内动作', /7 天内/.test(detail), '');
rec('有 AI 标注与免责', /AI 生成/.test(detail) && /不构成/.test(detail), '');
rec('有反馈入口', /反馈/.test(detail), '');
await page.screenshot({ path: 'crops9/idea-4-detail.png' });

// 归档动效
await page.click('#archiveBtn');
await page.waitForTimeout(600);
rec('归档后回到列表', await page.locator('#view-list.on').count() === 1, '');

// 隐私中心
await page.click('#toPrivacy');
await page.waitForTimeout(400);
const priv = await page.locator('#view-privacy').innerText();
rec('隐私中心可打开', await page.locator('#view-privacy.on').count() === 1, '');
rec('列明本机存了什么', /灵感/.test(priv) && /判断结果/.test(priv), '');
rec('同步默认关闭', /未开启/.test(priv), '');
rec('有导出入口', /导出/.test(priv), '');
rec('有删除入口', /删除/.test(priv), '');
rec('说明服务端不落库', /不落库/.test(priv), '');
await page.screenshot({ path: 'crops9/idea-5-privacy.png' });

// 删除二次确认
await page.click('#delBtn');
await page.waitForTimeout(200);
rec('删除需二次确认', /确认删除/.test(await page.locator('#delBtn').innerText()), '');

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
