// 灵感判断结果校验（契约 v1）
// 只做结构与业务规则校验，不关心模型是谁
export const VERDICTS = ['worth', 'maybe', 'not_worth'];

const MONEY = /(\d[\d,.]*\s*(元|块|万|千|亿))|([¥$￥]\s*\d)/;
const PROMISE = /(稳赚|保证|必赚|一定会火|包赚|零风险)/;
const TIME_UNIT = /(天|日|周|星期|月|小时)/;
const EVIDENCE_TYPES = ['user', 'market'];

const len = (s) => Array.from(String(s == null ? '' : s)).length;

function checkText(v, field, min, max, errors) {
  if (typeof v !== 'string') {
    errors.push(`${field} 必须是字符串`);
    return false;
  }
  const n = len(v);
  if (n < min || n > max) {
    errors.push(`${field} 长度需在 ${min}–${max} 字之间（当前 ${n}）`);
    return false;
  }
  return true;
}

export function validateIdea(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, errors: ['结果必须是对象'] };
  }
  if (obj.v !== 1) errors.push('v 必须为 1');

  if (!VERDICTS.includes(obj.verdict)) {
    errors.push(`verdict 必须是 ${VERDICTS.join(' / ')} 之一（禁止「比较值得」这类模糊词）`);
  }

  checkText(obj.headline, 'headline', 4, 24, errors);
  checkText(obj.valuePoint, 'valuePoint', 6, 24, errors);

  // 三维
  const s = obj.scores;
  if (!s || typeof s !== 'object') {
    errors.push('scores 必须是对象');
  } else {
    for (const k of ['need', 'diff', 'doable']) {
      if (!Number.isInteger(s[k]) || s[k] < 1 || s[k] > 5) {
        errors.push(`scores.${k} 必须是 1–5 的整数`);
      }
    }
  }

  // 依据
  if (!Array.isArray(obj.evidence) || obj.evidence.length < 1 || obj.evidence.length > 2) {
    errors.push('evidence 必须是 1–2 条');
  } else {
    let hasUser = false;
    obj.evidence.forEach((e, i) => {
      if (!e || typeof e !== 'object') { errors.push(`evidence[${i}] 必须是对象`); return; }
      if (!EVIDENCE_TYPES.includes(e.type)) errors.push(`evidence[${i}].type 必须是 user 或 market`);
      if (e.type === 'user') hasUser = true;
      checkText(e.text, `evidence[${i}].text`, 4, 60, errors);
    });
    if (!hasUser) errors.push('evidence 至少要有 1 条来自用户原话（type=user）');
  }

  checkText(obj.missing, 'missing', 2, 20, errors);
  checkText(obj.nextStep, 'nextStep', 6, 40, errors);

  // 下一步必须可执行：含时间单位
  if (typeof obj.nextStep === 'string' && !TIME_UNIT.test(obj.nextStep)) {
    errors.push('nextStep 必须含时间单位（天/周/月），否则不构成可执行动作');
  }

  // 非 worth 必须说清为什么
  if (obj.verdict && obj.verdict !== 'worth') {
    if (!obj.killReason) {
      errors.push('verdict 非 worth 时 killReason 必填');
    } else {
      checkText(obj.killReason, 'killReason', 4, 40, errors);
    }
  }

  // 合规与防忽悠
  const all = [obj.headline, obj.valuePoint, obj.missing, obj.nextStep, obj.killReason, ...(obj.evidence || []).map((e) => e && e.text)]
    .filter((x) => typeof x === 'string').join(' ');
  if (MONEY.test(all)) errors.push('结果里不允许出现金额或收入预测');
  if (PROMISE.test(all)) errors.push('结果里不允许出现收益承诺（稳赚/保证等）');

  return { ok: errors.length === 0, errors };
}

export function assertIdea(obj, label = 'idea') {
  const v = validateIdea(obj);
  if (!v.ok) {
    const err = new Error(`${label} 不符合契约：${v.errors.join('；')}`);
    err.code = 'schema_invalid';
    err.details = v.errors;
    throw err;
  }
  return obj;
}
