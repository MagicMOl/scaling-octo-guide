// 文档层产品名统一：做过 → 奇思妙想（仅产品名处）
import fs from 'node:fs';

const edits = [
  ['docs/需求基线_v1.md', [
    ['**用途**：把已经确认过的方向', '**用途**：把已经确认过的方向'],
    ['| 11-30 | 产品名 25号底片 → **做过** |', '| 11-30 | 产品名 25号底片 → 做过 |'],
    ['| 12-01 | 产品名 → **奇思妙想** |', ''],
  ]],
  ['docs/软著申请材料清单_v2.md', [
    ['做过个人经历与项目孵化系统', '奇思妙想个人经历与项目孵化系统'],
    ['| 软件简称 | 做过 |', '| 软件简称 | 奇思妙想 |'],
    ['`源程序_做过_20261201.pdf`', '`源程序_奇思妙想_20261201.pdf`'],
    ['`软件说明书_做过_20261201.pdf`', '`软件说明书_奇思妙想_20261201.pdf`'],
    ['源程序_做过_20261201.pdf', '源程序_奇思妙想_20261201.pdf'],
    ['软件说明书_做过_20261201.pdf', '软件说明书_奇思妙想_20261201.pdf'],
    ['# 软著申请材料（V2 · 做过）', '# 软著申请材料（V2 · 奇思妙想）'],
  ]],
  ['docs/隐私政策.md', [
    ['# 奇思妙想 · 隐私政策', '# 奇思妙想 · 隐私政策'],
    ['「做过」是一款面向个人创作者的灵感管理', '「奇思妙想」是一款面向个人创作者的灵感管理'],
  ]],
  ['docs/演示脚本.md', [
    ['> 我做了一个东西，叫「做过」。', '> 我做了一个东西，叫「奇思妙想」。'],
  ]],
];

let changed = 0;
for (const [file, pairs] of edits) {
  if (!fs.existsSync(file)) continue;
  let s = fs.readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (from && s.includes(from)) { s = s.split(from).join(to); changed += 1; }
  }
  fs.writeFileSync(file, s, 'utf8');
}

// 需求基线补一行变更记录
const base = 'docs/需求基线_v1.md';
let b = fs.readFileSync(base, 'utf8');
if (!b.includes('奇思妙想') || !b.includes('产品名再次更名')) {
  b = b.replace(
    '| 12-01 | 隐私政策 + 首次同意页 | 上架硬门槛 |',
    '| 12-01 | 隐私政策 + 首次同意页 | 上架硬门槛 |\n| 12-01 | 产品名再次更名：做过 → **奇思妙想** | 与「灵感」语义一致，好记 |'
  );
  fs.writeFileSync(base, b, 'utf8');
}

console.log(JSON.stringify({ changed, baseHasName: fs.readFileSync(base, 'utf8').includes('奇思妙想') }, null, 1));
