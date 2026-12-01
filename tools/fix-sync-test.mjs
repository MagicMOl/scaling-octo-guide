// 同步测试修正：按本轮创建的 id 定位目标条目（服务端有历史数据）
import fs from 'node:fs';

const f = 'qa/run-sync-ideas-e2e.mjs';
let s = fs.readFileSync(f, 'utf8');

// 1 记录本轮创建的 id
s = s.replace(
  `await page.evaluate(async () => {
  await window.RL_IDEA_STORE.addIdea({ text: '同步测试：给骑手做雨天提醒' });
});`,
  `const localId = await page.evaluate(async () => {
  const it = await window.RL_IDEA_STORE.addIdea({ text: '同步测试：给骑手做雨天提醒' });
  return it.id;
});`
);

// 2 目标条目按 id 找
s = s.replace(
  "const target = (server.server || []).find((x) => x.text.includes('同步测试'));",
  "const target = (server.server || []).find((x) => x.id === localId);\nif (!target) console.log('警告：服务端没有本轮条目');"
);

// 3 本机状态也按 id 断言
s = s.replace(
  `const localStatus = await page.evaluate(async () => {
  const list = await window.RL_IDEA_STORE.listIdeas();
  const it = list.find((x) => x.text.includes('同步测试'));
  return it && it.status;
});`,
  `const localStatus = await page.evaluate(async (id) => {
  const list = await window.RL_IDEA_STORE.listIdeas();
  const it = list.find((x) => x.id === id);
  return it && it.status;
}, localId);`
);

fs.writeFileSync(f, s, 'utf8');
console.log(JSON.stringify({
  byId: s.includes('x.id === localId'),
  captured: s.includes('const localId = await page.evaluate'),
}, null, 1));
