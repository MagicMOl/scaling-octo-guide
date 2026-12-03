// 1 修复团队「下一步」跳过预算页；2 步骤名「投资」改为「预算」
import fs from 'node:fs';

const tplFile = 'design-demos/app/templates.js';
let s = fs.readFileSync(tplFile, 'utf8');
const before = s;

// 1 团队页按钮：tech → invest
s = s.split('<button class=\\"allin\\" data-go=\\"tech\\" style=\\"margin-top: 10px;\\">都要，下一步</button>')
     .join('<button class=\\"allin\\" data-go=\\"invest\\" style=\\"margin-top: 10px;\\">都要，下一步</button>');

// 2 步骤条：投资 → 预算（保留 step 键 invest，避免改动导航逻辑）
s = s.split('<span data-step=\\"invest\\">投资</span>').join('<span data-step=\\"invest\\">预算</span>');

fs.writeFileSync(tplFile, s, 'utf8');

// 3 展板标签同步
const cvFile = 'design-demos/app/cover.js';
let cv = fs.readFileSync(cvFile, 'utf8');
cv = cv.replace("label: '五　项目 ③ 启动资金预估'", "label: '五　项目 ③ 预算'");
fs.writeFileSync(cvFile, cv, 'utf8');

// 4 英文词条
const i18n = 'design-demos/app/i18n.js';
let e = fs.readFileSync(i18n, 'utf8');
if (!e.includes('"预算":')) {
  e = e.replace('};', '  "预算": "Budget",\n};');
  fs.writeFileSync(i18n, e, 'utf8');
}

console.log(JSON.stringify({
  teamNextFixed: s.includes('data-go=\\"invest\\" style=\\"margin-top: 10px;\\">都要，下一步'),
  stepRenamed: (s.match(/data-step=\\?"invest\\?">预算/g) || []).length,
  boardLabel: fs.readFileSync(cvFile, 'utf8').includes('③ 预算'),
  i18n: fs.readFileSync(i18n, 'utf8').includes('"预算":'),
  changed: s !== before,
}, null, 1));
