// 档案分析：把「底片」变成契约 v1 的结论
// 职责分离：本文件只做编排，模型调用与落库从外面注入，方便单测
import { validate } from '../contracts/validate.mjs';

export const MAX_BLOCKS = 30;
export const MAX_RECORDS_PER_BLOCK = 20;

const SYSTEM = '你是一位资深的产品与职业顾问。只根据用户提供的「底片」数据判断，不要编造年份或事件。'
  + '输出严格的 JSON，结构见契约 v1：'
  + '{ "v": 1, "strength": "一句话，6–20 个汉字，说清他真正擅长什么，不用「具有」开头，不加句号", '
  + '"evidence": [{ "year": 2021, "event": "这一年发生的具体事，6–40 字，来自底片原文", "why": "不超过 12 字" }], '
  + '"openings": "一句话，6–20 个汉字，说清 AI 时代可以往哪打开", "confidence": 0.7 }。'
  + 'evidence 必须恰好 3 条，年份必须是底片里出现过的年份。不要输出多余文字，不要给价格。'
  // 长度是最常见的失分项，单独强调一次并给出字数自检
  + '【字数硬约束】strength 与 openings 各自不得超过 20 个汉字，超过即判定失败；'
  + '写完先数字数，超了就删到 20 字以内再输出。宁可短，不要长。';

// ---------- 输入校验 ----------
export function checkBlocks(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return { error: { code: 'bad_request', message: 'blocks 必须是非空数组' } };
  }
  if (blocks.length > MAX_BLOCKS) {
    return { error: { code: 'bad_request', message: `一次最多分析 ${MAX_BLOCKS} 个年份` } };
  }
  const years = [];
  for (const b of blocks) {
    if (!b || !Number.isInteger(b.year) || b.year < 1900 || b.year > 2100) {
      return { error: { code: 'bad_request', message: '每个年份的 year 必须是 1900–2100 的整数' } };
    }
    if (b.records !== undefined && !Array.isArray(b.records)) {
      return { error: { code: 'bad_request', message: `${b.year} 的 records 必须是数组` } };
    }
    if (Array.isArray(b.records) && b.records.length > MAX_RECORDS_PER_BLOCK) {
      return { error: { code: 'bad_request', message: `${b.year} 的记录超过 ${MAX_RECORDS_PER_BLOCK} 条` } };
    }
    years.push(b.year);
  }
  return { years: [...new Set(years)] };
}

// ---------- 提示词 ----------
export function buildPrompt(blocks) {
  const compact = blocks.map((b) => ({
    year: b.year,
    identity: b.identity || '',
    city: b.city || '',
    line: b.line || '',
    records: (b.records || []).map((r) => String(r).slice(0, 200)),
  }));
  return {
    system: SYSTEM,
    user: '底片数据（JSON）：\n' + JSON.stringify(compact),
  };
}

// ---------- 结果校验 ----------
export function checkResult(data, years) {
  const v = validate(data);
  if (!v.ok) {
    return {
      error: {
        code: 'bad_model_output',
        message: '结论不符合契约：' + v.errors.slice(0, 3).map((e) => e.field + ' ' + e.message).join('; '),
      },
    };
  }
  const allowed = new Set(years);
  const fake = (data.evidence || []).filter((e) => !allowed.has(e.year));
  if (fake.length) {
    return {
      error: {
        code: 'hallucinated_year',
        message: `证据引用了档案里没有的年份：${fake.map((e) => e.year).join('、')}`,
      },
    };
  }
  return { data };
}

// ---------- 花费估算 ----------
// 按 deepseek-chat 的公开价目折算成「分」，用于预算熔断；宁可估高不准低估
export function estimateCostCents(usage) {
  const p = (usage && usage.prompt_tokens) || 0;
  const c = (usage && usage.completion_tokens) || 0;
  if (!p && !c) return 0;
  const cents = (p / 1000) * 0.1 + (c / 1000) * 0.2;
  // 向上取整：单次调用往往不足 1 分，四舍五入会把花费算成 0，熔断就永远不触发
  return Math.max(1, Math.ceil(cents));
}

// ---------- 编排 ----------
// deps: { callModel(input) -> {status, value|error}, todayCost(token), record(op), saveAnalysis(token, payload, meta) }
export async function runAnalyze({ blocks, token, budgetCents = 200, deps }) {
  const checked = checkBlocks(blocks);
  if (checked.error) return { status: 400, error: checked.error };

  // 预算先查，超了直接降级，不浪费一次调用
  try {
    const spent = await deps.todayCost(token);
    if (spent >= budgetCents) {
      return {
        status: 429,
        error: { code: 'budget_exceeded', message: `今日分析预算已用完（${spent} 分）。明天再试，或先用演示结果。` },
      };
    }
  } catch {
    // 花费查不到不该挡住主流程，继续走，后续 record 会失败但不影响用户
  }

  const prompt = buildPrompt(blocks);
  const out = await deps.callModel({ ...prompt, model: 'deepseek-chat', temperature: 0.4 });
  if (out.error) {
    // 上游失败也记一笔：没有 token 花费，但能把失败率统计出来
    try {
      await deps.record({
        kind: 'analysis',
        model: 'deepseek-chat',
        promptTokens: 0,
        completionTokens: 0,
        costCents: 0,
        ok: false,
        error: out.error.code || 'upstream_error',
      });
    } catch { /* 记账失败不影响返回 */ }
    return { status: out.status || 502, error: out.error };
  }

  const { data, usage } = out.value;
  const verdict = checkResult(data, checked.years);
  const costCents = estimateCostCents(usage);

  // 无论成败都记一笔，失败也要记，否则熔断算不准
  try {
    await deps.record({
      kind: 'analysis',
      model: out.value.model,
      promptTokens: usage && usage.prompt_tokens,
      completionTokens: usage && usage.completion_tokens,
      costCents,
      ok: !verdict.error,
      error: verdict.error ? verdict.error.code : null,
    });
  } catch { /* 记账失败不影响返回 */ }

  if (verdict.error) return { status: 502, error: verdict.error, usage, cost_cents: costCents };

  try {
    await deps.saveAnalysis(token, data, { model: out.value.model });
  } catch (e) {
    // 落库失败也让用户先看到结论，但把错误标记出来，便于排查
    return { status: 200, data, usage, cost_cents: costCents, persisted: false, persist_error: e.code || 'unknown' };
  }

  return { status: 200, data, usage, cost_cents: costCents, persisted: true };
}
