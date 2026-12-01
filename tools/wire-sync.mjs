// 接入 /api/ideas/sync 路由与前端同步开关
import fs from 'node:fs';

// ---------- 1 服务端路由 ----------
const sFile = 'server/node-server.mjs';
let s = fs.readFileSync(sFile, 'utf8');

if (!s.includes('ideas-sync.mjs')) {
  s = s.replace("import { demoPriceProvider } from './prices.mjs';",
    "import { demoPriceProvider } from './prices.mjs';\nimport { ideaSyncStore } from './ideas-sync.mjs';");
}

if (!s.includes("/api/ideas/sync")) {
  // 在 idea 分支之前插入同步路由（同步接口不走模型，不校验 Key）
  s = s.replace(
    '  // ---------- /api/idea/analyze ----------',
    `  // ---------- /api/ideas/sync ----------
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

  // ---------- /api/idea/analyze ----------`
  );
  // 允许该路由通过前置检查
  s = s.replace(
    "  const isIdea = route === '/api/idea/analyze';",
    "  const isIdea = route === '/api/idea/analyze';\n  const isIdeaSync = route === '/api/ideas/sync';"
  );
  s = s.replace(
    "  if (route !== '/api/chat' && !isAnalyze && !isMatch && !isPick && !isIdea) {",
    "  if (route !== '/api/chat' && !isAnalyze && !isMatch && !isPick && !isIdea && !isIdeaSync) {"
  );
}
fs.writeFileSync(sFile, s, 'utf8');

// ---------- 2 外壳引入 sync.js ----------
const shell = 'design-demos/dir-1-v7.html';
let h = fs.readFileSync(shell, 'utf8');
if (!h.includes('sync.js')) {
  h = h.replace('<script src="app/idea-ui.js"></script>', '<script src="app/idea-ui.js"></script>\n<script src="app/sync.js"></script>');
  fs.writeFileSync(shell, h, 'utf8');
}

console.log(JSON.stringify({
  route: fs.readFileSync(sFile, 'utf8').includes("/api/ideas/sync"),
  store: fs.readFileSync(sFile, 'utf8').includes('ideaSyncStore'),
  script: fs.readFileSync(shell, 'utf8').includes('sync.js'),
}, null, 1));
