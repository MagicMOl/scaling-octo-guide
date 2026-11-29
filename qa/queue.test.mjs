// 离线队列单测：入队、上限、去重、重放保序、4xx 永久失败
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.resolve('design-demos/app/queue.js'), 'utf8');

function makeEnv() {
  const kv = {};
  const store = { get: (k) => kv[k], set: (k, v) => { kv[k] = v; }, del: (k) => { delete kv[k]; } };
  const sandbox = {};
  new Function('globalThis', 'module', 'store', src)(sandbox, undefined, store);
  return { Q: sandbox.RL_QUEUE, kv, store };
}

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 110) });

// 1 入队与读取
{
  const { Q } = makeEnv();
  const r = Q.push({ type: 'record', year: 2018, body: '访谈 40 人' });
  check('入队成功', r.ok && r.size === 1, JSON.stringify(r));
  const all = Q.all();
  check('落到了存储里', all.length === 1 && all[0].body === '访谈 40 人', JSON.stringify(all[0]));
  check('自动生成 id', /^op-/.test(all[0].id), all[0].id);
}

// 2 同 id 不重复
{
  const { Q } = makeEnv();
  Q.push({ id: 'fixed-1', type: 'record', body: 'a' });
  const r = Q.push({ id: 'fixed-1', type: 'record', body: 'a' });
  check('同 id 不重复入队', r.duplicated === true && Q.size() === 1, JSON.stringify(r));
}

// 3 上限：超了丢最旧并报告
{
  const { Q } = makeEnv();
  for (let i = 0; i < 105; i++) Q.push({ type: 'record', body: 'b' + i });
  check('队列不超过上限', Q.size() === 100, Q.size());
  check('丢的是最旧的', Q.all()[0].body === 'b5', Q.all()[0].body);
  const last = Q.push({ type: 'record', body: 'b105' });
  check('丢弃有计数', last.dropped === 1, JSON.stringify(last));
}

// 4 重放成功清空
{
  const { Q } = makeEnv();
  Q.push({ type: 'record', body: 'a' });
  Q.push({ type: 'record', body: 'b' });
  const sent = [];
  const r = await Q.flush(async (op) => { sent.push(op.body); });
  check('按顺序重放', sent.join(',') === 'a,b', sent.join(','));
  check('成功后队列清空', r.sent === 2 && r.remaining === 0, JSON.stringify(r));
}

// 5 网络错误：停下并保序
{
  const { Q } = makeEnv();
  Q.push({ type: 'record', body: 'a' });
  Q.push({ type: 'record', body: 'b' });
  Q.push({ type: 'record', body: 'c' });
  let n = 0;
  const r = await Q.flush(async () => {
    n += 1;
    if (n === 2) { const e = new Error('offline'); e.code = 'upstream_timeout'; throw e; }
  });
  check('网络错误后停止', r.sent === 1 && r.stopped === 'upstream_timeout', JSON.stringify(r));
  check('未发送的仍在队列', Q.size() === 2, Q.size());
  check('保序（首条是 b）', Q.all()[0].body === 'b', Q.all()[0].body);
}

// 6 4xx 永久失败：跳过继续
{
  const { Q } = makeEnv();
  Q.push({ type: 'record', body: 'bad' });
  Q.push({ type: 'record', body: 'good' });
  const r = await Q.flush(async (op) => {
    if (op.body === 'bad') { const e = new Error('rejected'); e.status = 403; e.code = 'forbidden'; throw e; }
  });
  check('4xx 记为失败但继续', r.sent === 1 && r.failed === 1, JSON.stringify(r));
  const left = Q.all();
  check('失败项保留并标记', left.length === 1 && left[0].failed && left[0].failed.code === 'forbidden', JSON.stringify(left[0]));
}

// 7 已失败的不再重放
{
  const { Q } = makeEnv();
  Q.push({ type: 'record', body: 'bad' });
  await Q.flush(async () => { const e = new Error('x'); e.status = 400; e.code = 'bad_request'; throw e; });
  let called = 0;
  const r = await Q.flush(async () => { called += 1; });
  check('已失败的跳过不重发', called === 0 && r.failed === 1, `called=${called}`);
}

// 8 429 视为可重试
{
  const { Q } = makeEnv();
  Q.push({ type: 'record', body: 'a' });
  const r = await Q.flush(async () => { const e = new Error('slow'); e.status = 429; e.code = 'rate_limited'; throw e; });
  check('429 停下而不是永久失败', r.stopped === 'rate_limited' && Q.all()[0].failed === null, JSON.stringify(r));
}

// 9 存储损坏不崩
{
  const { Q, store } = makeEnv();
  store.set('dipian.queue', 'not-json');
  check('坏数据当空队列', Q.size() === 0, '');
  Q.push({ type: 'record', body: 'x' });
  check('坏数据后可继续用', Q.size() === 1, '');
}

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
if (failed.length) process.exitCode = 1;
