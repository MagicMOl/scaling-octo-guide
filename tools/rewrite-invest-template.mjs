// 修复：整段重写 tpl-invest 的值（含「下一步：选型」按钮）
import fs from 'node:fs';

const f = 'design-demos/app/templates.js';
let s = fs.readFileSync(f, 'utf8');

const html = [
  '<div class="scr" data-name="invest">',
  '  <div class="inv">',
  '    <div class="steps"><span data-step="project">立项</span><span data-step="team">团队</span><span data-step="invest">预算</span><span data-step="tech">选型</span><span data-step="order">下单</span></div>',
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
  '    <button class="allin" data-go="tech" style="margin-top: 14px;">下一步：选型</button>',
  '  </div>',
  '</div>',
].join('');

const key = '"tpl-invest": ';
const at = s.indexOf(key);
if (at < 0) throw new Error('找不到 tpl-invest');
const valStart = s.indexOf('"', at + key.length);
let i = valStart + 1, end = -1;
while (i < s.length) {
  if (s[i] === '\\') { i += 2; continue; }
  if (s[i] === '"') { end = i; break; }
  i += 1;
}
if (end < 0) throw new Error('找不到值结束');
s = s.slice(0, valStart) + JSON.stringify(html) + s.slice(end + 1);
fs.writeFileSync(f, s, 'utf8');

console.log(JSON.stringify({ fixed: fs.readFileSync(f, 'utf8').includes('下一步：选型') }, null, 1));
