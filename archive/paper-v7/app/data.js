/* 浏览器端数据层：直连 Supabase REST（不引 SDK）
   约定与 server/db.mjs 一致：
     1. 每次请求都带登录 token，RLS 靠它生效
     2. 错误统一映射成 contracts/api.md 的 code
     3. 写操作可带幂等键，离线重放不产生重复 */
(function (root) {
  function cfg() {
    var url = (store.get('dipian.supabaseUrl') || '').replace(/\/+$/, '');
    var anon = store.get('dipian.supabaseAnon') || '';
    return { url: url, anon: anon, ready: Boolean(url && anon) };
  }

  async function token() {
    if (window.RL_AUTH && window.RL_AUTH.configReady()) {
      var t = await window.RL_AUTH.ensureToken();
      if (t) return t;
    }
    return store.get('dipian.token') || '';
  }

  function mapError(status, body) {
    var msg = (body && (body.message || body.hint || body.error_description)) || ('HTTP ' + status);
    var code = status === 401 ? 'unauthorized'
      : status === 403 ? 'forbidden'
      : status === 404 ? 'not_found'
      : status === 409 ? 'conflict'
      : status === 429 ? 'rate_limited'
      : status >= 500 ? 'upstream_error'
      : 'bad_request';
    var err = new Error(msg);
    err.code = code;
    err.status = status;
    return err;
  }

  async function request(path, opts) {
    var c = cfg();
    if (!c.ready) throw new Error('还没配置 Supabase 地址与 anon key。');
    var t = await token();
    if (!t) throw new Error('还没登录。');
    var o = opts || {};
    var res = await fetch(c.url + path, {
      method: o.method || 'GET',
      headers: Object.assign({
        apikey: c.anon,
        Authorization: 'Bearer ' + t,
        'Content-Type': 'application/json',
      }, o.headers || {}),
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
    });
    var text = await res.text();
    var data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    if (!res.ok) throw mapError(res.status, data);
    return data;
  }

  var enc = encodeURIComponent;

  // ---------- 读 ----------
  async function listBlocks(limit) {
    var rows = await request('/rest/v1/film_blocks?select=id,year,identity,city,line,position,updated_at&order=year.desc&limit=' + (limit || 100));
    return rows || [];
  }

  async function listRecords(blockId) {
    var rows = await request('/rest/v1/records?select=id,body,source,occurred_on,created_at&block_id=eq.' + enc(blockId) + '&deleted_at=is.null&order=created_at.asc&limit=200');
    return rows || [];
  }

  // 拿一份完整快照，供合并使用
  async function snapshot() {
    var blocks = await listBlocks();
    var out = [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      var recs = await listRecords(b.id);
      out.push({
        id: b.id,
        year: b.year,
        identity: b.identity || '',
        city: b.city || '',
        line: b.line || '',
        updatedAt: b.updated_at,
        records: recs.map(function (r) { return { body: r.body, source: r.source, createdAt: r.created_at, remoteId: r.id }; }),
      });
    }
    return { blocks: out };
  }

  // ---------- 写 ----------
  async function upsertBlock(year, fields, idempotencyKey) {
    if (!Number.isInteger(year) || year < 1900 || year > 2100) throw new Error('年份必须是 1900–2100 的整数');
    var rows = await request('/rest/v1/film_blocks?on_conflict=user_id,year', {
      method: 'POST',
      body: {
        year: year,
        identity: (fields && fields.identity) || null,
        city: (fields && fields.city) || null,
        line: (fields && fields.line) || null,
      },
      headers: Object.assign(
        { Prefer: 'resolution=merge-duplicates,return=representation' },
        idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      ),
    });
    return rows && rows[0];
  }

  async function addRecord(blockId, body, source, idempotencyKey) {
    var text = String(body || '').trim();
    if (!text || text.length > 500) throw new Error('记录内容需在 1–500 字之间');
    var rows = await request('/rest/v1/records', {
      method: 'POST',
      body: { block_id: blockId, body: text, source: source || 'manual' },
      headers: Object.assign(
        { Prefer: 'return=representation' },
        idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      ),
    });
    return rows && rows[0];
  }

  async function deleteRecord(id) {
    return request('/rest/v1/records?id=eq.' + enc(id), {
      method: 'PATCH',
      body: { deleted_at: new Date().toISOString() },
    });
  }

  async function saveAnalysis(payload, meta) {
    if (window.RL_MERGE == null) { /* 允许独立使用 */ }
    return request('/rest/v1/analyses', {
      method: 'POST',
      body: { payload: payload, model: (meta && meta.model) || null, ok: true },
      headers: { Prefer: 'return=minimal' },
    });
  }

  async function latestAnalysis() {
    var rows = await request('/rest/v1/analyses?select=id,payload,model,created_at&ok=eq.true&order=created_at.desc&limit=1');
    return (rows && rows[0]) || null;
  }

  async function todayCost() {
    var v = await request('/rest/v1/rpc/today_cost_cents', { method: 'POST', body: {} });
    return typeof v === 'number' ? v : Array.isArray(v) ? Number(v[0]) || 0 : 0;
  }

  // ---------- 导出与删除 ----------
  // 从 token 里取用户 id（RLS 用 auth.uid()，这里只用于过滤与展示）
  function userId(t) {
    try {
      var payload = JSON.parse(atob(String(t).split('.')[1] || ''));
      return payload.sub || '';
    } catch (e) { return ''; }
  }

  function download(filename, text) {
    var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // 导出该用户的全部数据（不含任何密钥）
  async function exportAll() {
    var c = cfg();
    var t = await token();
    if (!t) throw new Error('还没登录。');
    var uid = userId(t);
    var q = '&id=eq.' + enc(uid);
    var results = await Promise.all([
      request('/rest/v1/profiles?select=id,display_name,locale,created_at' + q),
      request('/rest/v1/film_blocks?select=*&order=year.asc'),
      request('/rest/v1/records?select=*&deleted_at=is.null&order=created_at.asc'),
      request('/rest/v1/projects?select=*&order=created_at.desc'),
      request('/rest/v1/orders?select=*&order=created_at.desc'),
      request('/rest/v1/analyses?select=id,payload,model,created_at&ok=eq.true&order=created_at.desc'),
    ]);
    var payload = {
      exported_at: new Date().toISOString(),
      source: c.url,
      profile: (results[0] && results[0][0]) || null,
      blocks: results[1] || [],
      records: results[2] || [],
      projects: results[3] || [],
      orders: results[4] || [],
      analyses: results[5] || [],
    };
    var stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    download('dipian-export-' + stamp + '.json', JSON.stringify(payload, null, 2));
    return {
      bytes: JSON.stringify(payload).length,
      counts: {
        blocks: payload.blocks.length,
        records: payload.records.length,
        projects: payload.projects.length,
        analyses: payload.analyses.length,
      },
    };
  }

  // 删除账号：打 deleted_at 标记，服务端 24 小时内物理删除
  async function deleteAccount() {
    var t = await token();
    if (!t) throw new Error('还没登录。');
    var uid = userId(t);
    if (!uid) throw new Error('拿不到用户 id，无法删除。');
    await request('/rest/v1/profiles?id=eq.' + enc(uid), {
      method: 'PATCH',
      body: { deleted_at: new Date().toISOString() },
      headers: { Prefer: 'return=minimal' },
    });
    var purgeAfter = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    return { uid: uid, purge_after: purgeAfter };
  }

  window.RL_DATA = {
    configReady: function () { return cfg().ready; },
    listBlocks: listBlocks,
    listRecords: listRecords,
    snapshot: snapshot,
    upsertBlock: upsertBlock,
    addRecord: addRecord,
    deleteRecord: deleteRecord,
    saveAnalysis: saveAnalysis,
    latestAnalysis: latestAnalysis,
    todayCost: todayCost,
    exportAll: exportAll,
    deleteAccount: deleteAccount,
    userId: userId,
  };
})(window);
