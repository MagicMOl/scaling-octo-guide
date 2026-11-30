// 本机存储的单测：用最小 localStorage 桩强制走降级路径，验证接口与排序
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const SRC = fs.readFileSync(path.resolve('design-demos/app/store-idea.js'), 'utf8');

// 造一个没有 indexedDB、有 localStorage 的沙箱
function makeSandbox() {
  const mem = new Map();
  const localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    clear: () => mem.clear(),
  };
  const sandbox = { console, setTimeout, Promise, Date, Math, JSON, Object, Array, String, Number, localStorage };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return { store: sandbox.RL_IDEA_STORE, mem };
}

test('没有 indexedDB 时降级到 localStorage', () => {
  const { store } = makeSandbox();
  assert.equal(store._hasIDB(), false);
});

test('新增与读取', async () => {
  const { store } = makeSandbox();
  const a = await store.addIdea({ text: '给老人做一个大字版记账' });
  assert.equal(a.status, 'pending');
  assert.ok(a.id);
  const list = await store.listIdeas();
  assert.equal(list.length, 1);
  assert.equal(list[0].text, '给老人做一个大字版记账');
});

test('空文本被拒绝', async () => {
  const { store } = makeSandbox();
  await assert.rejects(() => store.addIdea({ text: '   ' }), /empty_text/);
});

test('超长文本被截断到 300 字', async () => {
  const { store } = makeSandbox();
  const a = await store.addIdea({ text: '字'.repeat(400) });
  assert.equal(Array.from(a.text).length, 300);
});

test('排序：待判断在前，其余按时间倒序', async () => {
  const { store } = makeSandbox();
  const a = await store.addIdea({ text: '旧的' });
  const b = await store.addIdea({ text: '新的' });
  await store.setStatus(a.id, 'worth');
  const list = await store.listIdeas();
  assert.equal(list[0].text, '新的'); // 仍是 pending
  assert.equal(list[1].text, '旧的');
});

test('改状态并记录分析', async () => {
  const { store } = makeSandbox();
  const a = await store.addIdea({ text: '租相机按天' });
  const updated = await store.setStatus(a.id, 'maybe', { v: 1, verdict: 'maybe' });
  assert.equal(updated.status, 'maybe');
  assert.equal(updated.analysis.verdict, 'maybe');
  const got = await store.getIdea(a.id);
  assert.equal(got.status, 'maybe');
});

test('改不存在的记录会报错', async () => {
  const { store } = makeSandbox();
  await assert.rejects(() => store.setStatus('nope', 'worth'), /not_found/);
});

test('删除单条', async () => {
  const { store } = makeSandbox();
  const a = await store.addIdea({ text: 'A' });
  await store.addIdea({ text: 'B' });
  await store.removeIdea(a.id);
  const list = await store.listIdeas();
  assert.equal(list.length, 1);
  assert.equal(list[0].text, 'B');
});

test('清空全部', async () => {
  const { store } = makeSandbox();
  await store.addIdea({ text: 'A' });
  await store.addIdea({ text: 'B' });
  await store.clearAll();
  assert.equal((await store.listIdeas()).length, 0);
});

test('统计：总量与各状态数', async () => {
  const { store } = makeSandbox();
  const a = await store.addIdea({ text: 'A' });
  await store.addIdea({ text: 'B' });
  await store.setStatus(a.id, 'not_worth');
  const c = await store.counts();
  assert.equal(c.total, 2);
  assert.equal(c.pending, 1);
  assert.equal(c.not_worth, 1);
});

test('导出结构可读且含版本号', async () => {
  const { store } = makeSandbox();
  await store.addIdea({ text: 'A' });
  const dump = await store.exportAll();
  assert.equal(dump.v, 1);
  assert.ok(Array.isArray(dump.ideas));
  assert.ok(dump.exportedAt);
});

test('首次灌入示例，且只灌一次', async () => {
  const { store } = makeSandbox();
  await store.seedIfEmpty([{ text: '示例一', status: 'worth' }, { text: '示例二' }]);
  assert.equal((await store.listIdeas()).length, 2);
  await store.seedIfEmpty([{ text: '不该再灌' }]);
  assert.equal((await store.listIdeas()).length, 2);
});

test('已有数据时 seed 不覆盖', async () => {
  const { store } = makeSandbox();
  await store.addIdea({ text: '真实数据' });
  await store.seedIfEmpty([{ text: '示例' }]);
  const list = await store.listIdeas();
  assert.equal(list.length, 1);
  assert.equal(list[0].text, '真实数据');
});
