// 把原型接上本机存储：替换内联脚本、加 store 引用、补 id
import fs from 'node:fs';

const htmlPath = 'design-demos/ui-idea/index.html';
const scriptPath = 'design-demos/ui-idea/app-script.js';

let html = fs.readFileSync(htmlPath, 'utf8');
const script = fs.readFileSync(scriptPath, 'utf8');

// 1 引入存储层（在原有内联脚本之前）
if (!html.includes('store-idea.js')) {
  html = html.replace('<script>\n(function () {', '<script src="../app/store-idea.js"></script>\n<script>\n(function () {');
}

// 2 用外部脚本替换内联实现
const start = html.indexOf('<script>\n(function () {');
const end = html.indexOf('</script>', start);
if (start < 0 || end < 0) throw new Error('找不到内联脚本区间');
html = html.slice(0, start) + '<script>\n' + script + '\n' + html.slice(end);

// 3 列表容器改为空（由存储渲染）
html = html.replace(/<div class="list" id="ideaList">[\s\S]*?\n      <\/div>\n    <\/div>\n  <\/div>/, '<div class="list" id="ideaList"></div>\n    </div>\n  </div>');

// 4 详情标题加 id
html = html.replace('<div class="idea-title">给老人做一个大字版记账，子女能远程看</div>', '<div class="idea-title" id="idea-title">给老人做一个大字版记账，子女能远程看</div>');

// 5 导出按钮加 id
html = html.replace('<button class="pbtn">导出全部数据（JSON）</button>', '<button class="pbtn" id="exportBtn">导出全部数据（JSON）</button>');

fs.writeFileSync(htmlPath, html, 'utf8');
console.log(JSON.stringify({
  hasStoreTag: html.includes('store-idea.js'),
  hasExternalScript: html.includes('RL_IDEA_STORE'),
  listEmpty: /<div class="list" id="ideaList"><\/div>/.test(html),
  hasTitleId: html.includes('id="idea-title"'),
  hasExportId: html.includes('id="exportBtn"'),
  scriptLines: script.split('\n').length,
}, null, 1));
