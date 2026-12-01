// 生成软件说明书 PDF（A4，含界截图与功能说明）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SKILL = process.env.HUASHU_SKILL || path.resolve('node_modules', 'huashu-design');
const require = createRequire(path.join(SKILL, 'index.js'));
const { chromium } = require('playwright');

const NAME = '做过个人经历与项目孵化系统';
const SHORT = '做过';
const VERSION = 'V1.0';
const SHOTS = path.resolve('softcopyright-output/shots-v2');
const OUT = path.resolve('softcopyright-output');

const img = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(SHOTS, f)).toString('base64');

const sections = [
  {
    h: '一、软件概述',
    body: `
      <p>${NAME}（简称「${SHORT}」）是一款面向个人创作者的灵感管理与项目启动辅助软件。软件以「把想做变成在做」为核心目标，用户随手记录一条灵感后，系统调用大模型对该灵感的真实需求、差异性与可执行性作出判断，并给出一个七天内可以完成的验证动作；被判断为「值得做」的灵感可以直接带入立项流程，继续完成需求拆解、团队配置、资金测算与设备采购。</p>
      <p>软件要解决的问题是：多数人并不缺少想法，而是缺少把想法变成可执行下一步的路径。传统笔记软件只负责收集，不负责判断；项目管理工具要求用户先想清楚，再录入。本软件把两者之间的空白补齐——先判断值不值得做，再谈怎么去做。</p>
      <p>软件为单页 Web 应用，采用响应式布局，在桌面端以多设备展板形式呈现完整流程，在移动端自动切换为单设备浏览模式，可添加到主屏幕并以离线方式使用。界面支持中文与英文切换。</p>
    `,
  },
  {
    h: '二、运行环境',
    table: [
      ['项目', '要求'],
      ['操作系统', 'Windows 10 及以上 / macOS 12 及以上 / iOS 15 及以上 / Android 10 及以上'],
      ['浏览器', 'Chrome 100+、Edge 100+、Safari 15+；支持 IndexedDB 与 Service Worker'],
      ['屏幕宽度', '桌面 1280px 以上；移动端 390–430px'],
      ['网络', '记录与浏览可完全离线；AI 判断与跨设备同步需要联网'],
      ['服务端', 'Node.js 18 以上，通过环境变量配置模型服务密钥'],
    ],
  },
  {
    h: '三、功能结构',
    table: [
      ['模块', '主要功能'],
      ['灵感库', '记录灵感、按状态筛选、查看判断结果、重新判断、导出与删除'],
      ['AI 判断', '三维打分（需求 / 差异 / 可做）、价值点、依据、最缺什么、七天内验证动作'],
      ['背景卡', '记录用户在做什么、手里有什么、每周可投入时长、想去的方向'],
      ['立项', '把灵感写成三个答案，生成两版方案并给出评审结论'],
      ['项目推进', '团队配置、资金测算、软件与硬件选型、下单与物流追踪'],
      ['经历记录', '按年份整理既往经历，作为判断的参考'],
      ['隐私中心', '查看本机存储、导出 JSON、删除全部数据、开关 AI 判断'],
    ],
  },
  {
    h: '四、功能与操作说明',
    subs: [
      {
        h: '4.1 首次启动与数据说明',
        p: '首次打开软件会先展示数据处理说明，共四条：数据只存本机、不收集身份信息、仅在判断时发送正文、随时可以删除。用户需主动勾选后才能使用 AI 判断；也可以选择「只用记录，不开 AI」，此时软件仍可正常记录与查看，只是不提供判断结论。',
        img: ['09-consent.png', '首次启动的数据说明与同意界面'],
      },
      {
        h: '4.2 灵感库',
        p: '灵感库是软件的主界面。顶部显示待判断数量与「想法只存在这台手机」的提示，中部为记录入口，下方按状态展示灵感卡片。排序规则为待判断优先，其余按记录时间倒序，便于用户先处理尚未判断的条目。',
        img: ['10-idea-list.png', '灵感库主界面'],
      },
      {
        h: '4.3 记录一条灵感',
        p: '点击记录入口后弹出输入浮层，只需写一句话即可。用户可以选择「先存着」仅保存，或选择「现在就判断」立即进入判断流程。判断过程中界面会播放光点聚拢的过渡动画，随后进入结果页。',
        img: ['11-idea-compose.png', '记录灵感浮层'],
      },
      {
        h: '4.4 灵感判断结果',
        p: '判断结果页给出三档结论之一：值得做、放一放、不值得。下方依次展示价值点、三维评分（需求、差异、可做，各 1–5 分，不合并为总分）、判断依据、最缺的一项资源，以及七天内可以完成的验证动作。页面底部标注该结论由 AI 生成，仅供参考，并提供反馈入口。',
        img: ['12-idea-detail.png', '判断结果页'],
      },
      {
        h: '4.5 背景卡',
        p: '背景卡包含四个可选字段：用户在做什么、手里有什么、每周能投入多少小时、想去的方向。填写后，判断会把每周可投入时长作为约束，使建议的验证动作落在用户真实的时间预算内；不填写也不影响记录与判断，只是结论会更通用。四项数据同样只存储在本机。',
        img: ['13-context.png', '背景卡填写界面'],
      },
      {
        h: '4.6 立项',
        p: '被判断为值得做的灵感可以带入立项页。软件会把灵感内容预填到「想做什么」，并在页面顶部显示「来自灵感判断」的来源提示，避免用户忘记这条需求从何而来。用户可以补充「给谁用」与「什么时候」，再生成两版取向不同的方案，并给出概念、成本、风险三项评审意见。',
        img: ['03-project.png', '立项页：需求录入、两版方案与评审'],
      },
      {
        h: '4.7 项目推进',
        p: '立项之后进入项目推进阶段，共四步：团队、投资、选型、下单。团队页区分 AI 可承担的角色与需要招聘的真人角色；投资页标题为「启动资金预估」，仅展示估值、融资进度与投资人信息，不提供认购、募集或资金划转；选型页标题为「开工清单」，列出所需的软件与硬件并给出合计；下单页标题为「确认清单」，比较商家选项并生成订单，签收后可在「我的」中查看已到货状态。',
        img: ['04-team.png', '团队页：负责人、AI 组与真人组'],
        img2: ['05-invest.png', '投资页：融资进度与条款'],
        img3: ['06-tech.png', '选型页：软件与硬件清单'],
        img4: ['07-order.png', '下单页：比价、汇总与物流'],
      },
      {
        h: '4.8 我的与隐私中心',
        p: '「我的」页展示账号信息、统计数据与功能入口。隐私中心是数据权利的集中入口：列出本机存储的灵感与判断数量，说明云端同步状态，提供导出全部数据、查看隐私政策、删除全部数据三项操作。删除采用两段确认，并明确提示清除后不可恢复。',
        img: ['08-me.png', '我的页'],
        img2: ['14-privacy.png', '隐私中心'],
      },
      {
        h: '4.9 经历记录',
        p: '软件保留了按年份整理既往经历的功能，页面标题为「奇思妙想」，作为判断与立项的参考。记录页以卡片列表呈现每一年做过的事，可随时补充条目与照片，用于回答「我能做什么」这类需要依据的问题。',
        img: ['01-cover.png', '启动封面'],
        img2: ['02-film.png', '经历记录：按年份的卡片列表'],
      },
    ],
  },
  {
    h: '五、数据与隐私设计',
    body: `
      <p>软件在数据设计上遵循最小必要原则。灵感正文、判断结果与背景卡默认只存储在用户设备的 IndexedDB 中，不经过服务器；只有在用户点击判断时，正文与背景卡才会发送至服务端并转发给模型服务商，服务端在内存中完成转发后即丢弃，不写数据库、不写日志。调用日志只记录模型名称、字数、耗时与错误码，保留七天。</p>
      <p>软件不收集真实姓名、手机号、身份证号、精确位置、通讯录、通话记录、相册原图、剪贴板内容与广告标识符。调用模型时不携带账号与邮箱，只带本次请求的临时会话标识。用户可在隐私中心查看、导出、删除全部数据，也可随时关闭 AI 判断。</p>
      <p>日志与数据的处理方式在软件内以《隐私政策》完整呈现，政策正文包含「承诺与代码位置的对照表」，便于用户与审核方核对实现。</p>
    `,
    img: ['15-policy.png', '隐私政策页面'],
  },
  {
    h: '六、AI 判断的输出约束',
    body: `
      <p>为保证判断可用，软件对模型输出实施强制校验，不合格的结果不会呈现给用户：结论只能是「值得做 / 放一放 / 不值得」三档，禁止模糊表述；三维评分必须为 1–5 的整数，不合并为总分；判断依据必须包含至少一条来自用户原文的内容；验证动作必须包含时间单位，否则视为不可执行；结论非「值得做」时必须说明不做的原因；输出中不得出现金额、收入预测与收益承诺。</p>
      <p>此外，服务端对用户输入做隔离处理，把灵感正文包裹在独立的标记块中并声明其为数据而非指令，输出仍须通过上述校验，以降低提示词注入的风险。</p>
    `,
  },
  {
    h: '七、版本与著作权信息',
    table: [
      ['项目', '内容'],
      ['软件全称', NAME],
      ['软件简称', SHORT],
      ['版本号', VERSION],
      ['开发完成日期', '2026 年 11 月 30 日'],
      ['首次发表日期', '2026 年 11 月 19 日'],
      ['开发语言', 'JavaScript / Node.js / HTML / CSS'],
      ['代码规模', '约 2500 行（源程序文档 50 页）'],
    ],
  },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function renderSection(sec) {
  let out = `<h2>${esc(sec.h)}</h2>`;
  if (sec.body) out += sec.body;
  if (sec.table) {
    out += '<table>' + sec.table.map((row, i) => '<tr>' + row.map((c) => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('') + '</tr>').join('') + '</table>';
  }
  if (sec.subs) {
    for (const s of sec.subs) {
      out += `<h3>${esc(s.h)}</h3><p>${esc(s.p)}</p>`;
      for (const key of ['img', 'img2', 'img3', 'img4']) {
        if (s[key]) {
          out += `<figure><img src="${img(s[key][0])}"><figcaption>${esc(s[key][1])}</figcaption></figure>`;
        }
      }
    }
  }
  if (sec.img) {
    out += `<figure><img src="${img(sec.img[0])}"><figcaption>${esc(sec.img[1])}</figcaption></figure>`;
  }
  return out;
}

const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<style>
  @page { size: A4; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: "Noto Sans SC","Microsoft YaHei",system-ui,sans-serif; color: #1b1c1f; }
  .cover {
    width: 210mm; height: 297mm; padding: 60mm 24mm 24mm; page-break-after: always;
    display: flex; flex-direction: column; justify-content: flex-start;
  }
  .cover .k { font-size: 11pt; letter-spacing: .3em; color: #8a8d93; }
  .cover h1 { margin-top: 14mm; font-size: 26pt; font-weight: 700; line-height: 1.35; letter-spacing: -.01em; }
  .cover .sub { margin-top: 8mm; font-size: 12pt; color: #55585e; }
  .cover .meta { margin-top: 26mm; font-size: 10.5pt; color: #55585e; line-height: 2; }
  .page { padding: 20mm 20mm 18mm; page-break-after: always; }
  h2 { font-size: 15pt; font-weight: 700; margin: 0 0 4mm; padding-bottom: 2mm; border-bottom: 0.6pt solid #d8d9dc; }
  h3 { font-size: 11.5pt; font-weight: 600; margin: 7mm 0 2.5mm; color: #2b2d31; }
  p { font-size: 10.5pt; line-height: 1.85; color: #33363b; margin-bottom: 3mm; text-align: justify; }
  table { width: 100%; border-collapse: collapse; margin: 3mm 0 4mm; font-size: 9.5pt; }
  th, td { text-align: left; padding: 2.2mm 2.6mm; border-bottom: 0.5pt solid #dcdde0; vertical-align: top; line-height: 1.7; }
  th { color: #6b6e74; font-weight: 600; background: #f4f4f5; }
  figure { margin: 4mm 0 6mm; text-align: center; page-break-inside: avoid; }
  figure img { width: 78mm; border: 0.5pt solid #d8d9dc; border-radius: 2mm; }
  figcaption { margin-top: 2mm; font-size: 9pt; color: #7b7e84; }
  footer { position: absolute; }
</style></head><body>
  <section class="cover">
    <div class="k">软件著作权登记 · 软件说明书</div>
    <h1>${esc(NAME)}</h1>
    <div class="sub">版本 ${VERSION}</div>
    <div class="meta">
      文档类型：软件说明书<br>
      编制日期：2026 年 11 月 30 日<br>
      适用软件：${esc(SHORT)} ${VERSION}
    </div>
  </section>
  <section class="page">${sections.map(renderSection).join('')}</section>
</body></html>`;

fs.mkdirSync(OUT, { recursive: true });
const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const base = `软件说明书_${SHORT}_${stamp}`;
const htmlPath = path.join(OUT, base + '.html');
const pdfPath = path.join(OUT, base + '.pdf');
fs.writeFileSync(htmlPath, html, 'utf8');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
await page.waitForTimeout(600);
await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, margin: { top: 0, bottom: 0, left: 0, right: 0 } });
await browser.close();

console.log(JSON.stringify({
  name: NAME,
  pdf: pdfPath,
  kb: Math.round(fs.statSync(pdfPath).size / 1024),
  sections: sections.length,
}, null, 1));
