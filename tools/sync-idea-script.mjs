// 把新的 app-script 同步进 index.html，并加一个 toast 容器
import fs from 'node:fs';

const htmlPath = 'design-demos/ui-idea/index.html';
const scriptPath = 'design-demos/ui-idea/app-script.js';
let html = fs.readFileSync(htmlPath, 'utf8');
const script = fs.readFileSync(scriptPath, 'utf8');

// 内联脚本整体替换
const start = html.indexOf('<script>\n(function () {');
const end = html.indexOf('</script>', start);
if (start < 0 || end < 0) throw new Error('找不到内联脚本');
html = html.slice(0, start) + '<script>\n' + script + '\n' + html.slice(end);

// toast 容器与样式
if (!html.includes('id="toast"')) {
  html = html.replace('<div class="dots" id="dots"></div>', '<div class="toast" id="toast"></div>\n  <div class="dots" id="dots"></div>');
  html = html.replace('  /* ---------- 底部导航 ---------- */', [
    '  /* 轻提示 */',
    '  .toast {',
    '    position: absolute; left: 24px; right: 24px; bottom: 104px; z-index: 30;',
    '    padding: 12px 16px; border-radius: 14px; font-size: 12px; line-height: 1.5;',
    '    background: rgba(46, 49, 52, .92); color: #fff;',
    '    opacity: 0; transform: translateY(6px); pointer-events: none;',
    '    transition: opacity .22s, transform .22s;',
    '  }',
    '  .toast.on { opacity: 1; transform: translateY(0); }',
    '',
    '  /* ---------- 底部导航 ---------- */',
  ].join('\n'));
}

fs.writeFileSync(htmlPath, html, 'utf8');
console.log(JSON.stringify({
  hasApiCall: html.includes('api.analyze'),
  hasToast: html.includes('id="toast"'),
  hasRenderDetail: html.includes('function renderDetail'),
  scriptLines: script.split('\n').length,
}, null, 1));
