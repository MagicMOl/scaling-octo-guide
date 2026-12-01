// 种子并发修复：加单飞锁 + 忽略主键冲突
import fs from 'node:fs';

const p = 'design-demos/app/store-idea.js';
let s = fs.readFileSync(p, 'utf8');

if (!s.includes('seedInFlight')) {
  // 1 锁变量
  s = s.replace('  var dbPromise = null;', '  var dbPromise = null;\n  var seedInFlight = null;');

  // 2 包一层：同一时刻只跑一次
  s = s.replace(
    '  // 首次使用灌入示例，避免空界面；只在库为空时执行\n  function seedIfEmpty(seed) {',
    '  // 首次使用灌入示例，避免空界面；只在库为空时执行\n  // 多台手机同时挂载时会并发调用，这里加单飞锁，并容忍主键冲突\n  function seedIfEmpty(seed) {\n    if (seedInFlight) return seedInFlight;\n    seedInFlight = seedOnce(seed).then(function (r) { seedInFlight = null; return r; })\n      .catch(function (e) { seedInFlight = null; throw e; });\n    return seedInFlight;\n  }\n\n  function seedOnce(seed) {'
  );

  // 3 插入时忽略 ConstraintError
  s = s.replace(
    "        return Promise.all(items.map(function (it) { return reqToPromise(store.add(it)); }))",
    "        return Promise.all(items.map(function (it) {\n          return reqToPromise(store.add(it)).catch(function (err) {\n            // 并发灌入时同 id 会冲突，忽略即可\n            if (err && err.name === 'ConstraintError') return null;\n            throw err;\n          });\n        }))"
  );

  fs.writeFileSync(p, s, 'utf8');
}

console.log(JSON.stringify({
  lock: fs.readFileSync(p, 'utf8').includes('seedInFlight'),
  swallow: fs.readFileSync(p, 'utf8').includes("name === 'ConstraintError'"),
}, null, 1));
