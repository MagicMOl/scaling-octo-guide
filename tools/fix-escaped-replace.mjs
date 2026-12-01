// 修正：模板内是转义引号，用转义形式替换步骤条与我的页资金文案
import fs from 'node:fs';

const f = 'design-demos/app/templates.js';
let s = fs.readFileSync(f, 'utf8');
const before = s;

// 1 步骤条去掉投资
s = s.split('<span data-step=\\"invest\\">投资</span>').join('');
s = s.split('<span data-step="invest">投资</span>').join('');

// 2 我的页：金额与投资入口
s = s.split('<b class=\\"money\\">¥5 万</b><span>已确认</span>').join('<b>2</b><span>已判断</span>');
s = s.split('<b class="money">¥5 万</b><span>已确认</span>').join('<b>2</b><span>已判断</span>');
s = s.split('<div data-go=\\"invest\\"><span>投资记录</span><em>¥5 万 · 待签约</em></div>').join('');
s = s.split('<div data-go="invest"><span>投资记录</span><em>¥5 万 · 待签约</em></div>').join('');

// 3 我的页底部说明里的「底片」
s = s.split('底片与项目只存在本机').join('灵感与项目只存在本机');

fs.writeFileSync(f, s, 'utf8');

console.log(JSON.stringify({
  changed: s !== before,
  investStep: (s.match(/data-step=\\?"invest\\?"/g) || []).length,
  y5: s.includes('¥5 万'),
  investRow: s.includes('投资记录'),
}, null, 1));
