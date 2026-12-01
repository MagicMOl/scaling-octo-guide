// 移除「奇思妙想」记录页：展板、导航、手机顺序、封面去向
import fs from 'node:fs';

const p = 'design-demos/app/cover.js';
let s = fs.readFileSync(p, 'utf8');

// 展板：去掉 film，重排 x 与序号
const before = s.match(/const PHONES = \[[\s\S]*?\];/);
if (!before) throw new Error('找不到 PHONES');
const phones = `const PHONES = [
    { initial: 'cover',   x: 40,   y: 400, label: '一　封面（tab 1）' },
    { initial: 'project', x: 285,  y: 400, label: '二　项目 ① 立项' },
    { initial: 'team',    x: 530,  y: 386, label: '三　项目 ② 团队' },
    { initial: 'invest',  x: 775,  y: 400, label: '四　项目 ③ 投资' },
    { initial: 'tech',    x: 1020, y: 386, label: '五　项目 ④ 选型' },
    { initial: 'order',   x: 1265, y: 400, label: '六　项目 ⑤ 下单' },
  ];`;
s = s.replace(before[0], phones);

// 导航：去掉 film
const tabsBefore = s.match(/const TABS = \[[\s\S]*?\];/);
if (!tabsBefore) throw new Error('找不到 TABS');
const tabs = `const TABS = [
    { key: 'cover', label: '封面' },
    { key: 'project', label: '项目' },
    { key: 'me', label: '我' },
  ];`;
s = s.replace(tabsBefore[0], tabs);

// 封面点击去向：原本进 film，改为进 project
s = s.split('data-go="film"').join('data-go="project"');

fs.writeFileSync(p, s, 'utf8');

// 手机克隆列表：去掉 film
const q = 'design-demos/app/phone.js';
let ph = fs.readFileSync(q, 'utf8');
ph = ph.replace(
  "['cover', 'film', 'project', 'team', 'invest', 'tech', 'order', 'me']",
  "['cover', 'project', 'team', 'invest', 'tech', 'order', 'me']"
);
// GROUP 里去掉 film
ph = ph.replace("const GROUP = { cover: 'cover', film: 'film', me: 'me',", "const GROUP = { cover: 'cover', me: 'me',");
fs.writeFileSync(q, ph, 'utf8');

// 手机顺序：去掉 film
const m = 'design-demos/app/mobile.js';
let mo = fs.readFileSync(m, 'utf8');
mo = mo.replace("const ORDER = ['cover', 'film', 'project', 'me'];", "const ORDER = ['cover', 'project', 'me'];");
fs.writeFileSync(m, mo, 'utf8');

console.log(JSON.stringify({
  phones: fs.readFileSync(p, 'utf8').includes("initial: 'film'") ? '仍有 film' : '已移除',
  tabs: fs.readFileSync(p, 'utf8').includes("key: 'film'") ? '仍有 film' : '已移除',
  clone: fs.readFileSync(q, 'utf8').includes("'cover', 'film'") ? '仍有 film' : '已移除',
  order: fs.readFileSync(m, 'utf8').includes("'film'") ? '仍有 film' : '已移除',
}, null, 1));
