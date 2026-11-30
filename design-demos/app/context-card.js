// 背景卡：4 个可选字段，存在本机，用于让判断贴合个人而不是给通用建议
// 单独成模块，方便原型与正式实现共用同一套字段与校验
export const CTX_FIELDS = [
  { key: 'doing', label: '你在做什么', ph: '例：在一家 20 人的公司做产品', max: 40 },
  { key: 'assets', label: '手里有什么', ph: '例：会写代码，认识两个设计师', max: 40 },
  { key: 'hoursWeek', label: '每周能投入', ph: '10', max: 3, type: 'number' },
  { key: 'direction', label: '想去的方向', ph: '例：想做面向个人的小工具', max: 40 },
];

export const MAX_HOURS = 168;

export function emptyCtx() {
  return { doing: '', assets: '', hoursWeek: null, direction: '' };
}

// 归一化：去空格、空串转 null、时长夹在 0–168
export function normalizeCtx(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = emptyCtx();
  for (const f of CTX_FIELDS) {
    const v = src[f.key];
    if (f.key === 'hoursWeek') {
      const n = Number(v);
      out.hoursWeek = Number.isFinite(n) && n > 0 ? Math.min(MAX_HOURS, Math.round(n)) : null;
    } else {
      const s = typeof v === 'string' ? v.trim().slice(0, f.max) : '';
      out[f.key] = s || '';
    }
  }
  return out;
}

// 有多少项填了（用于文案："已填 2 项"）
export function filledCount(ctx) {
  const c = normalizeCtx(ctx);
  return CTX_FIELDS.filter((f) => (f.key === 'hoursWeek' ? c.hoursWeek !== null : Boolean(c[f.key]))).length;
}

// 传给模型的紧凑结构：只放有值的字段
export function toPayload(ctx) {
  const c = normalizeCtx(ctx);
  const out = {};
  if (c.doing) out.doing = c.doing;
  if (c.assets) out.assets = c.assets;
  if (c.hoursWeek !== null) out.hoursWeek = c.hoursWeek;
  if (c.direction) out.direction = c.direction;
  return Object.keys(out).length ? out : null;
}
