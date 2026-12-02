// 恢复「启动资金预估」页（投入预估 + 市场行情版），并接回步骤条与展板
import fs from 'node:fs';

const tplFile = 'design-demos/app/templates.js';
let s = fs.readFileSync(tplFile, 'utf8');

// ---------- 1 重新插入 tpl-invest ----------
if (!s.includes('"tpl-invest"')) {
  const html = [
    '<div class="scr" data-name="invest">',
    '  <div class="inv">',
    '    <div class="steps"><span data-step="project">立项</span><span data-step="team">团队</span><span data-step="invest">投资</span><span data-step="tech">选型</span><span data-step="order">下单</span></div>',
    '    <div class="h1" style="margin-top: 8px;">启动资金预估</div>',
    '    <div class="tiny" style="margin-top: 6px;">算的是你要投进去的钱，不是向别人募的钱</div>',
    '    <div class="round">',
    '      <div><b>¥2.8 万</b><span>一次性投入</span></div>',
    '      <div><b>¥1.4 万</b><span>每月固定</span></div>',
    '      <div><b>¥11.2 万</b><span>前 6 个月合计</span></div>',
    '      <div><b>6 个月</b><span>可撑到上线</span></div>',
    '    </div>',
    '    <div class="prog">',
    '      <div class="pline"><span>其中一次性支出 <b class="amt">¥2.8 万</b></span><span class="pct">25%</span></div>',
    '      <div class="track"><i style="width: 25%"></i></div>',
    '    </div>',
    '    <div class="idea-inv-lab">市场行情</div>',
    '    <div class="plist">',
    '      <div class="pl"><span class="who">同类产品定价<i>个人向工具</i></span><span class="mo">¥18–68/月</span><em>常见区间</em></div>',
    '      <div class="pl"><span class="who">目标人群规模<i>一线城市 25–35 岁</i></span><span class="mo">约 420 万</span><em>公开估算</em></div>',
    '      <div class="pl"><span class="who">订阅制付费转化<i>同类工具参考</i></span><span class="mo">2–5%</span><em>行业区间</em></div>',
    '    </div>',
    '    <div class="idea-inv-lab">投入明细</div>',
    '    <div class="terms">',
    '      <div><span>设备</span>笔记本与打样机 ¥2.4 万（一次性）</div>',
    '      <div><span>软件</span>开发与设计订阅 ¥600/月</div>',
    '      <div><span>外包</span>视觉与排版 ¥4,000（一次性）</div>',
    '      <div><span>留量</span>云服务与域名 ¥800/月</div>',
    '    </div>',
    '    <div class="inote" style="margin-top: 14px;">本页只做成本与行情参考，不涉及任何资金往来，也不构成投资建议。</div>',
    '    <button class="invbtn" disabled>信息参考 · 不可交易</button>',
    '    <div class="fine" style="margin-top: 10px;">行情数据为演示用途 · 实际情况请自行核实</div>',
    '  </div>',
    '</div>',
  ].join('');

  const marker = '(function injectTemplates';
  const at = s.indexOf(marker);
  const closeAt = s.lastIndexOf('};', at);
  s = s.slice(0, closeAt) + ',\n  "tpl-invest": ' + JSON.stringify(html) + '\n' + s.slice(closeAt);
}

// ---------- 2 步骤条恢复「投资」 ----------
// 现在的四步条：立项 / 团队 / 选型 / 下单
const four = '<span data-step=\\"project\\">立项</span><span data-step=\\"team\\">团队</span><span data-step=\\"tech\\">选型</span><span data-step=\\"order\\">下单</span>';
const five = '<span data-step=\\"project\\">立项</span><span data-step=\\"team\\">团队</span><span data-step=\\"invest\\">投资</span><span data-step=\\"tech\\">选型</span><span data-step=\\"order\\">下单</span>';
s = s.split(four).join(five);

fs.writeFileSync(tplFile, s, 'utf8');

// ---------- 3 展板恢复投资屏 ----------
const cvFile = 'design-demos/app/cover.js';
let cv = fs.readFileSync(cvFile, 'utf8');
cv = cv.replace(
  /const PHONES = \[[\s\S]*?\];/,
  `const PHONES = [
    { initial: 'cover',   x: 40,   y: 400, label: '一　封面（tab 1）' },
    { initial: 'idea',    x: 285,  y: 400, label: '二　灵感（tab 2）' },
    { initial: 'project', x: 530,  y: 400, label: '三　项目 ① 立项' },
    { initial: 'team',    x: 775,  y: 386, label: '四　项目 ② 团队' },
    { initial: 'invest',  x: 1020, y: 400, label: '五　项目 ③ 启动资金预估' },
    { initial: 'tech',    x: 1265, y: 386, label: '六　项目 ④ 开工清单' },
    { initial: 'order',   x: 1510, y: 400, label: '七　项目 ⑤ 确认清单' },
  ];`
);
fs.writeFileSync(cvFile, cv, 'utf8');

// ---------- 4 手机克隆与分组 ----------
const phFile = 'design-demos/app/phone.js';
let ph = fs.readFileSync(phFile, 'utf8');
ph = ph.replace(
  "['cover', 'idea', 'project', 'team', 'tech', 'order', 'me']",
  "['cover', 'idea', 'project', 'team', 'invest', 'tech', 'order', 'me']"
);
if (!ph.includes("invest: 'project'")) {
  ph = ph.replace("const GROUP = { cover: 'cover', idea: 'idea', me: 'me',", "const GROUP = { cover: 'cover', idea: 'idea', invest: 'project', me: 'me',");
}
fs.writeFileSync(phFile, ph, 'utf8');

console.log(JSON.stringify({
  template: fs.readFileSync(tplFile, 'utf8').includes('"tpl-invest"'),
  fiveSteps: (fs.readFileSync(tplFile, 'utf8').match(/data-step=\\\\"invest\\\\"/g) || []).length,
  phones: (fs.readFileSync(cvFile, 'utf8').match(/initial:/g) || []).length,
  clone: fs.readFileSync(phFile, 'utf8').includes("'invest'"),
}, null, 1));
