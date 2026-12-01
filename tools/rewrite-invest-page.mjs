// 投资页改造：从「融资」改为「投入预估 + 市场行情」，明确不做募集
import fs from 'node:fs';

// ---------- 1 模板替换 ----------
const tplFile = 'design-demos/app/templates.js';
let s = fs.readFileSync(tplFile, 'utf8');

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
  '    <div class="plist">',
  '      <div class="pl"><span class="who">同类产品定价<i>个人向工具</i></span><span class="mo">¥18–68/月</span><em>常见区间</em></div>',
  '      <div class="pl"><span class="who">目标人群规模<i>一线城市 25–35 岁</i></span><span class="mo">约 420 万</span><em>公开估算</em></div>',
  '      <div class="pl"><span class="who">订阅制付费转化<i>同类工具参考</i></span><span class="mo">2–5%</span><em>行业区间</em></div>',
  '    </div>',
  '    <div class="terms">',
  '      <div><span>设备</span>笔记本与打样机 ¥2.4 万（一次性）</div>',
  '      <div><span>软件</span>开发与设计订阅 ¥600/月</div>',
  '      <div><span>外包</span>视觉与排版 ¥4,000（一次性）</div>',
  '      <div><span>留量</span>云服务与域名 ¥800/月</div>',
  '    </div>',
  '    <div class="inote" style="margin-top: 14px;">本页只做成本与行情参考：不做募集、不接受认购、不涉及资金划转，也不构成投资建议。</div>',
  '    <button class="invbtn" disabled>信息参考 · 不可交易</button>',
  '    <div class="fine" style="margin-top: 10px;">行情数据为演示用途 · 实际情况请自行核实</div>',
  '  </div>',
  '</div>',
].join('');

// 找到 tpl-invest 的值并整段替换
const key = '"tpl-invest": ';
const at = s.indexOf(key);
if (at < 0) throw new Error('找不到 tpl-invest');
const valStart = s.indexOf('"', at + key.length);
// 值是以引号包裹的 JSON 字符串，逐字符找到结束引号（考虑转义）
let i = valStart + 1, end = -1;
while (i < s.length) {
  if (s[i] === '\\') { i += 2; continue; }
  if (s[i] === '"') { end = i; break; }
  i += 1;
}
if (end < 0) throw new Error('找不到字符串结束');
s = s.slice(0, valStart) + JSON.stringify(html) + s.slice(end + 1);
fs.writeFileSync(tplFile, s, 'utf8');

// ---------- 2 英文词条 ----------
const i18nFile = 'design-demos/app/i18n.js';
let en = fs.readFileSync(i18nFile, 'utf8');
const pairs = [
  ['启动资金预估', 'Startup budget'],
  ['算的是你要投进去的钱，不是向别人募的钱', 'What you put in — not what you raise from others'],
  ['一次性投入', 'One-off'],
  ['每月固定', 'Monthly'],
  ['前 6 个月合计', 'First 6 months'],
  ['可撑到上线', 'Runway to launch'],
  ['其中一次性支出', 'One-off share'],
  ['同类产品定价', 'Comparable pricing'],
  ['个人向工具', 'personal tools'],
  ['常见区间', 'typical'],
  ['目标人群规模', 'Addressable users'],
  ['一线城市 25–35 岁', 'tier-1 cities, 25–35'],
  ['公开估算', 'public est.'],
  ['订阅制付费转化', 'Subscription conversion'],
  ['同类工具参考', 'similar tools'],
  ['行业区间', 'industry range'],
  ['设备', 'Devices'],
  ['软件', 'Software'],
  ['外包', 'Contracting'],
  ['留量', 'Cloud'],
  ['本页只做成本与行情参考：不做募集、不接受认购、不涉及资金划转，也不构成投资建议。', 'Cost and market reference only: no fundraising, no subscriptions, no money transfer, not investment advice.'],
  ['信息参考 · 不可交易', 'Reference only · not tradable'],
  ['行情数据为演示用途 · 实际情况请自行核实', 'Market data is illustrative · verify before acting'],
];
for (const [zh, e] of pairs) {
  const line = JSON.stringify(zh) + ': ' + JSON.stringify(e) + ',';
  if (!en.includes(JSON.stringify(zh) + ':')) en = en.replace('};', line + '\n};');
}
fs.writeFileSync(i18nFile, en, 'utf8');

console.log(JSON.stringify({
  replaced: fs.readFileSync(tplFile, 'utf8').includes('不做募集'),
  noValuation: !fs.readFileSync(tplFile, 'utf8').includes('投前估值'),
  i18n: fs.readFileSync(i18nFile, 'utf8').includes('not investment advice'),
}, null, 1));
