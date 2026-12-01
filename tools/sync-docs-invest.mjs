// 文档同步：投资页改为成本+行情
import fs from 'node:fs';

// 1 说明书 4.7
const mp = 'tools/build-manual-v2.mjs';
let m = fs.readFileSync(mp, 'utf8');
m = m.replace(
  '投资页标题为「启动资金预估」，仅展示估值、融资进度与投资人信息，不提供认购、募集或资金划转；',
  '投资页标题为「启动资金预估」，页面给出用户自己的投入预估（一次性支出、每月固定、前 6 个月合计、可支撑月数）与市场行情（同类定价、目标人群规模、订阅转化区间），并在底部说明本页不涉及任何资金往来、不构成投资建议；'
);
fs.writeFileSync(mp, m, 'utf8');

// 2 合规说明（如果有投资相关段落）
const docs = [
  ['docs/项目状态报告_2026-11-29.md'],
  ['docs/隐私与安全设计-灵感库.md'],
];
let touched = [];
for (const [f] of docs) {
  if (!fs.existsSync(f)) continue;
  let s = fs.readFileSync(f, 'utf8');
  const before = s;
  s = s.split('投资页纯展示，无认购/募集/资金流').join('投资页改为成本与行情预估，不涉及资金往来');
  s = s.split('投资页纯展示').join('投资页为成本与行情参考');
  if (s !== before) { fs.writeFileSync(f, s, 'utf8'); touched.push(f); }
}

// 3 追加一条到文案/合规记录
const doc = 'docs/文案改版-去隐喻.md';
let d = fs.readFileSync(doc, 'utf8');
if (!d.includes('投资页改为成本与行情')) {
  d += `

---

## 十一、2026-12-01 投资页改为「成本 + 行情」

原来的投资页是融资视角（估值、本轮融资、出让股份、锁定期、投资人、条款），敏感度高。改为用户自己的成本与市场行情：

| 原 | 现 |
|---|---|
| 投前估值 450 万 | 一次性投入 ¥2.8 万 |
| 本轮融资 50 万 | 每月固定 ¥1.4 万 |
| 出让股份 10% | 前 6 个月合计 ¥11.2 万 |
| 锁定期 6 个月 | 可撑到上线 6 个月 |
| 融资进度 64% | 一次性支出占比 25% |
| 投资人列表 | 市场行情：同类定价、目标人群规模、订阅转化 |
| 起投/回购/分红/信息权 | 投入明细：设备、软件、外包、留量 |

底部声明改为「本页只做成本与行情参考，不涉及任何资金往来，也不构成投资建议」，页面上不再出现认购、募集、估值、出让、回购等词。

合规测试同步收紧：禁词表扩到 投前估值/出让股份/回购/分红/锁定期/投资人/本轮融资，并新增「必须包含市场行情与投入明细」一条。
`;
  fs.writeFileSync(doc, d, 'utf8');
}

console.log(JSON.stringify({ manual: fs.readFileSync(mp, 'utf8').includes('市场行情'), docs: touched }, null, 1));
