// 软著素材同步删页：截图去掉记录页，说明书去掉对应章节
import fs from 'node:fs';

// ---------- 1 截图脚本：六屏，去掉 film ----------
const sp = 'tools/shot-manual-v2.mjs';
let s = fs.readFileSync(sp, 'utf8');
s = s.replace(
  "const names = ['01-cover', '02-film', '03-project', '04-team', '05-invest', '06-tech', '07-order'];",
  "const names = ['01-cover', '02-project', '03-team', '04-invest', '05-tech', '06-order'];"
);
s = s.replace("'08-me.png'", "'07-me.png'");
s = s.replace("'09-consent.png'", "'08-consent.png'");
s = s.replace("'10-idea-list.png'", "'09-idea-list.png'");
s = s.replace("'11-idea-compose.png'", "'10-idea-compose.png'");
s = s.replace("'12-idea-detail.png'", "'11-idea-detail.png'");
s = s.replace("'13-context.png'", "'12-context.png'");
s = s.replace("'14-privacy.png'", "'13-privacy.png'");
s = s.replace("'15-policy.png'", "'14-policy.png'");
fs.writeFileSync(sp, s, 'utf8');

// ---------- 2 说明书：删掉 4.9，更新图片路径与功能结构 ----------
const mp = 'tools/build-manual-v2.mjs';
let m = fs.readFileSync(mp, 'utf8');

// 功能结构表：去掉「经历记录」行
m = m.replace("      ['经历记录', '按年份整理既往经历，作为判断的参考'],\n", '');

// 替换整段 4.9
m = m.replace(
  /      \{\n        h: '4\.9 经历记录',[\s\S]*?\n      \},\n/,
  ''
);

// 图片文件名重编号
const renames = [
  ['03-project.png', '02-project.png'],
  ['04-team.png', '03-team.png'],
  ['05-invest.png', '04-invest.png'],
  ['06-tech.png', '05-tech.png'],
  ['07-order.png', '06-order.png'],
  ['08-me.png', '07-me.png'],
  ['09-consent.png', '08-consent.png'],
  ['10-idea-list.png', '09-idea-list.png'],
  ['11-idea-compose.png', '10-idea-compose.png'],
  ['12-idea-detail.png', '11-idea-detail.png'],
  ['13-context.png', '12-context.png'],
  ['14-privacy.png', '13-privacy.png'],
  ['15-policy.png', '14-policy.png'],
];
for (const [from, to] of renames) m = m.split(from).join(to);

// 封面截图出现在隐私章节，保持不变
fs.writeFileSync(mp, m, 'utf8');

console.log(JSON.stringify({
  shots: /'01-cover', '02-project'/.test(s),
  removedSection: !m.includes('4.9 经历记录'),
  removedRow: !m.includes("['经历记录'"),
  imgs: (m.match(/\.png/g) || []).length,
}, null, 1));
