// 选型：模型只给类别与理由，价格必须来自商品接口
const SYSTEM = '你是采购顾问。根据项目需求与要买的东西，给出**类别与理由**，不要给任何价格。'
  + '输出严格 JSON：{"items":[{"key":"对应输入的 key","category":"类别，不超过 8 字","reason":"不超过 24 字"}],'
  + '"note":"一句话，不超过 24 字"}。不要输出多余文字，不要出现金额。';

const MONEY = /[¥￥$]\s?\d|\d+\s?(元|块|万|千)/;

export function checkRequest(body) {
  if (!body || typeof body !== 'object') return { error: { code: 'bad_request', message: '请求体必须是对象' } };
  if (!Array.isArray(body.items) || !body.items.length) {
    return { error: { code: 'bad_request', message: 'items 必须是非空数组' } };
  }
  if (body.items.length > 20) return { error: { code: 'bad_request', message: '一次最多 20 件' } };
  for (const it of body.items) {
    if (!it || typeof it.key !== 'string' || !it.key) {
      return { error: { code: 'bad_request', message: '每件都要有 key' } };
    }
    if (!it.title || String(it.title).length > 60) {
      return { error: { code: 'bad_request', message: `${it.key} 的 title 需在 1–60 字之间` } };
    }
  }
  return { value: { need: body.need || {}, items: body.items } };
}

export function buildPrompt(need, items) {
  return {
    system: SYSTEM,
    user: '项目需求：' + JSON.stringify(need)
      + '\n要买的东西：' + JSON.stringify(items.map((i) => ({ key: i.key, title: i.title, note: i.note || '' }))),
  };
}

export function checkResult(data, items) {
  if (!data || !Array.isArray(data.items)) {
    return { error: { code: 'bad_model_output', message: 'items 必须是数组' } };
  }
  const keys = new Set(items.map((i) => i.key));
  const got = new Map();
  for (const it of data.items) {
    if (!it || !keys.has(it.key)) {
      return { error: { code: 'bad_model_output', message: `返回了不存在的 key：${it && it.key}` } };
    }
    if (!it.category || String(it.category).trim().length < 2) {
      return { error: { code: 'bad_model_output', message: `${it.key} 缺类别` } };
    }
    if (!it.reason || String(it.reason).trim().length < 2) {
      return { error: { code: 'bad_model_output', message: `${it.key} 缺理由` } };
    }
    got.set(it.key, it);
  }
  const missing = items.filter((i) => !got.has(i.key)).map((i) => i.key);
  if (missing.length) {
    return { error: { code: 'bad_model_output', message: '漏了：' + missing.join('、') } };
  }
  // 最关键的一条：模型不许给价格，价格只能来自商品接口
  const text = JSON.stringify(data);
  if (MONEY.test(text)) {
    return { error: { code: 'bad_model_output', message: '模型给出了价格，价格必须来自商品接口' } };
  }
  return { data: { items: data.items, note: data.note || '' } };
}

export async function runPick({ body, deps }) {
  const checked = checkRequest(body);
  if (checked.error) return { status: 400, error: checked.error };
  const { need, items } = checked.value;

  const out = await deps.callModel({ ...buildPrompt(need, items), model: 'deepseek-chat', temperature: 0.3 });
  if (out.error) return { status: out.status || 502, error: out.error };

  const verdict = checkResult(out.value.data, items);
  if (verdict.error) return { status: 502, error: verdict.error, usage: out.value.usage };

  // 价格走商品接口，模型只给类别
  const merged = [];
  for (const it of verdict.data.items) {
    const src = items.find((x) => x.key === it.key) || {};
    let quotes = [];
    try {
      quotes = (await deps.priceProvider({ key: it.key, title: src.title, category: it.category })) || [];
    } catch (e) {
      quotes = [];
    }
    merged.push({
      key: it.key,
      title: src.title,
      category: it.category,
      reason: it.reason,
      quotes: quotes.map((q) => ({ vendor: q.vendor, priceCents: q.priceCents, deliveryDays: q.deliveryDays || null })),
      priced: quotes.length > 0,
    });
  }

  return {
    status: 200,
    data: { items: merged, note: verdict.data.note },
    usage: out.value.usage,
    model: out.value.model,
  };
}
