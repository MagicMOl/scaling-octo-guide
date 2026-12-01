// run-ui 适配合并后的四项导航与七屏展板
import fs from 'node:fs';

const f = 'qa/run-ui.mjs';
let s = fs.readFileSync(f, 'utf8');

s = s.replace("const tabs = ['project', 'me', 'cover'];", "const tabs = ['idea', 'project', 'me', 'cover'];");
s = s.replace("rec('TC-03', '三个导航都能切', tabOk, trace.join(' '));", "rec('TC-03', '四个导航都能切', tabOk, trace.join(' '));");

s = s.replace(
  "  const tabCount = await p0().locator('.tab').count();\n  rec('TC-07', '底部导航为三项', tabCount === 3, tabCount + ' 项');",
  "  const tabCount = await p0().locator('.tab').count();\n  rec('TC-07', '底部导航为四项', tabCount === 4, tabCount + ' 项');\n  const ideaScreen = await p0().locator('.scr[data-name=\"idea\"] .idea-list').count();\n  rec('TC-08', '灵感屏已并入主原型', ideaScreen === 1, '灵感屏 ' + ideaScreen);"
);

s = s.replace("rec('TC-43', '单机模式有分页圆点', dots >= 3, `圆点 ${dots}`);", "rec('TC-43', '单机模式有分页圆点', dots >= 4, `圆点 ${dots}`);");
s = s.replace("rec('TC-47', '拉宽后回到展板', phonesBack === 6, `展板 ${phonesBack}`);", "rec('TC-47', '拉宽后回到展板', phonesBack === 7, `展板 ${phonesBack}`);");

fs.writeFileSync(f, s, 'utf8');
console.log(JSON.stringify({
  tabs4: s.includes("'idea', 'project', 'me', 'cover'"),
  tc08: s.includes('TC-08'),
  phones7: s.includes('phonesBack === 7'),
}, null, 1));
