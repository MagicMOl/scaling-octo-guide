// /api/analyze 单测：注入假模型，覆盖正常、契约不符、年份编造、预算耗尽、落库失败
import fs from 'node:fs';
import path from 'node:path';
import { runAnalyze, checkBlocks, checkResult, estimateCostCents, buildPrompt } from './analyze.mjs';

const good = JSON.parse(fs.readFileSync(path.resolve('contracts/analysis.example.json'), 'utf8'));
const badCount = JSON.parse(fs.readFileSync(path.resolve('contracts/analysis.invalid.json'), 'utf8')).cases[0].payload;

const BLOCKS = [
  { year: 2018, identity: '文案', city: '北京', line: '转去内容团队', records: ['访谈 40 位创业者'] },
  { year: 2021, identity: '产品设计', city: '杭州', line: '把界面重做', records: ['42 个组件'] },
  { year: 2024, identity: '产品负责人', city: '杭州', line: '砍掉三个功能', records: ['留存 11→19%'] },
];

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail: detail === undefined ? '' : String(detail).slice(0, 80) });

function deps({ model = { status: 200, value: { data: good, usage: { prompt_tokens: 900, completion_tokens: 160 }, model: 'deepseek-chat' } }, spent = 0, saveThrows = false, recordThrows = false } = {}) {
  const seen = { record: null, saved: null, model: null };
  return {
    seen,
    callModel: async (input) => { seen.model = input; return model; },
    todayCost: async () => spent,
    record: async (op) => { if (recordThrows) throw new Error('x'); seen.record = op; },
    saveAnalysis: async (t, payload, meta) => { if (saveThrows) { const e = new Error('db'); e.code = 'upstream_error'; throw e; } seen.saved = { payload, meta }; },
  };
}

// 1 正常
{
  const d = deps();
  const r = await runAnalyze({ blocks: BLOCKS, token: 't', deps: d });
  check('正常返回 200', r.status === 200, r.status);
  check('返回契约数据', r.data && r.data.v === 1, r.data && r.data.strength);
  check('已落库', r.persisted === true, r.persisted);
  check('记账成功且 ok=true', d.seen.record && d.seen.record.ok === true, JSON.stringify(d.seen.record));
  check('提示词含年份', d.seen.model.user.includes('2021'), 'user 长度 ' + d.seen.model.user.length);
}

// 2 契约不符（证据 2 条）
{
  const d = deps({ model: { status: 200, value: { data: badCount, usage: { prompt_tokens: 800, completion_tokens: 120 }, model: 'deepseek-chat' } } });
  const r = await runAnalyze({ blocks: BLOCKS, token: 't', deps: d });
  check('证据不足返回 502', r.status === 502 && r.error.code === 'bad_model_output', r.status + ' ' + (r.error && r.error.code));
  check('不落库', d.seen.saved === null, String(d.seen.saved));
  check('失败也记账', d.seen.record && d.seen.record.ok === false, JSON.stringify(d.seen.record));
}

// 3 年份编造
{
  const fake = { ...good, evidence: good.evidence.map((e, i) => (i === 0 ? { ...e, year: 1999 } : e)) };
  const d = deps({ model: { status: 200, value: { data: fake, usage: null, model: 'deepseek-chat' } } });
  const r = await runAnalyze({ blocks: BLOCKS, token: 't', deps: d });
  check('年份编造被拒', r.status === 502 && r.error.code === 'hallucinated_year', r.error && r.error.message);
}

// 4 预算耗尽
{
  const d = deps({ spent: 999 });
  const r = await runAnalyze({ blocks: BLOCKS, token: 't', budgetCents: 200, deps: d });
  check('预算耗尽返回 429', r.status === 429 && r.error.code === 'budget_exceeded', r.status + ' ' + r.error.code);
  check('超预算不调模型', d.seen.model === null, String(d.seen.model));
}

// 5 落库失败但仍返回结论
{
  const d = deps({ saveThrows: true });
  const r = await runAnalyze({ blocks: BLOCKS, token: 't', deps: d });
  check('落库失败仍返回 200', r.status === 200 && r.persisted === false, `${r.status} persisted=${r.persisted}`);
  check('带上 persist_error', r.persist_error === 'upstream_error', r.persist_error);
}

// 6 上游错误透传
{
  const d = deps({ model: { status: 504, error: { code: 'upstream_timeout', message: '上游超时' } } });
  const r = await runAnalyze({ blocks: BLOCKS, token: 't', deps: d });
  check('上游超时透传', r.status === 504 && r.error.code === 'upstream_timeout', r.status);
  check('超时也记账', d.seen.record && d.seen.record.ok === false, JSON.stringify(d.seen.record && d.seen.record.error));
}

// 7 输入校验
check('空 blocks 被拒', checkBlocks([]).error.code === 'bad_request', '');
check('超 30 年 被拒', checkBlocks(Array.from({ length: 31 }, (_, i) => ({ year: 2000 + i }))).error.code === 'bad_request', '');
check('年份越界被拒', checkBlocks([{ year: 1800 }]).error.code === 'bad_request', '');
check('records 非数组被拒', checkBlocks([{ year: 2020, records: 'x' }]).error.code === 'bad_request', '');

// 8 花费估算
check('花费估算为正', estimateCostCents({ prompt_tokens: 1000, completion_tokens: 500 }) > 0, estimateCostCents({ prompt_tokens: 1000, completion_tokens: 500 }));
check('无 usage 估为 0', estimateCostCents(null) === 0, estimateCostCents(null));

// 9 提示词裁剪
{
  const long = [{ year: 2020, records: ['x'.repeat(500)] }];
  const p = buildPrompt(long);
  check('单条记录截断到 200 字', p.user.includes('x'.repeat(200)) && !p.user.includes('x'.repeat(201)), '长度 ' + p.user.length);
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
if (failed.length) process.exitCode = 1;
