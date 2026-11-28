// 数据访问层单测：用假 fetch，不发真实请求
import fs from 'node:fs';
import path from 'node:path';
import * as db from './db.mjs';

process.env.SUPABASE_URL = 'https://demo.supabase.co';
process.env.SUPABASE_ANON_KEY = 'anon-key';

const calls = [];
let queue = [];

globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), init: init || {} });
  const next = queue.shift() || { status: 200, body: [] };
  const text = typeof next.body === 'string' ? next.body : JSON.stringify(next.body);
  return new Response(text, { status: next.status, headers: { 'content-type': 'application/json' } });
};

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail });
const reset = () => { calls.length = 0; queue = []; };

// 1 列年份块
reset();
queue = [{ status: 200, body: [{ id: 'b1', year: 2021 }] }];
const blocks = await db.listBlocks('tok');
{
  const c = calls[0];
  check('listBlocks 查询参数', c.url.includes('/rest/v1/film_blocks') && c.url.includes('order=year.desc'), c.url.split('?')[1] || '');
  check('listBlocks 带 apikey 与用户 token', c.init.headers.apikey === 'anon-key' && c.init.headers.authorization === 'Bearer tok', c.init.headers.authorization);
  check('listBlocks 返回数组', Array.isArray(blocks) && blocks.length === 1, JSON.stringify(blocks));
}

// 2 年份越界
reset();
let err = null;
try { await db.upsertBlock('tok', { year: 1800 }); } catch (e) { err = e; }
check('非法年份被拒', err && err.code === 'bad_request', err && err.code);

// 3 upsert 头
reset();
queue = [{ status: 201, body: [{ id: 'b2' }] }];
await db.upsertBlock('tok', { year: 2018, identity: '文案' }, 'key-1');
{
  const c = calls[0];
  check('upsert 用 merge-duplicates', /resolution=merge-duplicates/.test(c.init.headers.prefer), c.init.headers.prefer);
  check('upsert 带幂等键', c.init.headers['idempotency-key'] === 'key-1', c.init.headers['idempotency-key']);
  check('upsert on_conflict 正确', c.url.includes('on_conflict=user_id,year'), c.url);
}

// 4 记录校验
reset();
err = null;
try { await db.addRecord('tok', { blockId: 'b1', body: '' }); } catch (e) { err = e; }
check('空记录被拒', err && err.code === 'bad_request', err && err.code);

err = null;
try { await db.addRecord('tok', { blockId: 'b1', body: '做了一件事', source: 'hack' }); } catch (e) { err = e; }
check('未知来源被拒', err && err.code === 'bad_request', err && err.code);

// 5 记录写入体
reset();
queue = [{ status: 201, body: [{ id: 'r1' }] }];
await db.addRecord('tok', { blockId: 'b1', body: '访谈 40 人', source: 'import_photo', occurredOn: '2018-05-03' }, 'key-2');
{
  const body = JSON.parse(calls[0].init.body);
  check('记录写入体完整', body.block_id === 'b1' && body.source === 'import_photo' && body.occurred_on === '2018-05-03', JSON.stringify(body));
}

// 6 结论校验（非法）
reset();
const badExample = JSON.parse(fs.readFileSync(path.resolve('contracts/analysis.invalid.json'), 'utf8')).cases[0].payload;
err = null;
try { await db.saveAnalysis('tok', badExample); } catch (e) { err = e; }
check('非法结论被拒且码正确', err && err.code === 'bad_model_output', err && (err.code + ' ' + err.message.slice(0, 40)));
check('非法结论未发出请求', calls.length === 0, String(calls.length));

// 7 结论校验（合法）
reset();
const goodExample = JSON.parse(fs.readFileSync(path.resolve('contracts/analysis.example.json'), 'utf8'));
queue = [{ status: 201, body: null }];
await db.saveAnalysis('tok', goodExample, { model: 'deepseek-chat' });
check('合法结论可落库', calls.length === 1 && JSON.parse(calls[0].init.body).model === 'deepseek-chat', String(calls.length));

// 8 401 映射
reset();
queue = [{ status: 401, body: { message: 'JWT expired' } }];
err = null;
try { await db.listBlocks('bad'); } catch (e) { err = e; }
check('401 映射为 unauthorized', err && err.code === 'unauthorized', err && err.code);

// 9 429 重试一次
reset();
queue = [{ status: 429, body: { message: 'slow down' } }, { status: 200, body: [] }];
const retried = await db.listBlocks('tok');
check('429 自动重试后成功', calls.length === 2 && Array.isArray(retried), `请求 ${calls.length} 次`);

// 10 今日花费
reset();
queue = [{ status: 200, body: 37 }];
const cost = await db.todayCost('tok');
check('todayCost 解析数字', cost === 37, String(cost));

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
if (failed.length) process.exitCode = 1;
