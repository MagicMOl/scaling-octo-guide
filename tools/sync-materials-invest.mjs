// 软著素材同步：七屏（含投资页），说明书恢复 4.7 投资说明
import fs from 'node:fs';

// 1 截图脚本：七台手机
const sp = 'tools/shot-manual-v2.mjs';
let s = fs.readFileSync(sp, 'utf8');
s = s.replace(
  "const names = ['01-cover', '02-idea', '03-project', '04-team', '05-tech', '06-order'];",
  "const names = ['01-cover', '02-idea', '03-project', '04-team', '05-invest', '06-tech', '07-order'];"
);
// 我的 → 08，同意 → 09（与之前一致）
s = s.split("'07-me.png'").join("'08-me.png'");
s = s.split("'08-consent.png'").join("'09-consent.png'");
fs.writeFileSync(sp, s, 'utf8');

// 2 说明书：恢复投资页说明与截图，并重编号
const mp = 'tools/build-manual-v2.mjs';
let m = fs.readFileSync(mp, 'utf8');

// 4.7 文案里补回投资页描述
m = m.replace(
  '选型页标题为「开工清单」，列出所需的软件与硬件并给出合计；',
  '投资页标题为「启动资金预估」，给出用户自己的投入预估（一次性、每月固定、前 6 个月合计、可支撑月数）与市场行情（同类定价、目标人群规模、订阅转化），并声明本页不涉及任何资金往来、不构成投资建议；选型页标题为「开工清单」，列出所需的软件与硬件；'
);

// 图片引用：把 05-tech 起整体后移，新增 05-invest
m = m.split("['05-tech.png', '开工清单：软件与硬件']").join("['05-invest.png', '启动资金预估：投入与行情'],\n        img3: ['06-tech.png', '开工清单：软件与硬件']");
m = m.split("['06-order.png', '确认清单：比价、汇总与物流']").join("['07-order.png', '确认清单：比价、汇总与物流']");
m = m.split("['07-me.png', '我的页']").join("['08-me.png', '我的页']");
m = m.split("['08-consent.png', '首次启动的数据说明与同意界面']").join("['09-consent.png', '首次启动的数据说明与同意界面']");
fs.writeFileSync(mp, m, 'utf8');

console.log(JSON.stringify({
  shots7: fs.readFileSync(sp, 'utf8').includes("'05-invest'"),
  manualInvest: fs.readFileSync(mp, 'utf8').includes('05-invest.png'),
}, null, 1));
