// 检查步骤条是否恢复到五步
import fs from 'node:fs';

const s = fs.readFileSync('design-demos/app/templates.js', 'utf8');
const investSpans = (s.match(/data-step=\\?"invest\\?"/g) || []).length;
const cheng = (s.match(/投资<\/span>/g) || []).length;
console.log(JSON.stringify({
  investSpans,
  chengSpans: cheng,
  hasInvestTemplate: s.includes('"tpl-invest"'),
  firstStepBars: (s.match(/data-step=\\?"project\\?">立项<\/span>[^"\\]{0,120}/g) || []).slice(0, 3),
}, null, 1));
