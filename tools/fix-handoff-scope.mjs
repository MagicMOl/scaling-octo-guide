// 换屏目标修正：手机模式在 #mstage 里
import fs from 'node:fs';

const file = 'design-demos/app/idea-handoff.js';
let s = fs.readFileSync(file, 'utf8');

const before = [
  '    function gotoProject(tries) {',
  '      var tab = document.querySelector(\'#mphone .tab[data-tab="project"]\')',
  '        || document.querySelector(\'.tab[data-tab="project"]\');',
].join('\n');

const after = [
  '    function gotoProject(tries) {',
  '      // 手机模式下底部导航在 #mstage 里；展板上每台手机也有一套，不能乱点',
  '      var tab = document.querySelector(\'#mstage .tab[data-tab="project"]\');',
].join('\n');

if (!s.includes(before)) {
  console.error('未找到目标片段');
  process.exit(1);
}
s = s.replace(before, after);
fs.writeFileSync(file, s, 'utf8');
console.log('ok');
