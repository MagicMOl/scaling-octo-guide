// 查看团队页「下一步」按钮的跳转目标，以及各步骤条标签
import fs from 'node:fs';

const s = fs.readFileSync('design-demos/app/templates.js', 'utf8');

// 团队页片段
const teamAt = s.indexOf('data-name=\\"team\\"');
const teamSeg = s.slice(teamAt, teamAt + 3000);
const nextAt = teamSeg.indexOf('下一步');
console.log('== 团队页 下一步 附近 ==');
console.log(nextAt >= 0 ? teamSeg.slice(Math.max(0, nextAt - 320), nextAt + 120) : '未找到');

// 所有 data-go 目标
const gos = [...s.matchAll(/data-go=\\?"([a-z]+)\\?"/g)].map((m) => m[1]);
console.log('\n== data-go 目标统计 ==', JSON.stringify(gos.reduce((a, k) => (a[k] = (a[k] || 0) + 1, a), {})));

// 步骤条标签
const steps = [...s.matchAll(/data-step=\\?"([a-z]+)\\?">([^<]+)</g)].map((m) => m[1] + ':' + m[2]);
console.log('\n== 步骤条 ==', JSON.stringify([...new Set(steps)]));
