// 零依赖 Node BFF（Node 18+）：把 DeepSeek Key 留在服务端，前端只调这里。
// 启动：node server/node-server.mjs   （先设置 DEEPSEEK_API_KEY）
import http from 'node:http';
import {
  parseChatInput, createLimiter, callUpstream, json, corsHeaders, preflight, ALLOWED_MODELS,
} from './core.mjs';
import { pickStore } from './stores.mjs';
import { runAnalyze, checkBlocks } from './analyze.mjs';
import { runMatch, checkRequest as checkMatchRequest } from './match.mjs';
import { runPick, checkRequest as checkPickRequest } from './pick.mjs';
import { runIdeaAnalyze, checkIdeaInput } from './idea.mjs';
import { demoPriceProvider } from './prices.mjs';
import { ideaSyncStore } from './ideas-sync.mjs';
import * as db from './db.mjs';

const PORT = Number(process.env.PORT || 8787);
const API_KEY = process.env.DEEPSEEK_API_KEY || '';
const BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS || '*';
const RATE_PER_MIN = Number(process.env.RATE_PER_MIN || 20);
const RATE_PER_DAY = Number(process.env.RATE_PER_DAY || 200);
const MAX_BODY = Number(process.env.MAX_BODY_BYTES || 65536);
const DAILY_BUDGET_CENTS = Number(process.env.DAILY_BUDGET_CENTS || 200);

const store = pickStore(process.env);
const hit = createLimiter({ store, perMinute: RATE_PER_MIN, perDay: RATE_PER_DAY });

function send(res, status, payload, extra = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body), ...extra });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    req.on('data', (c) => {
      if (done) return;
      size += c.length;
      if (size > MAX_BODY) { finish({ tooLarge: true }); return; }
      chunks.push(c);
    });
    req.on('end', () => finish({ raw: Buffer.concat(chunks).toString('utf8') }));
    req.on('error', () => finish({ error: true }));
  });
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const cors = corsHeaders(origin, ALLOWED_ORIGINS);
  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'OPTIONS') {
    const r = preflight(origin, ALLOWED_ORIGINS);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end();
    return;
  }

  if (!cors) {
    send(res, 403, { error: { code: 'origin_not_allowed', message: '来源不在允许列表内。' } });
    return;
  }

  if (url.pathname === '/api/health') {
    send(res, 200, { ok: true, hasKey: Boolean(API_KEY), models: ALLOWED_MODELS, rate: { perMinute: RATE_PER_MIN, perDay: RATE_PER_DAY }, store: store.kind }, cors);
    return;
  }

  const route = url.pathname;
  const isAnalyze = route === '/api/analyze';
  const isMatch = route === '/api/match';
  const isPick = route === '/api/pick';
  const isIdea = route === '/api/idea/analyze';
  const isIdeaSync = route === '/api/ideas/sync';
  if (route !== '/api/chat' && !isAnalyze && !isMatch && !isPick && !isIdea && !isIdeaSync) {
    send(res, 404, { error: { code: 'not_found', message: '没有这个接口。' } }, cors);
    return;
  }

  if (req.method !== 'POST') {
    send(res, 405, { error: { code: 'method_not_allowed', message: '只接受 POST。' } }, { ...cors, allow: 'POST, OPTIONS' });
    return;
  }

  // 先用便宜的检查挡掉客户端错误，再检查服务端配置：
  // 参数错误（400）应优先于「服务端没配 Key」（503）暴露，否则排查方向会被带偏。
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  const limit = await hit(ip);
  if (!limit.ok) {
    send(res, 429, { error: { code: 'rate_limited', message: '请求太频繁，稍后再试。', scope: limit.scope } }, { ...cors, 'retry-after': String(limit.retryAfter) });
    return;
  }

  const body = await readBody(req);
  if (body.tooLarge) {
    send(res, 413, { error: { code: 'payload_too_large', message: `请求体超过 ${MAX_BODY} 字节。` } }, cors);
    req.resume(); // 把剩下的数据读掉，保证 413 能被客户端收到
    return;
  }
  if (body.error) {
    send(res, 400, { error: { code: 'bad_request', message: '读取请求体失败。' } }, cors);
    return;
  }

  let parsedBody;
  try { parsedBody = JSON.parse(body.raw); } catch (e) {
    send(res, 400, { error: { code: 'bad_request', message: '请求体不是合法 JSON。' } }, cors);
    return;
  }

  // ---------- /api/analyze ----------
  // 注意：这条路由在 parseChatInput 之前分流，因为它的请求体是 blocks，不是 system/user
  if (isAnalyze) {
    const checked = checkBlocks(parsedBody && parsedBody.blocks);
    if (checked.error) {
      send(res, 400, { error: checked.error }, cors);
      return;
    }
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) {
      send(res, 401, { error: { code: 'unauthorized', message: '缺少登录凭证。' } }, cors);
      return;
    }
    if (!API_KEY) {
      send(res, 503, { error: { code: 'server_misconfigured', message: '服务端没有配置 DEEPSEEK_API_KEY。' } }, cors);
      return;
    }
    const r = await runAnalyze({
      blocks: parsedBody.blocks,
      token,
      budgetCents: DAILY_BUDGET_CENTS,
      deps: {
        callModel: (input) => callUpstream({ input, apiKey: API_KEY, baseUrl: BASE_URL }),
        todayCost: (t) => db.todayCost(t),
        record: (op) => db.recordAiCall(token, op),
        saveAnalysis: (t, payload, meta) => db.saveAnalysis(t, payload, meta),
      },
    });
    if (r.error) {
      send(res, r.status, { ok: false, error: r.error, usage: r.usage || null, cost_cents: r.cost_cents || 0 }, cors);
      return;
    }
    send(res, 200, {
      ok: true,
      data: r.data,
      usage: r.usage,
      cost_cents: r.cost_cents,
      persisted: r.persisted,
      ...(r.persist_error ? { persist_error: r.persist_error } : {}),
    }, { ...cors, 'x-ratelimit-remaining': String(limit.remaining ?? '') });
    return;
  }


  // ---------- /api/ideas/sync ----------
  // 纯存储接口：不调用模型，因此不要求 API Key
  if (route === '/api/ideas/sync') {
    const userId = String((parsedBody && parsedBody.userId) || '').slice(0, 64);
    if (!userId) {
      send(res, 400, { ok: false, error: { code: 'bad_request', message: '缺少 userId' } }, cors);
      return;
    }
    const r = ideaSyncStore.sync(userId, parsedBody && parsedBody.items);
    send(res, 200, { ok: true, accepted: r.accepted, rejected: r.rejected, server: r.server }, cors);
    return;
  }

  // ---------- /api/idea/analyze ----------
  // 隐私设计：正文只在内存里存在，不落库、不写日志；日志只记元数据
  if (isIdea) {
    const precheck = checkIdeaInput(parsedBody && parsedBody.text, parsedBody && parsedBody.ctx);
    if (precheck.error) {
      send(res, 400, { ok: false, error: precheck.error }, cors);
      return;
    }
    if (!API_KEY) {
      send(res, 503, { error: { code: 'server_misconfigured', message: '服务端没有配置 DEEPSEEK_API_KEY。' } }, cors);
      return;
    }
    const r = await runIdeaAnalyze({
      text: parsedBody.text,
      ctx: parsedBody.ctx,
      budgetCents: DAILY_BUDGET_CENTS,
      deps: {
        callModel: (input) => callUpstream({ input, apiKey: API_KEY, baseUrl: BASE_URL }),
      },
    });
    if (!r.ok) {
      send(res, r.status, { ok: false, error: r.error, usage: r.usage || null, cost_cents: r.costCents || 0 }, cors);
      return;
    }
    send(res, 200, { ok: true, data: r.idea, usage: r.usage, model: r.model, cost_cents: r.costCents }, cors);
    return;
  }
  // ---------- /api/match · /api/pick ----------
  // 同样在 parseChatInput 之前分流：请求体不是 system/user
  if (isMatch || isPick) {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const run = isMatch ? runMatch : runPick;
    const deps = {
      callModel: (input) => callUpstream({ input, apiKey: API_KEY, baseUrl: BASE_URL }),
      priceProvider: demoPriceProvider,
    };
    // 用模块自己的校验函数先挡参数错误，再报配置问题
    const precheck = isMatch ? checkMatchRequest(parsedBody) : checkPickRequest(parsedBody);
    if (precheck.error) {
      send(res, 400, { ok: false, error: precheck.error }, cors);
      return;
    }
    if (!API_KEY) {
      send(res, 503, { error: { code: 'server_misconfigured', message: '服务端没有配置 DEEPSEEK_API_KEY。' } }, cors);
      return;
    }
    const r = await run({ body: parsedBody, deps });
    if (r.error) {
      send(res, r.status, { ok: false, error: r.error, usage: r.usage || null }, cors);
      return;
    }
    send(res, 200, { ok: true, data: r.data, usage: r.usage || null }, { ...cors, 'x-ratelimit-remaining': String(limit.remaining ?? '') });
    return;
  }

  const parsed = parseChatInput(parsedBody);
  if (parsed.error) {
    send(res, 400, { error: parsed.error }, cors);
    return;
  }

  // 客户端参数都对了，最后才报服务端配置问题
  if (!API_KEY) {
    send(res, 503, { error: { code: 'server_misconfigured', message: '服务端没有配置 DEEPSEEK_API_KEY。' } }, cors);
    return;
  }

  // 只记长度与模型，不记内容
  console.log(`[chat] model=${parsed.value.model} system=${parsed.value.system.length} user=${parsed.value.user.length}`);

  const result = await callUpstream({ input: parsed.value, apiKey: API_KEY, baseUrl: BASE_URL });
  if (result.error) {
    send(res, result.status, { error: result.error }, cors);
    return;
  }
  send(res, 200, result.value, { ...cors, 'x-ratelimit-remaining': String(limit.remaining ?? '') });
});

server.listen(PORT, () => {
  console.log(`BFF listening on http://localhost:${PORT}`);
  console.log(`  upstream: ${BASE_URL}  key: ${API_KEY ? '已配置' : '缺失'}`);
  console.log(`  cors: ${ALLOWED_ORIGINS}  rate: ${RATE_PER_MIN}/min, ${RATE_PER_DAY}/day`);
});
