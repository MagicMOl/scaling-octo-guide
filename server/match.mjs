// 组队匹配：模型只做「从既有名单里挑人与排序」，不许造人
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let poolCache = null;

export function loadPool() {
  if (poolCache) return poolCache;
  const raw = JSON.parse(fs.readFileSync(path.join(HERE, 'talent-pool.json'), 'utf8'));
  poolCache = (raw.people || []).concat(raw.extra || []);
  return poolCache;
}

export function resetPoolCache() { poolCache = null; }

const SYSTEM = '你是团队组建顾问。只能从给定的候选名单里挑人，**绝对不能编造名单外的人**。'
  + '输出严格 JSON：{"team":[{"id":"候选 id","name":"候选姓名","role":"按需求给的岗位","reason":"不超过 20 字的理由"}],'
  + '"gaps":["缺什么能力，每条不超过 12 字"],"note":"一句话说明取舍，不超过 30 字"}'
  + '。team 必须恰好 N 人，id 必须来自候选名单。不要输出多余文字。';

export function checkRequest(body) {
  if (!body || typeof body !== 'object') return { error: { code: 'bad_request', message: '请求体必须是对象' } };
  const need = body.need;
  if (!need || typeof need !== 'object') return { error: { code: 'bad_request', message: '缺 need（项目需求）' } };
  const size = body.size === undefined ? 4 : body.size;
  if (!Number.isInteger(size) || size < 1 || size > 8) {
    return { error: { code: 'bad_request', message: 'size 必须是 1–8 的整数' } };
  }
  if (body.skills !== undefined && !Array.isArray(body.skills)) {
    return { error: { code: 'bad_request', message: 'skills 必须是数组' } };
  }
  return { value: { need, size, skills: body.skills || [] } };
}

export function buildPrompt(need, size, skills, pool) {
  const table = pool.map((p) => ({
    id: p.id,
    name: p.name,
    role: p.role,
    level: p.level,
    available: p.available,
    skills: p.skills,
  }));
  const user = '项目需求：' + JSON.stringify(need)
    + '\n需要的人数：' + size
    + (skills.length ? '\n能力要求：' + JSON.stringify(skills) : '')
    + '\n候选名单（只能从这些人里挑）：' + JSON.stringify(table);
  return { system: SYSTEM.replace('N', String(size)), user };
}

// 校验：人数对、id 真实、姓名与 id 对齐、理由非空、不许出现名单外的人名
export function checkResult(data, pool, size) {
  if (!data || !Array.isArray(data.team)) {
    return { error: { code: 'bad_model_output', message: 'team 必须是数组' } };
  }
  if (data.team.length !== size) {
    return { error: { code: 'bad_model_output', message: `team 需要 ${size} 人，实际 ${data.team.length} 人` } };
  }
  const byId = new Map(pool.map((p) => [p.id, p]));
  const names = new Set(pool.map((p) => p.name));
  for (const m of data.team) {
    if (!m || typeof m.id !== 'string' || !byId.has(m.id)) {
      return { error: { code: 'hallucinated_person', message: `名单里没有这个人：${m && (m.id || m.name)}` } };
    }
    const real = byId.get(m.id);
    if (m.name && m.name !== real.name) {
      return { error: { code: 'hallucinated_person', message: `${m.id} 对应的是 ${real.name}，不是 ${m.name}` } };
    }
    if (!m.reason || String(m.reason).trim().length < 2) {
      return { error: { code: 'bad_model_output', message: `${real.name} 缺理由` } };
    }
  }
  const ids = data.team.map((m) => m.id);
  if (new Set(ids).size !== ids.length) {
    return { error: { code: 'bad_model_output', message: 'team 里有重复的人' } };
  }
  // 兜底：如果模型在 note/gaps 里提到名单外的中文人名，也算造人
  const extraText = [data.note || ''].concat(data.gaps || []).join(' ');
  const mentioned = extraText.match(/[\u4e00-\u9fa5]{2,3}/g) || [];
  const suspect = mentioned.filter((w) => !names.has(w) && w.length >= 2 && !/缺|能力|需要|建议|取舍|团队|岗位|预算|周期/.test(w));
  if (suspect.length > 3) {
    return { error: { code: 'hallucinated_person', message: '说明里出现了大量名单外的名字' } };
  }
  return { data: { team: data.team.map((m) => ({ ...m, name: byId.get(m.id).name })), gaps: data.gaps || [], note: data.note || '' } };
}

export async function runMatch({ body, maxAvailable, deps }) {
  const checked = checkRequest(body);
  if (checked.error) return { status: 400, error: checked.error };
  const { need, size, skills } = checked.value;

  const pool = loadPool().filter((p) => p.available >= (maxAvailable === undefined ? 0 : maxAvailable));
  if (pool.length < size) {
    return { status: 400, error: { code: 'bad_request', message: `可投入的人只有 ${pool.length} 人，不够 ${size} 人` } };
  }

  const out = await deps.callModel({ ...buildPrompt(need, size, skills, pool), model: 'deepseek-chat', temperature: 0.3 });
  if (out.error) return { status: out.status || 502, error: out.error };

  const verdict = checkResult(out.value.data, pool, size);
  if (verdict.error) return { status: 502, error: verdict.error, usage: out.value.usage };
  return { status: 200, data: verdict.data, usage: out.value.usage, model: out.value.model };
}
