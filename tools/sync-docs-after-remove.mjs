// 文档与截图清单同步：删页后的页数与文件数量
import fs from 'node:fs';

// 1 截图脚本里 saved.push 的标签差一位，修正
const sp = 'tools/shot-manual-v2.mjs';
let s = fs.readFileSync(sp, 'utf8');
const fix = [
  ["saved.push('08-me.png')", "saved.push('07-me.png')"],
  ["saved.push('09-consent.png')", "saved.push('08-consent.png')"],
  ["saved.push('10-idea-list.png')", "saved.push('09-idea-list.png')"],
  ["saved.push('11-idea-compose.png')", "saved.push('10-idea-compose.png')"],
  ["saved.push('12-idea-detail.png')", "saved.push('11-idea-detail.png')"],
  ["saved.push('13-context.png')", "saved.push('12-context.png')"],
  ["saved.push('14-privacy.png')", "saved.push('13-privacy.png')"],
  ["saved.push('15-policy.png')", "saved.push('14-policy.png')"],
];
for (const [a, b] of fix) s = s.split(a).join(b);
fs.writeFileSync(sp, s, 'utf8');

// 2 软著清单：页数与截图数量
const cl = 'docs/软著申请材料清单_v2.md';
let c = fs.readFileSync(cl, 'utf8');
c = c.replace('| `软件说明书_做过_20261201.pdf` | 软件说明书 | 13 页 A4，含 15 张界面截图 |',
  '| `软件说明书_做过_20261201.pdf` | 软件说明书 | 12 页 A4，含 13 张界面截图 |');
c = c.replace('4. 功能与操作说明（9 小节，配界面截图）', '4. 功能与操作说明（8 小节，配界面截图）');
c = c.replace('   4.9 经历记录\n', '');
fs.writeFileSync(cl, c, 'utf8');

// 3 文案改版文档：记录本次删页
const doc = 'docs/文案改版-去隐喻.md';
let d = fs.readFileSync(doc, 'utf8');
if (!d.includes('2026-12-01 删除记录页')) {
  d += `

---

## 九、2026-12-01 删除「奇思妙想」记录页

灵感库已经承担了「记录想法」的职责，按年份整理经历的页面因此重复，整页移除。

| 项 | 处理 |
|---|---|
| 展板 | 七屏 → 六屏（封面 + 项目五步） |
| 底部导航 | 封面 / 底片 / 项目 / 我 → 封面 / 项目 / 我 |
| 封面点击 | 原进入记录页，改为进入立项页 |
| 封面文案 | chip「25 号底片」→「做过」；副标改为「记一条灵感，看它值不值得做 / 再拆成能开工的清单」；按钮「轻触开始」→「开始记录」 |
| 立项页 | 移除「第 25 格」编号 |
| 我的页 | 移除「我的底片」入口 |
| 手机模式 | 分页从 4 页减到 3 页 |

代码层面：`cover.js` 的 PHONES / TABS、`phone.js` 的屏幕克隆列表、`mobile.js` 的 ORDER 都已移除 film；记录页模板 `tpl-film` 仍留在 `templates.js` 中未使用（保留数据，不影响运行）。

软著材料同步：截图 14 张（去掉记录页与旧编号）、说明书 12 页（删除 4.9 经历记录）、源程序 50 页重新生成。
`;
  fs.writeFileSync(doc, d, 'utf8');
}

console.log(JSON.stringify({
  labels: !fs.readFileSync(sp, 'utf8').includes("saved.push('08-me.png')"),
  cl: fs.readFileSync(cl, 'utf8').includes('12 页 A4'),
  doc: fs.readFileSync(doc, 'utf8').includes('删除「奇思妙想」记录页'),
}, null, 1));
