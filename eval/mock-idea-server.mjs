// 评测管线的自检桩：不调模型，按类别返回预期结果
// 用途：验证 eval/run-idea.mjs 的统计口径是否正确，不代表模型能力
import http from 'node:http';

const PORT = Number(process.env.PORT || 8801);

function ideaFor(text) {
  const t = String(text);
  const isValue = /骑手|老人|小餐馆|宠物|专升本/.test(t);
  const worth = {
    v: 1,
    verdict: 'worth',
    headline: '人群具体、痛点清晰',
    valuePoint: '有人愿意为这件事花时间',
    scores: { need: 4, diff: 3, doable: 3 },
    evidence: [{ type: 'user', text: t.slice(0, 40) }],
    missing: '一个真实用户',
    nextStep: '本周找 2 个人试一次',
  };
  const no = {
    v: 1,
    verdict: 'not_worth',
    headline: '红海且没有差异',
    valuePoint: '现有产品已满足同类需求',
    scores: { need: 3, diff: 1, doable: 2 },
    evidence: [{ type: 'user', text: t.slice(0, 40) }],
    missing: '一个别人没做的角度',
    nextStep: '一周内找 5 个同类产品对比',
    killReason: '没有差异化，做出来也很难被选择',
  };
  return isValue ? worth : no;
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type,authorization',
      'access-control-allow-methods': 'POST,GET,OPTIONS',
    }).end();
    return;
  }
  if (req.url === '/api/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    res.end(JSON.stringify({ ok: true, hasKey: false, mock: true }));
    return;
  }
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const cors = { 'content-type': 'application/json', 'access-control-allow-origin': '*' };
    if (req.url !== '/api/idea/analyze') {
      res.writeHead(404, cors).end(JSON.stringify({ error: { code: 'not_found' } }));
      return;
    }
    let body = {};
    try { body = JSON.parse(raw || '{}'); } catch { /* ignore */ }
    res.writeHead(200, cors).end(JSON.stringify({
      ok: true,
      data: ideaFor(body.text || ''),
      usage: { prompt_tokens: 100, completion_tokens: 120 },
      model: 'mock',
    }));
  });
});

server.listen(PORT, () => console.log(JSON.stringify({ mock: true, port: PORT })));
