// 把详情页改成渲染真实结论：给需要更新的节点补 id，并加一个「不做理由」块
import fs from 'node:fs';

const p = 'design-demos/ui-idea/index.html';
let html = fs.readFileSync(p, 'utf8');

// 1 价值点
html = html.replace(
  '<div class="sect card">\n        <div class="lab">价值点</div>\n        <div class="val">老人记不住账，子女想知道钱花在哪</div>\n      </div>',
  '<div class="sect card">\n        <div class="lab">价值点</div>\n        <div class="val" id="dValue">老人记不住账，子女想知道钱花在哪</div>\n      </div>'
);

// 2 三维分数
html = html.replace(
  '<div class="score card"><b>4</b><span>需求</span></div>\n        <div class="score card"><b>2</b><span>差异</span></div>\n        <div class="score card"><b>3</b><span>可做</span></div>',
  '<div class="score card"><b id="sNeed">4</b><span>需求</span></div>\n        <div class="score card"><b id="sDiff">2</b><span>差异</span></div>\n        <div class="score card"><b id="sDoable">3</b><span>可做</span></div>'
);

// 3 依据列表
html = html.replace(
  '<div class="evid">\n          <div><i>1</i><span>你说的：家里老人总忘，每次要翻存折</span></div>\n          <div><i>2</i><span>同类产品大多面向子女操作，老人自己用不了</span></div>\n        </div>',
  '<div class="evid" id="dEvid">\n          <div><i>1</i><span>你说的：家里老人总忘，每次要翻存折</span></div>\n          <div><i>2</i><span>同类产品大多面向子女操作，老人自己用不了</span></div>\n        </div>'
);

// 4 最缺 / 7 天内
html = html.replace(
  '<div class="row"><b>最缺</b><span>一个愿意试的老人</span></div>\n        <div class="row"><b>7 天内</b><span>找 1 位老人用一周，看她会不会主动打开</span></div>',
  '<div class="row"><b>最缺</b><span id="dMissing">一个愿意试的老人</span></div>\n        <div class="row"><b>7 天内</b><span id="dNext">找 1 位老人用一周，看她会不会主动打开</span></div>'
);

// 5 不做理由块（默认隐藏）
if (!html.includes('id="dKill"')) {
  html = html.replace(
    '      <div class="actions">',
    '      <div class="gap card" id="dKillWrap" style="display:none;margin-top:12px">\n        <div class="row"><b>不建议</b><span id="dKill"></span></div>\n      </div>\n\n      <div class="actions">'
  );
}

// 6 引入接口层
if (!html.includes('idea-api.js')) {
  html = html.replace('<script src="../app/store-idea.js"></script>', '<script src="../app/store-idea.js"></script>\n<script src="../app/idea-api.js"></script>');
}

fs.writeFileSync(p, html, 'utf8');
console.log(JSON.stringify({
  dValue: html.includes('id="dValue"'),
  scores: html.includes('id="sNeed"') && html.includes('id="sDoable"'),
  evid: html.includes('id="dEvid"'),
  missing: html.includes('id="dMissing"') && html.includes('id="dNext"'),
  kill: html.includes('id="dKillWrap"'),
  api: html.includes('idea-api.js'),
}, null, 1));
