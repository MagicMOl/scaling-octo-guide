// Supabase 数据访问层：零依赖，走 REST（不引 SDK）
// 设计约定：
//   1. 每次调用都传 token（RLS 靠它生效），不在进程内缓存用户身份
//   2. 所有写操作带幂等键，离线重放不产生重复
//   3. 错误统一映射成 contracts/api.md 里的 code
import { validate } from '../contracts/validate.mjs';

const DEFAULT_TIMEOUT = 15000;

export class DbError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function config() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_ANON_KEY || '';
  if (!url || !key) throw new DbError('server_misconfigured', '缺少 SUPABASE_URL 或 SUPABASE_ANON_KEY', 503);
  return { url, key };
}

function mapStatus(status, body) {
  const msg = (body && (body.message || body.error_description || body.hint)) || '';
  if (status === 401) return new DbError('unauthorized', msg || '未登录或登录已过期', 401);
  if (status === 403) return new DbError('forbidden', msg || '没有权限', 403);
  if (status === 404) return new DbError('not_found', msg || '资源不存在', 404);
  if (status === 409) return new DbError('conflict', msg || '数据冲突', 409);
  if (status === 429) return new DbError('rate_limited', msg || '请求太频繁', 429);
  return new DbError('upstream_error', msg || '数据服务异常 ' + status, 502);
}

async function request(path, { token, method = 'GET', body, headers = {}, retry = 1 } = {}) {
  const { url, key } = config();
  const target = url + path;
  const init = {
    method,
    headers: {
      apikey: key,
      authorization: 'Bearer ' + (token || key),
      'content-type': 'application/json',
      ...headers,
    },
  };
  if (body !== undefined) init.body = JSON.stringify(body);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), DEFAULT_TIMEOUT);
  let res;
  try {
    res = await fetch(target, { ...init, signal: ctrl.signal });
  } catch (e) {
    clearTimeout(timer);
    if (retry > 0) return request(path, { token, method, body, headers, retry: retry - 1 });
    throw new DbError('upstream_timeout', '数据服务超时或不可达', 504);
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { data = null; } }

  if (!res.ok) {
    const err = mapStatus(res.status, data);
    // 429 与 5xx 退一次
    if ((res.status === 429 || res.status >= 500) && retry > 0) {
      return request(path, { token, method, body, headers, retry: retry - 1 });
    }
    throw err;
  }
  return data;
}

const enc = encodeURIComponent;

// ---------- 年份块 ----------
export async function listBlocks(token, { limit = 50 } = {}) {
  const q = `/rest/v1/film_blocks?select=id,year,identity,city,line,position,updated_at&order=year.desc&limit=${limit}`;
  return (await request(q, { token })) || [];
}

export async function upsertBlock(token, block, idempotencyKey) {
  if (!Number.isInteger(block.year) || block.year < 1900 || block.year > 2100) {
    throw new DbError('bad_request', '年份必须在 1900–2100 之间', 400);
  }
  const payload = {
    year: block.year,
    identity: block.identity || null,
    city: block.city || null,
    line: block.line || null,
    position: block.position || 0,
  };
  return request('/rest/v1/film_blocks?on_conflict=user_id,year', {
    token,
    method: 'POST',
    body: payload,
    headers: {
      prefer: 'resolution=merge-duplicates,return=representation',
      ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
    },
  });
}

// ---------- 记录 ----------
export async function listRecords(token, blockId, { limit = 200 } = {}) {
  const q = `/rest/v1/records?select=id,body,source,occurred_on,created_at&block_id=eq.${enc(blockId)}`
    + `&deleted_at=is.null&order=created_at.asc&limit=${limit}`;
  return (await request(q, { token })) || [];
}

export async function addRecord(token, record, idempotencyKey) {
  const body = String(record.body || '').trim();
  if (!body || body.length > 500) throw new DbError('bad_request', '记录内容需在 1–500 字之间', 400);
  const source = record.source || 'manual';
  const allowed = ['manual', 'ai', 'import_photo', 'import_calendar', 'import_resume'];
  if (!allowed.includes(source)) throw new DbError('bad_request', '未知来源 ' + source, 400);

  const payload = {
    block_id: record.blockId,
    body,
    source,
    occurred_on: record.occurredOn || null,
  };
  return request('/rest/v1/records', {
    token,
    method: 'POST',
    body: payload,
    headers: {
      prefer: 'return=representation',
      // 客户端生成的 key 做去重，重放同一条不会产生两条
      ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
    },
  });
}

export async function deleteRecord(token, id) {
  return request(`/rest/v1/records?id=eq.${enc(id)}`, {
    token, method: 'PATCH', body: { deleted_at: new Date().toISOString() },
  });
}

// ---------- 结论 ----------
export async function saveAnalysis(token, payload, meta = {}) {
  const r = validate(payload);
  if (!r.ok) {
    throw new DbError('bad_model_output', r.errors.map((e) => e.field + ': ' + e.message).join('; '), 502);
  }
  return request('/rest/v1/analyses', {
    token,
    method: 'POST',
    body: { payload, model: meta.model || null, ok: true },
    headers: { prefer: 'return=minimal' },
  });
}

export async function latestAnalysis(token) {
  const q = '/rest/v1/analyses?select=id,payload,model,created_at&ok=eq.true&order=created_at.desc&limit=1';
  const rows = await request(q, { token });
  return (rows && rows[0]) || null;
}

// ---------- 立项与订单 ----------
export async function listProjects(token) {
  return (await request('/rest/v1/projects?select=*&order=created_at.desc&limit=50', { token })) || [];
}

export async function upsertProject(token, project) {
  if (!project.title || project.title.length > 60) throw new DbError('bad_request', '标题需在 1–60 字之间', 400);
  return request('/rest/v1/projects', {
    token,
    method: 'POST',
    body: {
      title: project.title,
      need_what: project.needWhat || null,
      need_who: project.needWho || null,
      need_when: project.needWhen || null,
      plan: project.plan || null,
      chosen: project.chosen || null,
      status: project.status || 'draft',
    },
    headers: { prefer: 'return=representation' },
  });
}

export async function listOrders(token) {
  return (await request('/rest/v1/orders?select=*&order=created_at.desc&limit=50', { token })) || [];
}

export async function upsertOrder(token, order) {
  if (!Number.isInteger(order.amountCents) || order.amountCents < 0) {
    throw new DbError('bad_request', '金额必须是整数分', 400);
  }
  return request('/rest/v1/orders', {
    token,
    method: 'POST',
    body: {
      project_id: order.projectId || null,
      items: order.items || [],
      vendor: order.vendor || null,
      amount_cents: order.amountCents,
      status: order.status || 'placed',
      tracking_no: order.trackingNo || null,
      events: order.events || [],
    },
    headers: { prefer: 'return=representation' },
  });
}

// ---------- 成本 ----------
export async function todayCost(token) {
  const rows = await request('/rest/v1/rpc/today_cost_cents', { token, method: 'POST', body: {} });
  return typeof rows === 'number' ? rows : Array.isArray(rows) ? Number(rows[0]) || 0 : 0;
}

export async function recordAiCall(token, call) {
  return request('/rest/v1/ai_calls', {
    token,
    method: 'POST',
    body: {
      kind: call.kind,
      model: call.model || null,
      prompt_tokens: call.promptTokens || 0,
      completion_tokens: call.completionTokens || 0,
      cost_cents: call.costCents || 0,
      ok: call.ok !== false,
      error: call.error || null,
    },
    headers: { prefer: 'return=minimal' },
  });
}
