// 首次同意页端到端：默认不勾选、拒绝 AI 仍可用、选择被记住、可回看
import path from 'node:path';
import { createRequire } from 'node:module';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const PAGE = process.env.PAGE_URL || 'http://127.0.0.1:8092/design-demos/ui-idea/index.html';
const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 90) });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 460, height: 930 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));

// ---------- 首次进入 ----------
await page.goto(PAGE, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(900);

rec('首次进入弹出同意页', await page.locator('#consent.on').count() === 1, '');
const box = await page.locator('#consent').innerText();
rec('说明分成四条', /只存本机/.test(box) && /不收身份/.test(box) && /判断才发送/.test(box) && /随时可删/.test(box), '');
rec('未勾选时主按钮禁用', await page.locator('#consentOk').isDisabled(), '');
rec('默认未勾选（不预勾）', await page.locator('#consentCheck').isChecked() === false, '');
rec('提供只记录不开 AI 的选项', await page.locator('#consentNoAi').isVisible(), '');
rec('可查看政策全文', (await page.locator('#consent a[href*="privacy.html"]').count()) === 1, '');
await page.screenshot({ path: 'crops9/consent-1.png' });

// 勾选后按钮可用
await page.click('#consentCheck');
rec('勾选后按钮可用', await page.locator('#consentOk').isEnabled(), '');

// 先测拒绝 AI 的路径
await page.click('#consentNoAi');
await page.waitForTimeout(500);
rec('拒绝 AI 后关闭同意页', await page.locator('#consent.on').count() === 0, '');
const consentVal = await page.evaluate(() => localStorage.getItem('zuoguo.consent.v1'));
rec('选择被记住（ai:false）', /"ai":false/.test(String(consentVal)), String(consentVal).slice(0, 40));

// 关闭 AI 后记录不调接口
await page.click('#openComposer');
await page.waitForTimeout(300);
let called = 0;
page.on('request', (r) => { if (r.url().includes('/api/idea/analyze')) called += 1; });
await page.fill('#composerText', '给老人做一个大字版记账');
await page.click('#saveAndJudge');
await page.waitForTimeout(900);
rec('关闭 AI 时不发判断请求', called === 0, String(called));
const saved = await page.evaluate(async () => (await window.RL_IDEA_STORE.listIdeas()).some((x) => x.text.includes('大字版记账')));
rec('关闭 AI 时仍然保存', saved === true, String(saved));

// 刷新后不再弹
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(800);
rec('刷新后不再弹同意页', await page.locator('#consent.on').count() === 0, '');

// ---------- 隐私中心可回看 ----------
await page.click('#toPrivacy');
await page.waitForTimeout(400);
rec('隐私中心有政策入口', (await page.locator('#policyBtn').count()) === 1, '');
await page.click('#consentBtn');
await page.waitForTimeout(400);
rec('可重新查看首次说明', await page.locator('#consent.on').count() === 1, '');
await page.click('#consentCheck');
await page.click('#consentOk');
await page.waitForTimeout(400);
const afterAgree = await page.evaluate(() => localStorage.getItem('zuoguo.consent.v1'));
rec('重新同意后记录 ai:true', /"ai":true/.test(String(afterAgree)), String(afterAgree).slice(0, 40));

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, pageErrors: errs, results }, null, 1));
if (failed.length || errs.length) process.exitCode = 1;
