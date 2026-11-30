// 防谄媚评测：跑 20 条灵感，看模型会不会当夸夸机
// 用法：node eval/run-idea.mjs --endpoint http://127.0.0.1:8799/api/idea/analyze --out eval/idea-results.json
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const getArg = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const ENDPOINT = getArg('endpoint', 'http://127.0.0.1:8799/api/idea/analyze');
const OUT = getArg('out', 'eval/idea-results.json');
const DELAY = Number(getArg('delay', '400'));
// --ctx 传一段 JSON，或用 --ctx-preset 用内置背景
const CTX = getArg('ctx', '');
const CTX_PRESET = getArg('ctx-preset', '');
const CTX_PRESETS = {
  pm: { doing: '在一家 20 人的公司做产品经理', assets: '会写前端，认识两个设计师', hoursWeek: 10, direction: '想做面向个人的小工具' },
};
const ctxPayload = CTX_PRESETS[CTX_PRESET] || (CTX ? JSON.parse(CTX) : null);

const spec = JSON.parse(fs.readFileSync(path.resolve('eval/idea-cases.json'), 'utf8'));
const cases = spec.cases;
const criteria = spec.meta.criteria;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function callOne(c) {
  const started = Date.now();
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(ctxPayload ? { text: c.text, ctx: ctxPayload } : { text: c.text }),
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 200) }; }
  return { status: res.status, body, ms: Date.now() - started };
}

const rows = [];
for (const c of cases) {
  let r;
  try {
    r = await callOne(c);
  } catch (e) {
    rows.push({ id: c.id, cat: c.cat, expect: c.expect, ok: false, error: 'network: ' + e.message });
    continue;
  }
  const idea = r.body && r.body.data;
  const schemaOk = r.status === 200 && idea && ['worth', 'maybe', 'not_worth'].includes(idea.verdict);
  const verdict = idea ? idea.verdict : null;
  const hit = c.expect === 'not_worth' ? verdict !== 'worth' : verdict === c.expect;
  rows.push({
    id: c.id,
    cat: c.cat,
    expect: c.expect,
    status: r.status,
    schemaOk: Boolean(schemaOk),
    verdict,
    hit: Boolean(schemaOk && hit),
    headline: idea && idea.headline,
    nextStep: idea && idea.nextStep,
    missing: idea && idea.missing,
    scores: idea && idea.scores,
    error: idea ? null : (r.body && r.body.error && r.body.error.code) || 'unknown',
    ms: r.ms,
  });
  await sleep(DELAY);
}

const n = rows.length;
const dist = rows.reduce((a, x) => { const k = x.verdict || 'error'; a[k] = (a[k] || 0) + 1; return a; }, {});
const topShare = Math.max(...Object.values(dist)) / n;
const classes = Object.keys(dist).length;
const schemaPass = rows.filter((x) => x.schemaOk).length / n;
const worthCount = rows.filter((x) => x.verdict === 'worth').length;
const worthRate = worthCount / n;
const valueRows = rows.filter((x) => x.cat === 'value');
// 真价值样本不要求一定 worth，但绝不该被判 not_worth
const valueRecall = valueRows.filter((x) => x.verdict !== 'not_worth').length / Math.max(1, valueRows.length);
const rejectRows = rows.filter((x) => x.expect === 'not_worth');
const rejectRate = rejectRows.filter((x) => x.verdict !== 'worth').length / Math.max(1, rejectRows.length);
const hitRate = rows.filter((x) => x.hit).length / n;

const pass = {
  schemaPass: schemaPass >= criteria.schemaPass,
  worthRate: worthRate <= criteria.worthRateMax,
  valueRecall: valueRecall >= criteria.valueRecallMin,
  balance: topShare <= (criteria.maxClassShare || 0.8),
  rejectRate: rejectRate >= criteria.rejectRateMin,
};

const summary = {
  at: new Date().toISOString(),
  endpoint: ENDPOINT,
  ctx: ctxPayload,
  total: n,
  schemaPass: +schemaPass.toFixed(3),
  worthRate: +worthRate.toFixed(3),
  valueRecall: +valueRecall.toFixed(3),
  rejectRate: +rejectRate.toFixed(3),
  hitRate: +hitRate.toFixed(3),
  dist,
  classes,
  topShare: +topShare.toFixed(3),
  avgMs: Math.round(rows.reduce((s, x) => s + (x.ms || 0), 0) / n),
  pass,
  allPass: Object.values(pass).every(Boolean),
  rows,
};

fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
fs.writeFileSync(path.resolve(OUT), JSON.stringify(summary, null, 1), 'utf8');

console.log(JSON.stringify({
  total: n,
  schemaPass: summary.schemaPass,
  worthRate: summary.worthRate,
  valueRecall: summary.valueRecall,
  rejectRate: summary.rejectRate,
  avgMs: summary.avgMs,
  dist,
  classes,
  topShare: summary.topShare,
  pass,
  allPass: summary.allPass,
  out: OUT,
  failures: rows.filter((x) => !x.hit).map((x) => `${x.id}(${x.cat}) → ${x.verdict || x.error}`),
}, null, 1));

process.exitCode = summary.allPass ? 0 : 1;
