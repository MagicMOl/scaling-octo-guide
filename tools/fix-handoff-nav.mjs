// 修正换屏：手机模式有构建延迟，需要重试；展板模式改为滚动定位
import fs from 'node:fs';

const file = 'design-demos/app/idea-handoff.js';
let s = fs.readFileSync(file, 'utf8');

const start = s.indexOf('    // 切到项目页');
const end = s.indexOf("    clear();");
if (start < 0 || end < 0) {
  console.error('定位失败');
  process.exit(1);
}

const block = [
  '    // 切到项目页：手机模式点底部导航（可能有构建延迟，重试几次），展板模式滚过去',
  '    function gotoProject(tries) {',
  '      var tab = document.querySelector("#mphone .tab[data-tab=\\"project\\"]") || document.querySelector(".tab[data-tab=\\"project\\"]");',
  '      if (tab) { tab.click(); return true; }',
  '      if (tries > 0) {',
  '        setTimeout(function () { gotoProject(tries - 1); }, 250);',
  '        return false;',
  '      }',
  '      var phone = scr.closest(".pwrap");',
  '      if (phone) phone.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });',
  '      return false;',
  '    }',
  '    gotoProject(6);',
  '',
].join('\n');

s = s.slice(0, start) + block + s.slice(end);
fs.writeFileSync(file, s, 'utf8');
console.log('ok');
