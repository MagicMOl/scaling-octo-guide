// 预算页「下一步：选型」按钮样式（与其它页 allin 一致）
import fs from 'node:fs';

const p = 'design-demos/app/theme-glass-rest.css';
let c = fs.readFileSync(p, 'utf8');

if (!c.includes('.scr[data-name="invest"] .allin')) {
  c += [
    '',
    '/* 预算页「下一步：选型」按钮（与其它页的 allin 一致） */',
    '.scr[data-name="invest"] .allin {',
    '  width: 100%; height: 46px; border: 0; border-radius: 23px;',
    '  background: var(--g-dark); color: #fff; font: 600 13px/1 inherit;',
    '  margin-top: 14px; cursor: pointer;',
    '}',
    '.scr[data-name="invest"] .allin:hover { opacity: .9; }',
    '',
  ].join('\n');
  fs.writeFileSync(p, c, 'utf8');
}

console.log(JSON.stringify({ styled: fs.readFileSync(p, 'utf8').includes('.scr[data-name="invest"] .allin') }, null, 1));
