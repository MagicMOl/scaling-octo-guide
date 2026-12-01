// 更新 UI 回归：记录页已移除，索引与断言同步
import fs from 'node:fs';

const f = 'qa/run-ui.mjs';
let s = fs.readFileSync(f, 'utf8');

// 1 封面去向：project
s = s.replace("rec('TC-02', '点封面进底片页', afterCover === 'film', afterCover);",
  "rec('TC-02', '点封面进立项页', afterCover === 'project', afterCover);");

// 2 导航只剩三个
s = s.replace("const tabs = ['film', 'project', 'me', 'cover'];", "const tabs = ['project', 'me', 'cover'];");
s = s.replace("rec('TC-03', '四个导航都能切', tabOk, trace.join(' '));", "rec('TC-03', '三个导航都能切', tabOk, trace.join(' '));");

// 3 年份块两条 → 改成「记录页已移除」
s = s.replace(
  /  \/\/ ---------- M2 ----------\n[\s\S]*?rec\('TC-07'[^\n]*\n/,
  [
    '  // ---------- M2：记录页已并入灵感库 ----------',
    "  const filmLeft = await p0().locator('.scr[data-name=\"film\"]').count();",
    "  rec('TC-06', '记录页已移除', filmLeft === 0, '残留 ' + filmLeft);",
    "  const tabCount = await p0().locator('.tab').count();",
    "  rec('TC-07', '底部导航为三项', tabCount === 3, tabCount + ' 项');",
    '',
  ].join('\n')
);

// 4 索引：投资 4→3，下单 6→5
s = s.replace("const invText = await P(4).innerText()", "const invText = await P(3).innerText()");
s = s.split('P(6)').join('P(5)');

// 5 分页圆点与展板数量
s = s.replace("rec('TC-43', '单机模式有分页圆点', dots >= 4, `圆点 ${dots}`);",
  "rec('TC-43', '单机模式有分页圆点', dots >= 3, `圆点 ${dots}`);");
s = s.replace("rec('TC-47', '拉宽后回到展板', phonesBack >= 7, `展板 ${phonesBack}`);",
  "rec('TC-47', '拉宽后回到展板', phonesBack === 6, `展板 ${phonesBack}`);");

fs.writeFileSync(f, s, 'utf8');
console.log('patched');
