// 把「worth 下限」换成「判断区分度」：任一结论占比不得超过 80%
import fs from 'node:fs';

const p = 'eval/run-idea.mjs';
let s = fs.readFileSync(p, 'utf8');

// 1 移除旧指标
s = s.replace(/\n\s*worthFloor: worthRate >= \(criteria\.worthRateMin \|\| 0\.15\),/, '\n  balance: topShare <= (criteria.maxClassShare || 0.8),');

// 2 计算分布与最大占比（插在 const n = rows.length; 之后）
if (!s.includes('const topShare')) {
  s = s.replace(
    'const n = rows.length;',
    [
      'const n = rows.length;',
      'const dist = rows.reduce((a, x) => { const k = x.verdict || \'error\'; a[k] = (a[k] || 0) + 1; return a; }, {});',
      'const topShare = Math.max(...Object.values(dist)) / n;',
      'const classes = Object.keys(dist).length;',
    ].join('\n')
  );
}

// 3 写进摘要
if (!s.includes('topShare: +topShare')) {
  s = s.replace(
    '  hitRate: +hitRate.toFixed(3),',
    '  hitRate: +hitRate.toFixed(3),\n  dist,\n  classes,\n  topShare: +topShare.toFixed(3),'
  );
}

// 4 控制台也输出
if (!s.includes('dist,\n  pass,')) {
  s = s.replace('  pass,\n  allPass: summary.allPass,', '  dist,\n  classes,\n  topShare: summary.topShare,\n  pass,\n  allPass: summary.allPass,');
}

fs.writeFileSync(p, s, 'utf8');
console.log('patched');
console.log(s.split('\n').filter((l) => /topShare|balance|dist,|classes/.test(l)).slice(0, 10).join('\n'));
