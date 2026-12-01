// 全站四处文案替换：记录页标题、投资标题、选型标题、下单标题（含英文词条与动态写入）
import fs from 'node:fs';

const MAP = [
  ['十一年，螺旋上升', '奇思妙想'],
  ['天使轮 50 万，<br>还差 18 万。', '启动资金预估'],
  ['四件软件，三件硬件。', '开工清单'],
  ['三件硬件，六家商家。', '确认清单'],
];

const I18N_MAP = [
  ['"十一年，螺旋上升": "Eleven years, spiralling up"', '"奇思妙想": "Bright ideas"'],
  ['"四件软件，三件硬件。": "Four tools, three devices."', '"开工清单": "Build list"'],
  ['"三件硬件，六家商家。": "Three devices, six sellers."', '"确认清单": "Confirm list"'],
  ['"天使轮 50 万，": "Seed round ¥500K,"', '"启动资金预估": "Startup budget"'],
  ['"二　底片 · 螺旋上升（tab 2）": "2 Film · spiralling up (tab 2)"', '"二　记录 · 奇思妙想（tab 2）": "2 Log · Bright ideas (tab 2)"'],
];

function patch(file, pairs) {
  if (!fs.existsSync(file)) { console.log('缺文件', file); return 0; }
  let s = fs.readFileSync(file, 'utf8');
  let n = 0;
  for (const [from, to] of pairs) {
    if (s.includes(from)) {
      s = s.split(from).join(to);
      n += 1;
    }
  }
  fs.writeFileSync(file, s, 'utf8');
  return n;
}

const out = {
  templates: patch('design-demos/app/templates.js', MAP),
  i18n: patch('design-demos/app/i18n.js', I18N_MAP.concat(MAP)),
  phone: patch('design-demos/app/phone.js', MAP),
};

// 自检：当前产品代码里是否还有旧文案
const files = ['design-demos/app/templates.js', 'design-demos/app/i18n.js', 'design-demos/app/phone.js'];
const left = [];
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const [from] of MAP) {
    if (s.includes(from)) left.push(f + ' 仍含: ' + from);
  }
}
console.log(JSON.stringify({ replaced: out, remaining: left }, null, 1));
