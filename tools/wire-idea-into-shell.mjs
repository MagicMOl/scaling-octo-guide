// 续：把 tpl-idea 插进模板对象，并把灵感屏接进手机、导航与展板
import fs from 'node:fs';

// ---------- 1 模板对象插入（按位置找，避免换行差异） ----------
const tplFile = 'design-demos/app/templates.js';
let tpl = fs.readFileSync(tplFile, 'utf8');
if (!tpl.includes('"tpl-idea"')) {
  const html = [
    '<div class="scr" data-name="idea"><div class="idea-page">',
    '<div class="idea-hd"><div><div class="kicker">灵感</div><div class="idea-title-h">灵感库</div></div>',
    '<div class="idea-ctx" data-ctx-pill>背景 未填</div></div>',
    '<div class="idea-sub" data-count>0 条待判断 · 想法只存在这台手机</div>',
    '<div class="idea-capture" data-compose>＋ 记一条灵感，想到什么就写什么</div>',
    '<div class="idea-chips"><div class="idea-chip on">待判断</div><div class="idea-chip">值得做</div><div class="idea-chip">放一放</div></div>',
    '<div class="idea-list" data-list></div></div>',
    '<div class="idea-sheet" data-sheet="compose"><div class="idea-sheet-in">',
    '<div class="idea-sheet-h">想到什么？</div>',
    '<textarea data-input placeholder="一句话就行，比如：给外卖骑手做一个雨天路线提醒"></textarea>',
    '<div class="idea-row"><button class="idea-btn ghost" data-save>先存着</button><button class="idea-btn solid" data-judge>现在就判断</button></div>',
    '</div></div>',
    '<div class="idea-sheet" data-sheet="detail"><div class="idea-sheet-in tall">',
    '<div class="idea-verdict" data-verdict><div class="k">判断结果</div><div class="v" data-verdict-text>待判断</div><div class="h" data-head></div></div>',
    '<div class="idea-body" data-body></div>',
    '<div class="idea-row"><button class="idea-btn ghost" data-park>放一放</button><button class="idea-btn solid" data-promote>带去做方案</button></div>',
    '<div class="idea-fine"><b>AI 生成</b> 仅供参考，不构成投资或商业建议</div>',
    '</div></div>',
    '<div class="idea-sheet" data-sheet="ctx"><div class="idea-sheet-in">',
    '<div class="idea-sheet-h">背景</div>',
    '<div class="idea-fine" style="margin:0 0 10px">填了判断会贴合你；不填也能用，只是建议更通用</div>',
    '<input data-ctx="doing" placeholder="你在做什么，例：在一家 20 人的公司做产品">',
    '<input data-ctx="assets" placeholder="手里有什么，例：会写代码，认识两个设计师">',
    '<input data-ctx="hoursWeek" type="number" placeholder="每周能投入几小时，例：10">',
    '<input data-ctx="direction" placeholder="想去的方向，例：想做面向个人的小工具">',
    '<div class="idea-row"><button class="idea-btn ghost" data-ctx-skip>先跳过</button><button class="idea-btn solid" data-ctx-save>保存</button></div>',
    '</div></div>',
    '<div class="idea-sheet" data-sheet="privacy"><div class="idea-sheet-in">',
    '<div class="idea-sheet-h">隐私</div>',
    '<div class="idea-kv"><div><span>灵感</span><b data-pv-total>0 条</b></div><div><span>已判断</span><b data-pv-done>0 条</b></div><div><span>云端</span><b>未登录 · 未开启同步</b></div></div>',
    '<div class="idea-fine" style="margin-top:10px">灵感只存在这台手机；判断时正文发给模型，服务端不保存。</div>',
    '<div class="idea-row"><button class="idea-btn ghost" data-export>导出 JSON</button><button class="idea-btn ghost danger" data-clear>删除全部</button></div>',
    '</div></div>',
    '</div>',
  ].join('');

  const marker = '(function injectTemplates';
  const at = tpl.indexOf(marker);
  if (at < 0) throw new Error('找不到 injectTemplates');
  // 往前找最近的 "};"
  const closeAt = tpl.lastIndexOf('};', at);
  tpl = tpl.slice(0, closeAt) + ',\n  "tpl-idea": ' + JSON.stringify(html) + '\n' + tpl.slice(closeAt);
  fs.writeFileSync(tplFile, tpl, 'utf8');
}

// ---------- 2 手机克隆列表 + GROUP ----------
const phFile = 'design-demos/app/phone.js';
let ph = fs.readFileSync(phFile, 'utf8');
ph = ph.replace(
  "['cover', 'project', 'team', 'invest', 'tech', 'order', 'me']",
  "['cover', 'idea', 'project', 'team', 'invest', 'tech', 'order', 'me']"
);
ph = ph.replace("const GROUP = { cover: 'cover', me: 'me',", "const GROUP = { cover: 'cover', idea: 'idea', me: 'me',");
// 挂载灵感库
if (!ph.includes('RL_IDEA_UI')) {
  ph = ph.replace(
    "    const tabbar = phone.querySelector('.tabbar');",
    "    if (window.RL_IDEA_UI) window.RL_IDEA_UI.mount(phone);\n\n    const tabbar = phone.querySelector('.tabbar');"
  );
}
fs.writeFileSync(phFile, ph, 'utf8');

// ---------- 3 展板与导航 ----------
const cvFile = 'design-demos/app/cover.js';
let cv = fs.readFileSync(cvFile, 'utf8');
cv = cv.replace(
  /const PHONES = \[[\s\S]*?\];/,
  `const PHONES = [
    { initial: 'cover',   x: 40,   y: 400, label: '一　封面（tab 1）' },
    { initial: 'idea',    x: 285,  y: 400, label: '二　灵感（tab 2）' },
    { initial: 'project', x: 530,  y: 400, label: '三　项目 ① 立项' },
    { initial: 'team',    x: 775,  y: 386, label: '四　项目 ② 团队' },
    { initial: 'invest',  x: 1020, y: 400, label: '五　项目 ③ 启动资金预估' },
    { initial: 'tech',    x: 1265, y: 386, label: '六　项目 ④ 开工清单' },
    { initial: 'order',   x: 1510, y: 400, label: '七　项目 ⑤ 确认清单' },
  ];`
);
cv = cv.replace(
  /const TABS = \[[\s\S]*?\];/,
  `const TABS = [
    { key: 'cover', label: '封面' },
    { key: 'idea', label: '灵感' },
    { key: 'project', label: '项目' },
    { key: 'me', label: '我' },
  ];`
);
fs.writeFileSync(cvFile, cv, 'utf8');

// ---------- 4 手机模式顺序 ----------
const mFile = 'design-demos/app/mobile.js';
let mo = fs.readFileSync(mFile, 'utf8');
mo = mo.replace("const ORDER = ['cover', 'project', 'me'];", "const ORDER = ['cover', 'idea', 'project', 'me'];");
fs.writeFileSync(mFile, mo, 'utf8');

// ---------- 5 外壳引脚本与样式 ----------
const shell = 'design-demos/dir-1-v7.html';
let sh = fs.readFileSync(shell, 'utf8');
if (!sh.includes('theme-glass-idea.css')) {
  sh = sh.replace('<link rel="stylesheet" href="app/theme-glass-rest.css">',
    '<link rel="stylesheet" href="app/theme-glass-rest.css">\n<link rel="stylesheet" href="app/theme-glass-idea.css">');
}
if (!sh.includes('store-idea.js')) {
  sh = sh.replace('<script src="app/phone.js"></script>',
    '<script src="app/store-idea.js"></script>\n<script src="app/idea-api.js"></script>\n<script src="app/idea-ui.js"></script>\n<script src="app/phone.js"></script>');
}
fs.writeFileSync(shell, sh, 'utf8');

console.log(JSON.stringify({
  template: fs.readFileSync(tplFile, 'utf8').includes('"tpl-idea"'),
  clone: fs.readFileSync(phFile, 'utf8').includes("'cover', 'idea'"),
  mounted: fs.readFileSync(phFile, 'utf8').includes('RL_IDEA_UI'),
  tabs: fs.readFileSync(cvFile, 'utf8').includes("key: 'idea'"),
  order: fs.readFileSync(mFile, 'utf8').includes("'cover', 'idea'"),
  shellCss: fs.readFileSync(shell, 'utf8').includes('theme-glass-idea.css'),
  shellJs: fs.readFileSync(shell, 'utf8').includes('idea-ui.js'),
}, null, 1));
