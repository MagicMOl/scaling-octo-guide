// 界面敏感提示：首次同意页加边界说明、我的页底部加职责边界
import fs from 'node:fs';

// ---------- 1 主原型：我的页底部 ----------
const tplFile = 'design-demos/app/templates.js';
let t = fs.readFileSync(tplFile, 'utf8');
if (!t.includes('不涉及资金往来与投资建议')) {
  t = t.replace(
    '<div class=\\"fine\\">灵感与项目只存在本机</div>',
    '<div class=\\"fine\\">灵感与项目只存在本机<br>本产品不涉及资金往来与投资建议</div>'
  );
  fs.writeFileSync(tplFile, t, 'utf8');
}

// ---------- 2 灵感库原型：同意页加第五条 ----------
const ideaPage = 'design-demos/ui-idea/index.html';
let h = fs.readFileSync(ideaPage, 'utf8');
if (!h.includes('不做投资')) {
  h = h.replace(
    '<div class="pt"><b>随时可删</b><span>可查看、导出、删除全部数据，也可关掉 AI 只当记录用。</span></div>',
    '<div class="pt"><b>随时可删</b><span>可查看、导出、删除全部数据，也可关掉 AI 只当记录用。</span></div>\n      <div class="pt"><b>不做建议</b><span>本产品不做投资、法律、医疗建议，也不涉及任何资金往来。</span></div>'
  );
  fs.writeFileSync(ideaPage, h, 'utf8');
}

// ---------- 3 英文词条 ----------
const i18n = 'design-demos/app/i18n.js';
let e = fs.readFileSync(i18n, 'utf8');
const pairs = [
  ['本产品不涉及资金往来与投资建议', 'No money handling and no investment advice'],
  ['不做建议', 'No advice'],
  ['本产品不做投资、法律、医疗建议，也不涉及任何资金往来。', 'No investment, legal or medical advice, and no money ever changes hands.'],
];
for (const [zh, en] of pairs) {
  if (!e.includes(JSON.stringify(zh) + ':')) {
    e = e.replace('};', JSON.stringify(zh) + ': ' + JSON.stringify(en) + ',\n};');
  }
}
fs.writeFileSync(i18n, e, 'utf8');

console.log(JSON.stringify({
  meHint: fs.readFileSync(tplFile, 'utf8').includes('不涉及资金往来与投资建议'),
  consentHint: fs.readFileSync(ideaPage, 'utf8').includes('不做建议'),
  i18n: fs.readFileSync(i18n, 'utf8').includes('No money handling'),
}, null, 1));
