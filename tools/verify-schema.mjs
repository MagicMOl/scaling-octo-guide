// 上线后自检：确认表、RLS、RPC 都按 schema.md 建好了
// 用法：设置 SUPABASE_URL / SUPABASE_ANON_KEY 后运行
//   node tools/verify-schema.mjs
const URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_ANON_KEY || '';

if (!URL_BASE || !KEY) {
  console.error('请设置 SUPABASE_URL 和 SUPABASE_ANON_KEY');
  process.exit(2);
}

const TABLES = ['profiles', 'film_blocks', 'records', 'analyses', 'projects', 'orders', 'ai_calls'];
const results = [];
const rec = (name, pass, detail) => results.push({ name, pass, detail });

async function req(path, init = {}) {
  const res = await fetch(URL_BASE + path, {
    ...init,
    headers: { apikey: KEY, authorization: 'Bearer ' + KEY, 'content-type': 'application/json', ...(init.headers || {}) },
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = text.slice(0, 120); }
  return { status: res.status, body };
}

for (const t of TABLES) {
  const r = await req(`/rest/v1/${t}?select=*&limit=0`);
  // 表存在且 RLS 生效时，匿名读到 200 + 空数组；表不存在是 404
  const exists = r.status === 200 || r.status === 401 || r.status === 403;
  rec(`表 ${t}`, exists, `${r.status}`);
}

// RLS 证明：匿名写入必须被拒
{
  const r = await req('/rest/v1/film_blocks', {
    method: 'POST',
    body: JSON.stringify({ year: 2001, identity: 'x' }),
    headers: { prefer: 'return=minimal' },
  });
  const denied = r.status === 401 || r.status === 403;
  rec('RLS 拒绝匿名写入', denied, `${r.status} ${typeof r.body === 'object' && r.body && r.body.message ? String(r.body.message).slice(0, 40) : ''}`);
}

// RPC 可用
{
  const r = await req('/rest/v1/rpc/today_cost_cents', { method: 'POST', body: '{}' });
  rec('RPC today_cost_cents', r.status === 200, `${r.status} ${JSON.stringify(r.body).slice(0, 30)}`);
}

// 触发器存在（读不到元数据，只能间接验证：更新后 updated_at 会变）
// 需要登录态才能证明，这里只确认不报错，留给 TC-48 联调时验证

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
for (const f of failed) {
  if (f.name.startsWith('表 ')) console.log(`提示：${f.name} 不存在，先执行 contracts/migrations/001_init.sql`);
  if (f.name.includes('RLS')) console.log('提示：匿名能写入说明 RLS 没开，检查 enable row level security 与 policy');
}
if (failed.length) process.exitCode = 1;
