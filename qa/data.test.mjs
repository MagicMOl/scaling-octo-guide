// 浏览器数据层单测：假 fetch + 假令牌，验证 URL/头部/错误映射
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.resolve('design-demos/app/data.js'), 'utf8');

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 100) });

function makeEnv({ storeData = {}, authToken = 'tok-1' } = {}) {
  const kv = Object.assign({
    'dipian.supabaseUrl': 'https://demo.supabase.co',
    'dipian.supabaseAnon': 'anon-key',
  }, storeData);
  const calls = [];
  let queue = [];
  const sandbox = {
    store: {
      get: (k) => kv[k],
      set: (k, v) => { kv[k] = v; },
      del: (k) => { delete kv[k]; },
    },
    window: {},
    RL_AUTH: { configReady: () => true, ensureToken: async () => authToken },
    fetch: async (url, init) => {
      calls.push({ url: String(url), init: init || {} });
      const next = queue.shift() || { status: 200, body: [] };
      const text = typeof next.body === 'string' ? next.body : JSON.stringify(next.body);
      // 204 不允许带 body，否则 Response 构造器会抛错
      return next.status === 204 ? new Response(null, { status: 204 }) : new Response(text, { status: next.status });
    },
  };
  sandbox.window = sandbox;
  const fn = new Function('window', 'store', 'RL_AUTH', 'fetch', 'location', src);
  fn(sandbox, sandbox.store, sandbox.RL_AUTH, sandbox.fetch, { hash: '' });
  return { RL: sandbox.RL_DATA, calls, push: (r) => queue.push(r), kv };
}

// 1 列表查询
{
  const e = makeEnv();
  e.push({ status: 200, body: [{ id: 'b1', year: 2021 }] });
  const rows = await e.RL.listBlocks();
  const c = e.calls[0];
  check('listBlocks 走 REST 且带鉴权', c.url.includes('/rest/v1/film_blocks') && c.init.headers.Authorization === 'Bearer tok-1', c.init.headers.Authorization);
  check('listBlocks 带 apikey', c.init.headers.apikey === 'anon-key', c.init.headers.apikey);
  check('listBlocks 返回数组', Array.isArray(rows) && rows.length === 1, rows.length);
}

// 2 快照：块 + 每条记录
{
  const e = makeEnv();
  e.push({ status: 200, body: [{ id: 'b1', year: 2021, updated_at: '2026-11-01T00:00:00Z' }] });
  e.push({ status: 200, body: [{ id: 'r1', body: '一', source: 'manual', created_at: '2026-11-01T00:00:00Z' }] });
  const snap = await e.RL.snapshot();
  check('快照结构正确', snap.blocks[0].year === 2021 && snap.blocks[0].records[0].body === '一', JSON.stringify(snap).slice(0, 80));
  check('快照发出两次请求', e.calls.length === 2, e.calls.length);
}

// 3 upsert 用合并语义
{
  const e = makeEnv();
  e.push({ status: 201, body: [{ id: 'b9' }] });
  const row = await e.RL.upsertBlock(2018, { identity: '文案' }, 'idem-1');
  const c = e.calls[0];
  check('upsert on_conflict 正确', c.url.includes('on_conflict=user_id,year'), c.url.split('?')[1]);
  check('upsert 带幂等键', c.init.headers['Idempotency-Key'] === 'idem-1', c.init.headers['Idempotency-Key']);
  check('upsert 返回行', row && row.id === 'b9', JSON.stringify(row));
}

// 4 年份越界
{
  const e = makeEnv();
  let err = null;
  try { await e.RL.upsertBlock(1800, {}); } catch (x) { err = x; }
  check('非法年份被拒', err && /1900/.test(err.message), err && err.message);
}

// 5 记录校验
{
  const e = makeEnv();
  let err = null;
  try { await e.RL.addRecord('b1', '   ', 'manual'); } catch (x) { err = x; }
  check('空记录被拒', err && /1–500/.test(err.message), err && err.message);
}

// 6 错误映射
{
  const e = makeEnv();
  e.push({ status: 401, body: { message: 'JWT expired' } });
  let err = null;
  try { await e.RL.listBlocks(); } catch (x) { err = x; }
  check('401 映射 unauthorized', err && err.code === 'unauthorized', err && err.code);

  const e2 = makeEnv();
  e2.push({ status: 403, body: { message: 'row violates RLS' } });
  let err2 = null;
  try { await e2.RL.listBlocks(); } catch (x) { err2 = x; }
  check('403 映射 forbidden', err2 && err2.code === 'forbidden', err2 && err2.code);
}

// 7 未登录
{
  const e = makeEnv({ authToken: '' });
  let err = null;
  try { await e.RL.listBlocks(); } catch (x) { err = x; }
  check('无 token 直接报未登录', err && /登录/.test(err.message), err && err.message);
  check('无 token 不发请求', e.calls.length === 0, e.calls.length);
}

// 8 软删除
{
  const e = makeEnv();
  e.push({ status: 204, body: '' });
  await e.RL.deleteRecord('r1');
  const c = e.calls[0];
  check('删除是 PATCH 打软删标记', c.init.method === 'PATCH' && JSON.parse(c.init.body).deleted_at, c.init.method);
}

// 9 花费 RPC
{
  const e = makeEnv();
  e.push({ status: 200, body: 42 });
  const v = await e.RL.todayCost();
  check('todayCost 解析数字', v === 42, v);
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
if (failed.length) process.exitCode = 1;
