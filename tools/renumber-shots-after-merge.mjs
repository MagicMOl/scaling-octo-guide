// 合并灵感屏后，软著截图重编号并同步说明书引用
import fs from 'node:fs';

// ---------- 1 截图脚本：七台手机（含灵感屏），去掉重复的 idea-list ----------
const sp = 'tools/shot-manual-v2.mjs';
let s = fs.readFileSync(sp, 'utf8');

s = s.replace(
  "const names = ['01-cover', '02-project', '03-team', '04-invest', '05-tech', '06-order'];",
  "const names = ['01-cover', '02-idea', '03-project', '04-team', '05-invest', '06-tech', '07-order'];"
);

// 我的 → 08；同意 → 09；其余顺延
const map = [
  ['07-me.png', '08-me.png'],
  ['08-consent.png', '09-consent.png'],
  ['10-idea-compose.png', '10-idea-compose.png'], // 保持
  ['11-idea-detail.png', '11-idea-detail.png'],
  ['12-context.png', '12-context.png'],
  ['13-privacy.png', '13-privacy.png'],
  ['14-policy.png', '14-policy.png'],
];
// 先把我与同意的编号改掉（含 saved.push）
s = s.split("'07-me.png'").join("'08-me.png'");
s = s.split("'08-consent.png'").join("'09-consent.png'");

// 列表截图改为灵感屏（去掉单独抓 ui-idea 列表）
s = s.replace(/\n\/\/ 灵感库列表\nawait m\.screenshot\(\{ path: path\.join\(OUT, '09-idea-list\.png'\) \}\);\nsaved\.push\('09-idea-list\.png'\);\n/, '\n');
s = s.replace("'09-idea-list.png'", "'09-idea-list.png'");

fs.writeFileSync(sp, s, 'utf8');

// ---------- 2 说明书：图片引用重编号 ----------
const mp = 'tools/build-manual-v2.mjs';
let m = fs.readFileSync(mp, 'utf8');

const refs = [
  // 立项及后续上移一位
  ['02-project.png', '03-project.png'],
  ['03-team.png', '04-team.png'],
  ['04-invest.png', '05-invest.png'],
  ['05-tech.png', '06-tech.png'],
  ['06-order.png', '07-order.png'],
  ['07-me.png', '08-me.png'],
  ['08-consent.png', '09-consent.png'],
  // 灵感库主界面换成展板上的灵感屏
  ['09-idea-list.png', '02-idea.png'],
];
for (const [from, to] of refs) m = m.split(from).join(to);

fs.writeFileSync(mp, m, 'utf8');

console.log(JSON.stringify({
  names: fs.readFileSync(sp, 'utf8').includes("'02-idea'"),
  manualIdea: fs.readFileSync(mp, 'utf8').includes('02-idea.png'),
  manualOrder: fs.readFileSync(mp, 'utf8').includes('07-order.png'),
}, null, 1));
