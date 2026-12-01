// 删除资金投入相关：投资页整屏、步骤条中的「投资」、我的页金额与投资入口
import fs from 'node:fs';

const tplFile = 'design-demos/app/templates.js';
let s = fs.readFileSync(tplFile, 'utf8');
const before = s.length;

// 1 删除整个 tpl-invest 定义
const key = '"tpl-invest": ';
const at = s.indexOf(key);
if (at >= 0) {
  // 找到该键值的结束引号
  const valStart = s.indexOf('"', at + key.length);
  let i = valStart + 1, end = -1;
  while (i < s.length) {
    if (s[i] === '\\') { i += 2; continue; }
    if (s[i] === '"') { end = i; break; }
    i += 1;
  }
  // 连同后面的逗号与换行一起删掉
  let cutEnd = end + 1;
  while (cutEnd < s.length && (s[cutEnd] === ',' || s[cutEnd] === '\r' || s[cutEnd] === '\n')) cutEnd += 1;
  s = s.slice(0, at) + s.slice(cutEnd);
}

// 2 所有步骤条去掉「投资」
s = s.split('<span data-step="invest">投资</span>').join('');

// 3 我的页：统计与菜单里的资金/股权
s = s.split('<div><b>90%</b><span>持有股份</span></div>').join('<div><b>4</b><span>条灵感</span></div>');
s = s.split('<div><b class="money">¥5 万</b><span>已确认</span></div>').join('<div><b>2</b><span>已判断</span></div>');
s = s.split('<div data-go="invest"><span>投资记录</span><em>¥5 万 · 待签约</em></div>').join('');

fs.writeFileSync(tplFile, s, 'utf8');

// 4 展板：去掉投资页，重排序号
const cvFile = 'design-demos/app/cover.js';
let cv = fs.readFileSync(cvFile, 'utf8');
cv = cv.replace(
  /const PHONES = \[[\s\S]*?\];/,
  `const PHONES = [
    { initial: 'cover',   x: 40,   y: 400, label: '一　封面（tab 1）' },
    { initial: 'idea',    x: 285,  y: 400, label: '二　灵感（tab 2）' },
    { initial: 'project', x: 530,  y: 400, label: '三　项目 ① 立项' },
    { initial: 'team',    x: 775,  y: 386, label: '四　项目 ② 团队' },
    { initial: 'tech',    x: 1020, y: 400, label: '五　项目 ③ 开工清单' },
    { initial: 'order',   x: 1265, y: 386, label: '六　项目 ④ 确认清单' },
  ];`
);
fs.writeFileSync(cvFile, cv, 'utf8');

// 5 手机克隆列表与分组
const phFile = 'design-demos/app/phone.js';
let ph = fs.readFileSync(phFile, 'utf8');
ph = ph.replace(
  "['cover', 'idea', 'project', 'team', 'invest', 'tech', 'order', 'me']",
  "['cover', 'idea', 'project', 'team', 'tech', 'order', 'me']"
);
ph = ph.replace("invest: 'project', ", '');
fs.writeFileSync(phFile, ph, 'utf8');

// 6 团队页：月度人力改成人数
let t2 = fs.readFileSync(tplFile, 'utf8');
t2 = t2.split('<b class="money">4.2万</b><span>月度人力</span>').join('<b>4.2</b><span>人月投入</span>');
fs.writeFileSync(tplFile, t2, 'utf8');

console.log(JSON.stringify({
  investTemplate: fs.readFileSync(tplFile, 'utf8').includes('"tpl-invest"') ? '仍在' : '已删',
  stepSpans: (fs.readFileSync(tplFile, 'utf8').match(/data-step="invest"/g) || []).length,
  equity: fs.readFileSync(tplFile, 'utf8').includes('持有股份') ? '仍在' : '已删',
  phones: (fs.readFileSync(cvFile, 'utf8').match(/initial:/g) || []).length,
  clone: fs.readFileSync(phFile, 'utf8').includes("'invest'") ? '仍在' : '已删',
}, null, 1));
