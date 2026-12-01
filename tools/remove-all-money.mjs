// 全站去金额：项目评审、团队人力、选型合计与单价、下单合计与分期
import fs from 'node:fs';

const f = 'design-demos/app/templates.js';
let s = fs.readFileSync(f, 'utf8');
const before = s;

// 1 立项评审：去掉预算金额
s = s.replace(
  '结论：选 B，先做 8 周，预算 ¥30,000。风险在「选图」这一步，一次可用性测试就能验。',
  '结论：选 B，先做 8 周。风险在「选图」这一步，一次可用性测试就能验。'
);

// 2 团队：月度人力 → 人月投入
s = s.replace('<b class=\\"money\\">4.2万</b><span>月度人力</span>', '<b>4.2</b><span>人月投入</span>');

// 3 选型：去掉单价与合计金额
s = s.replace(/<span class=\\"price\\">¥[\d,]+<\/span>/g, '');
s = s.replace(
  '<div class=\\"sum\\">合计 ¥27,197 · 软件按订阅另计 · 不含云服务</div>',
  '<div class=\\"sum\\">共 3 件硬件 · 软件按订阅另计 · 不含云服务</div>'
);

// 4 下单：去掉单价、合计金额与分期
s = s.replace(/<div class=\\"t\\"><b>([^<]+)<\/b><span class=\\"price\\">¥[\d,]+<\/span><\/div>/g,
  '<div class=\\"t\\"><b>$1</b></div>');
s = s.replace(
  '<div class=\\"total\\"><span>合计</span><b class=\\"sum2\\">¥27,197</b></div>',
  '<div class=\\"total\\"><span>共 3 件</span><b class=\\"sum2\\">分 3 家店发货</b></div>'
);
s = s.replace('<div class=\\"pay\\">可分 12 期 · 每期 ¥2,266</div>', '<div class=\\"pay\\">不同商家到货时间不同，签收前可分别查看</div>');

// 5 我的页底部说明
s = s.replace('灵感与项目只存在本机', '灵感与项目只存在本机');

fs.writeFileSync(f, s, 'utf8');

const left = ['¥', '万', '分期'].map((w) => [w, (s.match(new RegExp(w, 'g')) || []).length]);
console.log(JSON.stringify({ changed: s !== before, left }, null, 1));
