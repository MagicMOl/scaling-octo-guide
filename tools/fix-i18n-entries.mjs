// 修正：把词条插到 I18N 对象结尾（第 326 行的 };），并在 setLang 里派发事件
import fs from 'node:fs';

const f = 'design-demos/app/i18n.js';
const lines = fs.readFileSync(f, 'utf8').split('\n');

// 找 I18N 对象结束：位于 translateAll 之前、单独的 };
let objEnd = -1;
for (let i = 0; i < lines.length; i += 1) {
  if (lines[i].trim() === '};' && i > 100 && i < 400) { objEnd = i; }
  if (lines[i].includes('function translateAll')) break;
}
if (objEnd < 0) throw new Error('找不到 I18N 结尾');

const entries = [
  ['灵感', 'Ideas'], ['灵感库', 'Idea inbox'], ['背景 未填', 'Context: empty'],
  ['记一条灵感，想到什么就写什么', 'Capture an idea — anything that comes to mind'],
  ['待判断', 'Pending'], ['值得做', 'Worth doing'], ['放一放', 'Park it'], ['不值得', 'Not worth it'],
  ['想到什么？', 'What came to mind?'],
  ['一句话就行，比如：给外卖骑手做一个雨天路线提醒', 'One line is enough — e.g. rain-route alerts for delivery riders'],
  ['先存着', 'Save only'], ['现在就判断', 'Judge now'], ['判断结果', 'Verdict'],
  ['价值点', 'Value'], ['评分', 'Scores'], ['依据', 'Evidence'], ['最缺', 'Missing'],
  ['7 天内', 'Within 7 days'], ['原文', 'Your words'], ['带去做方案', 'Take it to planning'],
  ['AI 生成', 'AI generated'],
  ['仅供参考，不构成投资或商业建议', 'For reference only — not investment or business advice'],
  ['背景', 'Context'],
  ['填了判断会贴合你；不填也能用，只是建议更通用', 'Fill it in and the verdict fits you; skip it and advice stays generic'],
  ['你在做什么，例：在一家 20 人的公司做产品', 'What you do — e.g. product at a 20-person company'],
  ['手里有什么，例：会写代码，认识两个设计师', 'What you have — e.g. can code, know two designers'],
  ['每周能投入几小时，例：10', 'Hours per week — e.g. 10'],
  ['想去的方向，例：想做面向个人的小工具', 'Where you want to go — e.g. personal tools'],
  ['先跳过', 'Skip'], ['保存', 'Save'], ['隐私', 'Privacy'], ['已判断', 'Judged'], ['云端', 'Cloud'],
  ['未登录 · 未开启同步', 'Signed out · sync off'],
  ['灵感只存在这台手机；判断时正文发给模型，服务端不保存。', 'Ideas stay on this phone; only the text goes to the model, never stored server-side.'],
  ['导出 JSON', 'Export JSON'], ['删除全部', 'Delete all'], ['确认删除？', 'Confirm delete?'], ['已删除', 'Deleted'],
  ['灵感与项目只存在本机', 'Ideas and projects stay on this device'],
  ['本产品不涉及资金往来与投资建议', 'No money handling and no investment advice'],
  ['还没有灵感，点上面记一条', 'No ideas yet — capture one above'],
];

const existing = lines.join('\n');
const todo = entries.filter(([zh]) => !existing.includes(JSON.stringify(zh) + ':'));
const insert = todo.map(([zh, en]) => '  ' + JSON.stringify(zh) + ': ' + JSON.stringify(en) + ',');

lines.splice(objEnd, 0, ...insert);
let out = lines.join('\n');

// setLang 里派发语言变更事件
if (!out.includes("dipian:lang")) {
  out = out.replace(
    "    syncLangUI();\n    translateAll();\n  }",
    "    syncLangUI();\n    translateAll();\n    window.dispatchEvent(new Event('dipian:lang'));\n  }"
  );
}

fs.writeFileSync(f, out, 'utf8');
console.log(JSON.stringify({ inserted: todo.length, event: out.includes('dipian:lang'), api: out.includes('window.RL_I18N') }, null, 1));
