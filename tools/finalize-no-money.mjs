// 收尾：清理未用截图、记录去金额改动、更新软著清单
import fs from 'node:fs';

// 1 删除未使用的截图
const stray = 'softcopyright-output/shots-v2/09-idea-list.png';
if (fs.existsSync(stray)) fs.rmSync(stray);

// 2 文案/合规记录
const doc = 'docs/文案改版-去隐喻.md';
let d = fs.readFileSync(doc, 'utf8');
if (!d.includes('全站去金额')) {
  d += `

---

## 十二、2026-12-01 全站去金额

「涉及资金投入的统统优化掉」按最彻底的理解执行：不保留任何金额、股权、融资表述。

| 位置 | 原 | 现 |
|---|---|---|
| 启动资金预估页 | 整页（估值/融资/投资人/条款） | **整页删除** |
| 项目步骤条 | 立项·团队·投资·选型·下单（5 步） | 立项·团队·选型·下单（**4 步**） |
| 展板 | 七屏 | **六屏** |
| 立项评审 | 预算 ¥30,000 | 去掉预算 |
| 团队 | 4.2 万 月度人力 | 4.2 人月投入 |
| 开工清单 | 每件单价 + 合计 ¥27,197 | 去掉单价，改为「共 3 件硬件」 |
| 确认清单 | 单价 + 合计 + 分期 | 去掉单价与分期，改为「共 3 件 / 分 3 家店发货」 |
| 我的 | 90% 持有股份 / ¥5 万 已确认 / 投资记录 | 4 条灵感 / 2 已判断 / 无投资入口 |
| 代码 | phone.js 投资浮层、合计累加、单价回填 | 全部删除 |

页面里现在**零金额、零股权、零融资词**。商品选择仍保留商家、到货时间、保修差异——比的是「买哪家」，不是「花多少钱」。

测试同步：新增「资金页已移除」「我的页无金额与股权」「项目步骤为四项」，UI 回归 16 项全过。
`;
  fs.writeFileSync(doc, d, 'utf8');
}

// 3 软著清单页数（说明书按 11 页）
const cl = 'docs/软著申请材料清单_v2.md';
let c = fs.readFileSync(cl, 'utf8');
c = c.replace('12 页 A4，含 13 张界面截图', '11 页 A4，含 12 张界面截图');
fs.writeFileSync(cl, c, 'utf8');

console.log(JSON.stringify({
  doc: fs.readFileSync(doc, 'utf8').includes('全站去金额'),
  cl: fs.readFileSync(cl, 'utf8').includes('11 页 A4'),
}, null, 1));
