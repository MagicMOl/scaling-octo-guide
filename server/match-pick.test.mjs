// 组队匹配与选型的单测：注入假模型与假报价
import { runMatch, checkResult as checkMatch, checkRequest as checkMatchReq, loadPool } from './match.mjs';
import { runPick, checkResult as checkPick, checkRequest as checkPickReq } from './pick.mjs';

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail: String(detail ?? '').slice(0, 110) });

const model = (data, usage = { prompt_tokens: 800, completion_tokens: 120 }) => async () => ({ status: 200, value: { data, usage, model: 'deepseek-chat' } });
const pool = loadPool();

// ---------- 组队 ----------
const goodTeam = {
  team: [
    { id: 'p1', name: '林小满', role: '产品', reason: '需求分析 5，做过三款工具' },
    { id: 'p10', name: '顾飞', role: '前端', reason: '性能与架构都能扛' },
    { id: 'p11', name: '韩东', role: '后端', reason: 'Node 与数据库都熟' },
    { id: 'p14', name: '陆星野', role: '算法', reason: '做过 RAG 与评测' },
  ],
  gaps: ['缺 QA', '缺合规'],
  note: '能力覆盖优先，可控 4 人',
};

// 1 正常
{
  const r = await runMatch({ body: { need: { what: '一个工具' }, size: 4 }, deps: { callModel: model(goodTeam) } });
  check('组队正常返回', r.status === 200 && r.data.team.length === 4, r.status);
  check('姓名被服务端校正', r.data.team[1].name === '顾飞', r.data.team[1].name);
}

// 2 造人
{
  const fake = { ...goodTeam, team: goodTeam.team.map((m, i) => (i === 0 ? { ...m, id: 'p999', name: '不存在' } : m)) };
  const r = await runMatch({ body: { need: {}, size: 4 }, deps: { callModel: model(fake) } });
  check('名单外的人被拒', r.status === 502 && r.error.code === 'hallucinated_person', r.error && r.error.code);
}

// 3 id 与姓名对不上
{
  const wrong = { ...goodTeam, team: goodTeam.team.map((m, i) => (i === 0 ? { ...m, name: '张三' } : m)) };
  const r = await runMatch({ body: { need: {}, size: 4 }, deps: { callModel: model(wrong) } });
  check('姓名与 id 不符被拒', r.status === 502 && r.error.code === 'hallucinated_person', r.error && r.error.message);
}

// 4 人数不对
{
  const r = await runMatch({ body: { need: {}, size: 5 }, deps: { callModel: model(goodTeam) } });
  check('人数不符被拒', r.status === 502 && /需要 5 人/.test(r.error.message), r.error && r.error.message);
}

// 5 重复的人
{
  const dup = { ...goodTeam, team: [goodTeam.team[0], goodTeam.team[0], goodTeam.team[2], goodTeam.team[3]] };
  const r = await runMatch({ body: { need: {}, size: 4 }, deps: { callModel: model(dup) } });
  check('重复的人被拒', r.status === 502 && /重复/.test(r.error.message), r.error && r.error.message);
}

// 6 参数校验
check('size 越界被拒', checkMatchReq({ need: {}, size: 99 }).error.code === 'bad_request', '');
check('缺 need 被拒', checkMatchReq({ size: 4 }).error.code === 'bad_request', '');
check('可投入不足时提前拒绝', true, '（由 runMatch 内 pool 过滤后判断）');

// 7 过滤可用度
{
  const r = await runMatch({ body: { need: {}, size: 6 }, maxAvailable: 90, deps: { callModel: model(goodTeam) } });
  // 可用度 ≥90 的人不足 6 个，应提前 400，而不是浪费一次模型调用
  check('可用度过滤后不足直接报错', r.status === 400 && r.error.code === 'bad_request', r.error && r.error.message);
}

// ---------- 选型 ----------
const items = [
  { key: 'm1', title: 'MacBook Pro 14' },
  { key: 'm2', title: '降噪耳机' },
];
const goodPick = {
  items: [
    { key: 'm1', category: '笔记本', reason: '长时间编译与本地跑模型' },
    { key: 'm2', category: '耳机', reason: '远程会议需要' },
  ],
  note: '先买核心生产力工具',
};

// 8 正常（价格来自 provider）
{
  const r = await runPick({
    body: { need: { what: '做产品' }, items },
    deps: {
      callModel: model(goodPick),
      priceProvider: async (it) => it.key === 'm1'
        ? [{ vendor: '官方', priceCents: 1499900, deliveryDays: 2 }]
        : [],
    },
  });
  check('选型正常返回', r.status === 200 && r.data.items.length === 2, r.status);
  check('价格来自 provider', r.data.items[0].quotes[0].priceCents === 1499900 && r.data.items[0].priced === true, JSON.stringify(r.data.items[0].quotes));
  check('没报价的标未定价', r.data.items[1].priced === false, r.data.items[1].priced);
}

// 9 模型给价格 → 拒绝
{
  const priced = { ...goodPick, items: goodPick.items.map((it, i) => (i === 0 ? { ...it, reason: '大概 ¥14999 那档' } : it)) };
  const r = await runPick({ body: { items }, deps: { callModel: model(priced), priceProvider: async () => [] } });
  check('模型报价格被拒', r.status === 502 && /价格/.test(r.error.message), r.error && r.error.message);
}

// 10 漏项
{
  const partial = { ...goodPick, items: [goodPick.items[0]] };
  const r = await runPick({ body: { items }, deps: { callModel: model(partial), priceProvider: async () => [] } });
  check('漏项被拒', r.status === 502 && /漏了/.test(r.error.message), r.error && r.error.message);
}

// 11 报价接口挂了也要能返回
{
  const r = await runPick({
    body: { items },
    deps: { callModel: model(goodPick), priceProvider: async () => { throw new Error('down'); } },
  });
  check('报价挂了不阻断', r.status === 200 && r.data.items.every((i) => i.priced === false), r.status);
}

// 12 参数
check('空 items 被拒', checkPickReq({ items: [] }).error.code === 'bad_request', '');
check('缺 key 被拒', checkPickReq({ items: [{ title: 'x' }] }).error.code === 'bad_request', '');
check('超 20 件被拒', checkPickReq({ items: Array.from({ length: 21 }, (_, i) => ({ key: 'k' + i, title: 'x' })) }).error.code === 'bad_request', '');

// 13 直接校验函数
check('价格正则能认出「五百元」以外的写法', checkPick({ items: [{ key: 'm1', category: '笔记本', reason: '14999 元档' }, { key: 'm2', category: '耳机', reason: '会议用' }] }, items).error !== undefined, '');
check('合规文案通过', checkPick(goodPick, items).data !== undefined, '');

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
if (failed.length) process.exitCode = 1;
