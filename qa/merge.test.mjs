// 合并逻辑单测：重点验证「一条不丢」
import fs from 'node:fs';
import path from 'node:path';

// merge.js 是 UMD，用 Function 加载到沙箱，避免受 module type 影响
const src = fs.readFileSync(path.resolve('design-demos/app/merge.js'), 'utf8');
const sandbox = {};
new Function('globalThis', 'module', 'exports', src)(sandbox, undefined);
const M = sandbox.RL_MERGE;

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

const years = (arr) => arr.map((b) => b.year).sort();
const bodies = (recs) => recs.map((r) => (typeof r === 'string' ? r : r.body)).sort();

// 1 本地有、云端无 → 新建
{
  const r = M.planMerge(
    { blocks: [{ year: 2018, identity: '文案', records: ['访谈 40 人'] }] },
    { blocks: [] },
  );
  check('空云端时新建年份', r.plan[0].action === 'create', r.plan[0].action);
  check('新建带记录', r.plan[0].addRecords.length === 1, r.plan[0].addRecords.length);
  check('统计正确', r.stats.create === 1 && r.stats.addRecords === 1, JSON.stringify(r.stats));
}

// 2 云端有、本地无 → 不动
{
  const r = M.planMerge({ blocks: [] }, { blocks: [{ year: 2015, identity: 'x', records: [] }] });
  check('云端独有不被改动', r.plan.length === 0 && r.stats.keep === 1, JSON.stringify(r.stats));
}

// 3 同年冲突：本地较新
{
  const r = M.planMerge(
    { blocks: [{ year: 2021, identity: '设计', updatedAt: '2026-11-20T00:00:00Z', records: [] }] },
    { blocks: [{ year: 2021, identity: '文案', updatedAt: '2026-01-01T00:00:00Z', records: [] }] },
  );
  check('本地较新取本地', r.plan[0].fields.identity === '设计', r.plan[0].fields.identity);
  check('标记为 update', r.plan[0].action === 'update', r.plan[0].action);
}

// 4 同年冲突：云端较新
{
  const r = M.planMerge(
    { blocks: [{ year: 2021, identity: '设计', updatedAt: '2026-01-01T00:00:00Z', records: [] }] },
    { blocks: [{ year: 2021, identity: '文案', updatedAt: '2026-11-20T00:00:00Z', records: [] }] },
  );
  check('云端较新取云端', r.plan[0].fields.identity === '文案', r.plan[0].fields.identity);
  check('未变则 keep', r.plan[0].action === 'keep', r.plan[0].action);
}

// 5 空字段互补
{
  const r = M.planMerge(
    { blocks: [{ year: 2021, identity: '设计', city: '', line: '', updatedAt: '2026-11-20T00:00:00Z', records: [] }] },
    { blocks: [{ year: 2021, identity: '文案', city: '杭州', line: '做界面', updatedAt: '2026-01-01T00:00:00Z', records: [] }] },
  );
  check('空字段用另一方补', r.plan[0].fields.city === '杭州' && r.plan[0].fields.line === '做界面', JSON.stringify(r.plan[0].fields));
}

// 6 记录去重：空白差异、全半角差异
{
  const r = M.planMerge(
    { blocks: [{ year: 2020, identity: 'x', records: ['访谈 40 人', '  访谈   40 人  ', 'ＡＢＣ'] }] },
    { blocks: [{ year: 2020, identity: 'x', records: [] }] },
  );
  const n = r.plan[0].addRecords.length;
  check('去重后只剩 2 条', n === 2, n);
  // 去重键归一化后相同，但正文保留原文（不能把用户写的全角字改掉）
  check('全半角视为同一条', r.plan[0].addRecords.some((x) => M._norm(x.body) === 'abc'), bodies(r.plan[0].addRecords).join('|'));
}

// 7 云端已存在的记录不重复写
{
  const r = M.planMerge(
    { blocks: [{ year: 2020, identity: 'x', records: ['访谈 40 人', '新的一条'] }] },
    { blocks: [{ year: 2020, identity: 'x', records: [{ body: '访谈 40 人' }] }] },
  );
  check('只补云端没有的', r.plan[0].addRecords.length === 1 && r.plan[0].addRecords[0].body === '新的一条', bodies(r.plan[0].addRecords).join('|'));
}

// 8 一条不丢：合并后本地记录是云端记录的超集
{
  const local = { blocks: [{ year: 2019, identity: 'a', records: ['A1', 'A2'] }, { year: 2021, identity: 'b', records: ['B1'] }] };
  const remote = { blocks: [{ year: 2019, identity: 'a', records: [{ body: 'A1' }, { body: 'A3' }] }] };
  const r = M.planMerge(local, remote);
  const added = r.plan.reduce((acc, p) => acc.concat(p.addRecords.map((x) => M._norm(x.body))), []);
  const all = new Set([...remote.blocks[0].records.map((x) => M._norm(x.body)), ...added]);
  const localAll = local.blocks.flatMap((b) => b.records.map(M._norm));
  check('本地每条都在合并结果里', localAll.every((x) => all.has(x)), localAll.join('|'));
  check('未覆盖云端已有记录', all.has(M._norm('A3')), Array.from(all).join('|'));
}

// 9 非法输入不崩
{
  let ok = true;
  try {
    M.planMerge(null, null);
    M.planMerge({ blocks: [null, { year: '2020' }] }, { blocks: [] });
  } catch (e) { ok = false; }
  check('非法输入不抛错', ok, '');
}

// 10 预览文案
{
  const r = M.planMerge({ blocks: [{ year: 2018, identity: 'x', records: ['一'] }] }, { blocks: [] });
  const d = M.describe(r);
  check('预览文案可读', d.includes('新建 1 个年份') && d.includes('1 条记录'), d);
}

const failed = results.filter((x) => !x.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
if (failed.length) process.exitCode = 1;
