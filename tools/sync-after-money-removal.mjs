// 收尾：展板数量改 6；软著截图与说明书去掉投资页
import fs from 'node:fs';

// 1 UI 测试：展板 6 台
const uf = 'qa/run-ui.mjs';
let u = fs.readFileSync(uf, 'utf8');
u = u.replace("rec('TC-47', '拉宽后回到展板', phonesBack === 7, `展板 ${phonesBack}`);",
  "rec('TC-47', '拉宽后回到展板', phonesBack === 6, `展板 ${phonesBack}`);");
fs.writeFileSync(uf, u, 'utf8');

// 2 截图脚本：六台手机（去掉 invest）
const sp = 'tools/shot-manual-v2.mjs';
let s = fs.readFileSync(sp, 'utf8');
s = s.replace(
  "const names = ['01-cover', '02-idea', '03-project', '04-team', '05-invest', '06-tech', '07-order'];",
  "const names = ['01-cover', '02-idea', '03-project', '04-team', '05-tech', '06-order'];"
);
// 我的 → 07，同意 → 08，其余顺延
s = s.split("'08-me.png'").join("'07-me.png'");
s = s.split("'09-consent.png'").join("'08-consent.png'");
s = s.split("'10-idea-compose.png'").join("'10-idea-compose.png'");
fs.writeFileSync(sp, s, 'utf8');

// 3 说明书：去掉投资页说明与截图，重编号
const mp = 'tools/build-manual-v2.mjs';
let m = fs.readFileSync(mp, 'utf8');
m = m.replace(
  '；投资页标题为「启动资金预估」，页面给出用户自己的投入预估（一次性支出、每月固定、前 6 个月合计、可支撑月数）与市场行情（同类定价、目标人群规模、订阅转化区间），并在底部说明本页不涉及任何资金往来、不构成投资建议',
  ''
);
m = m.split('        img2: [\'05-invest.png\', \'投资页：融资进度与条款\'],\n').join('');
m = m.split('05-invest.png').join('05-tech.png');
m = m.split("['06-tech.png', '选型页：软件与硬件清单']").join("['05-tech.png', '开工清单：软件与硬件']");
m = m.split("['07-order.png', '下单页：比价、汇总与物流']").join("['06-order.png', '确认清单：比价、汇总与物流']");
m = m.split("['08-me.png', '我的页']").join("['07-me.png', '我的页']");
m = m.split("['09-consent.png', '首次启动的数据说明与同意界面']").join("['08-consent.png', '首次启动的数据说明与同意界面']");
// 功能结构表去掉资金相关行
m = m.split("      ['项目推进', '团队配置、资金测算、软件与硬件选型、下单与物流追踪'],\n").join("      ['项目推进', '团队配置、软件与硬件选型、下单与物流追踪'],\n");
fs.writeFileSync(mp, m, 'utf8');

console.log(JSON.stringify({
  phones6: fs.readFileSync(uf, 'utf8').includes('phonesBack === 6'),
  shots: fs.readFileSync(sp, 'utf8').includes("'05-tech'"),
  manualNoInvest: !fs.readFileSync(mp, 'utf8').includes('05-invest'),
}, null, 1));
