// 把「带去做方案」接到主原型的立项页
import fs from 'node:fs';

// 1 主原型：引入交接脚本 + 来源条样式
const shell = 'design-demos/dir-1-v7.html';
let html = fs.readFileSync(shell, 'utf8');
if (!html.includes('idea-handoff.js')) {
  html = html.replace(
    '<script src="app/pwa.js"></script>',
    '<script src="app/idea-handoff.js"></script>\n<script src="app/pwa.js"></script>'
  );
}
fs.writeFileSync(shell, html, 'utf8');

// 2 样式加到玻璃主题里（作用域限定在立项页）
const css = 'design-demos/app/theme-glass-project.css';
let s = fs.readFileSync(css, 'utf8');
if (!s.includes('.idea-src')) {
  s += [
    '',
    '/* 灵感 → 立项 的来源条 */',
    '.scr[data-name="project"] .idea-src {',
    '  display: flex; align-items: center; gap: 8px;',
    '  margin: 12px 0 0; padding: 10px 12px;',
    '  background: rgba(255, 255, 255, .62);',
    '  border-radius: 14px; box-shadow: var(--g-shadow);',
    '  font-size: 11px; color: var(--g-sec);',
    '}',
    '.scr[data-name="project"] .idea-src b { color: var(--g-ink); font-weight: 600; }',
    '.scr[data-name="project"] .idea-src span {',
    '  height: 20px; padding: 0 8px; border-radius: 10px;',
    '  background: var(--g-dark); color: #fff;',
    '  display: inline-flex; align-items: center; font-size: 10px;',
    '}',
    '.scr[data-name="project"] .idea-src i { margin-left: auto; font-style: normal; color: var(--g-ter); cursor: pointer; }',
    '',
  ].join('\n');
  fs.writeFileSync(css, s, 'utf8');
}

// 3 灵感库：推进时写入交接并跳转
const scriptPath = 'design-demos/ui-idea/app-script.js';
let app = fs.readFileSync(scriptPath, 'utf8');
app = app.replace(
  /  document\.getElementById\('promoteBtn'\)\.onclick = function \(\) \{[\s\S]*?\n  \};/,
  [
    "  document.getElementById('promoteBtn').onclick = function () {",
    "    if (!current) return;",
    "    var item = current;",
    "    store.setStatus(item.id, 'worth').then(function () {",
    "      // 交接给立项页：文本 + 判定 + 背景卡",
    "      try {",
    "        localStorage.setItem('zuoguo.handoff.v1', JSON.stringify({",
    "          text: item.text,",
    "          verdict: (item.analysis && item.analysis.verdict) || 'maybe',",
    "          ctx: loadCtx(),",
    "          at: Date.now(),",
    "        }));",
    "      } catch (e) {}",
    "      window.location.href = '../dir-1-v7.html#project';",
    "    });",
    "  };",
  ].join('\n')
);
fs.writeFileSync(scriptPath, app, 'utf8');

// 4 同步进 ui-idea 的页面内联脚本
const page = 'design-demos/ui-idea/index.html';
let pageHtml = fs.readFileSync(page, 'utf8');
const start = pageHtml.indexOf('<script>\n(function () {');
const end = pageHtml.indexOf('</script>', start);
if (start >= 0 && end >= 0) {
  pageHtml = pageHtml.slice(0, start + '<script>\n'.length) + app + pageHtml.slice(end);
  fs.writeFileSync(page, pageHtml, 'utf8');
}

console.log(JSON.stringify({
  handoffLoaded: fs.readFileSync(shell, 'utf8').includes('idea-handoff.js'),
  cssAdded: fs.readFileSync(css, 'utf8').includes('.idea-src'),
  promoteNavigates: app.includes("window.location.href = '../dir-1-v7.html#project'"),
  pageSynced: fs.readFileSync(page, 'utf8').includes('zuoguo.handoff.v1'),
}, null, 1));
