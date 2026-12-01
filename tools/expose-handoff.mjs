// 暴露 applyNow，供同页「带去做方案」直接触发预填
import fs from 'node:fs';

const p = 'design-demos/app/idea-handoff.js';
let s = fs.readFileSync(p, 'utf8');
if (!s.includes('RL_IDEA_HANDOFF')) {
  s = s.replace(
    '  if (document.readyState === \'loading\') {',
    '  // 供同页跳转时手动触发\n  window.RL_IDEA_HANDOFF = { applyNow: apply };\n\n  if (document.readyState === \'loading\') {'
  );
  fs.writeFileSync(p, s, 'utf8');
}
console.log(s.includes('RL_IDEA_HANDOFF') ? '已暴露 applyNow' : '未写入');

// 外壳确认已引入
const shell = fs.readFileSync('design-demos/dir-1-v7.html', 'utf8');
console.log('shell 引入 handoff:', shell.includes('idea-handoff.js'));
