// 商店截图批量导出：按各平台尺寸合成带说明的竖图
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const SRC = 'softcopyright-output/shots-v2';
const OUT = 'store-assets';

// 七屏 + 说明
const SHOTS = [
  ['01-cover.png', '把「想做」变成「在做」', '记录想法，判断值不值得做，再拆成能开工的清单'],
  ['02-idea.png', '随手记一句', '想到什么写什么，之后随时可以判断'],
  ['03-project.png', '三个问题，把想法说清楚', '给出两版方案与评审意见'],
  ['04-team.png', '谁来做，先算清楚', 'AI 承担什么，还需要招谁'],
  ['05-invest.png', '要投多少，市场什么行情', '一次性投入、每月固定、同类定价参考'],
  ['06-tech.png', '买什么，买哪家', '软件与硬件清单一次列全'],
  ['07-order.png', '什么时候到，谁发货', '比商家、看交付、跟踪物流'],
];

const EN = {
  '01-cover.png': ['From “want to” to “doing”', 'Capture an idea, judge it, then turn it into a to-do list'],
  '02-idea.png': ['One line is enough', 'Write it down now, judge it later'],
  '03-project.png': ['Three questions, one clear idea', 'Two options and a review'],
  '04-team.png': ['Who does the work', 'What AI covers, who to hire'],
  '05-invest.png': ['What it costs, what the market looks like', 'One-off, monthly, comparable pricing'],
  '06-tech.png': ['What to buy, where to buy', 'Software and hardware in one list'],
  '07-order.png': ['When it arrives, who ships', 'Compare shops, delivery and tracking'],
};

const TARGETS = [
  { dir: 'ios-6.7-1290x2796', w: 1290, h: 2796, pad: 0.10, caption: 86, sub: 46, gap: 90, phone: 0.80 },
  { dir: 'ios-6.5-1242x2688', w: 1242, h: 2688, pad: 0.10, caption: 82, sub: 44, gap: 86, phone: 0.80 },
  { dir: 'android-1080x1920', w: 1080, h: 1920, pad: 0.09, caption: 64, sub: 34, gap: 58, phone: 0.63 },
];

function dataUri(file) {
  const b = fs.readFileSync(path.join(SRC, file));
  return 'data:image/png;base64,' + b.toString('base64');
}

function html({ uri, title, sub, w, h, caption, subSize, gap, phone }) {
  const phoneW = Math.round(w * phone);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: ${w}px; height: ${h}px; }
    body {
      background:
        radial-gradient(1200px 900px at 50% -10%, #FFFFFF 0%, rgba(255,255,255,0) 60%),
        linear-gradient(180deg, #F2F3F4 0%, #E7E8EA 100%);
      font-family: "Microsoft YaHei", "PingFang SC", system-ui, sans-serif;
      display: flex; flex-direction: column; align-items: center;
      padding: ${Math.round(h * 0.075)}px ${Math.round(w * 0.08)}px ${Math.round(h * 0.04)}px;
    }
    .title { font-size: ${caption}px; font-weight: 700; color: #23252A; letter-spacing: -0.01em; text-align: center; line-height: 1.25; }
    .sub { margin-top: ${Math.round(gap * 0.35)}px; font-size: ${subSize}px; color: #7A7E85; text-align: center; line-height: 1.6; }
    .shot {
      margin-top: ${gap}px; width: ${phoneW}px;
      border-radius: ${Math.round(phoneW * 0.075)}px;
      overflow: hidden; background: #fff;
      box-shadow: 0 ${Math.round(w * 0.02)}px ${Math.round(w * 0.06)}px rgba(30,34,40,.18);
    }
    .shot img { width: 100%; display: block; }
  </style></head><body>
    <div class="title">${title}</div>
    <div class="sub">${sub}</div>
    <div class="shot"><img src="${uri}"></div>
  </body></html>`;
}

const browser = await chromium.launch({ channel: 'chrome' });
const report = [];

for (const t of TARGETS) {
  const dir = path.join(OUT, t.dir);
  fs.mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: t.w, height: t.h }, deviceScaleFactor: 1 });
  let i = 0;
  for (const [file, title, sub] of SHOTS) {
    i += 1;
    await page.setContent(html({
      uri: dataUri(file), title, sub,
      w: t.w, h: t.h, caption: t.caption, subSize: t.sub, gap: t.gap, phone: t.phone,
    }), { waitUntil: 'load' });
    await page.waitForTimeout(160);
    const name = String(i).padStart(2, '0') + '-' + file.replace(/^\d\d-/, '').replace('.png', '') + '.png';
    await page.screenshot({ path: path.join(dir, name) });
  }
  await page.close();
  report.push({ dir: t.dir, size: `${t.w}x${t.h}`, count: i });
}

// 英文版：只出 6.7 寸一套
{
  const t = TARGETS[0];
  const dir = path.join(OUT, 'ios-6.7-1290x2796-en');
  fs.mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: t.w, height: t.h }, deviceScaleFactor: 1 });
  let i = 0;
  for (const [file] of SHOTS) {
    i += 1;
    const [title, sub] = EN[file];
    await page.setContent(html({
      uri: dataUri(file), title, sub,
      w: t.w, h: t.h, caption: t.caption, subSize: t.sub, gap: t.gap, phone: t.phone,
    }), { waitUntil: 'load' });
    await page.waitForTimeout(160);
    const name = String(i).padStart(2, '0') + '-' + file.replace(/^\d\d-/, '').replace('.png', '') + '.png';
    await page.screenshot({ path: path.join(dir, name) });
  }
  await page.close();
  report.push({ dir: 'ios-6.7-1290x2796-en', size: `${t.w}x${t.h}`, count: i });
}

await browser.close();
console.log(JSON.stringify({ report }, null, 1));
