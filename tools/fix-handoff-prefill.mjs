// 修正交接预填：来自灵感时覆盖模板演示值
import fs from 'node:fs';

const p = 'design-memos-placeholder';
const file = 'design-demos/app/idea-handoff.js';
let s = fs.readFileSync(file, 'utf8');

const before = [
  '    // 预填「想做什么」；「给谁用」用背景卡方向兜底',
  "    var what = scr.querySelector('.rq[data-k=\"what\"]');",
  "    var who = scr.querySelector('.rq[data-k=\"who\"]');",
  '    if (what && !what.value) what.value = String(h.text).slice(0, 60);',
  '    if (who && !who.value && h.ctx && h.ctx.direction) who.value = String(h.ctx.direction).slice(0, 40);',
].join('\n');

const after = [
  '    // 预填「想做什么」；「给谁用」用背景卡方向兜底',
  "    var what = scr.querySelector('.rq[data-k=\"what\"]');",
  "    var who = scr.querySelector('.rq[data-k=\"who\"]');",
  '    // 来自灵感时直接覆盖模板里的演示值——用户是明确把这条带过来的',
  '    if (what) what.value = String(h.text).slice(0, 60);',
  '    if (who && h.ctx && h.ctx.direction) who.value = String(h.ctx.direction).slice(0, 40);',
].join('\n');

if (!s.includes(before)) {
  console.error('未找到目标片段');
  process.exit(1);
}
s = s.replace(before, after);
fs.writeFileSync(file, s, 'utf8');
console.log('ok');
