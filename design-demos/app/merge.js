/* 首次登录的本地数据合并（纯函数，不碰网络与存储）
   规则：
     1. 年份块按 year 对齐；块字段取 updatedAt 较新的一方，缺失字段互相补齐
     2. 记录条目**全部保留**，按正文去重（忽略首尾空白与全半角差异）
     3. 永远不删数据：本地有、云端无 → 新建；云端有、本地无 → 不动
     4. 只产出「合并计划」，由调用方预览确认后再写入 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RL_MERGE = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // 正文归一化：去首尾空白、连续空白合一、全角转半角
  function norm(text) {
    return String(text == null ? '' : text)
      .replace(/[\uFF01-\uFF5E]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); })
      .replace(/\u3000/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function ts(v) {
    if (!v) return 0;
    var n = typeof v === 'number' ? v : Date.parse(v);
    return Number.isFinite(n) ? n : 0;
  }

  // 记录去重：同一正文只留一条，优先 manual，其次更早的 createdAt
  function dedupeRecords(list) {
    var byKey = new Map();
    var order = [];
    (list || []).forEach(function (r) {
      var body = typeof r === 'string' ? r : (r && r.body) || '';
      var key = norm(body);
      if (!key) return;
      var item = {
        body: typeof r === 'string' ? r : body,
        source: (r && r.source) || 'manual',
        createdAt: (r && (r.createdAt || r.created_at)) || '',
        localId: (r && r.localId) || null,
        remoteId: (r && r.remoteId) || null,
      };
      if (!byKey.has(key)) { byKey.set(key, item); order.push(key); return; }
      var prev = byKey.get(key);
      var betterSource = prev.source !== 'manual' && item.source === 'manual';
      var earlier = ts(item.createdAt) && (!ts(prev.createdAt) || ts(item.createdAt) < ts(prev.createdAt));
      if (betterSource || (!betterSource && prev.source !== 'manual' && earlier)) {
        byKey.set(key, Object.assign({}, prev, { source: item.source, createdAt: item.createdAt || prev.createdAt }));
      }
    });
    return order.map(function (k) { return byKey.get(k); });
  }

  // local / remote 形状：
  //   { blocks: [{ year, identity, city, line, updatedAt, records: [...] }] }
  function planMerge(local, remote) {
    var localBlocks = (local && local.blocks) || [];
    var remoteBlocks = (remote && remote.blocks) || [];

    var remoteByYear = new Map();
    remoteBlocks.forEach(function (b) { if (b && Number.isInteger(b.year)) remoteByYear.set(b.year, b); });

    var plan = [];
    var stats = { create: 0, update: 0, keep: 0, addRecords: 0, conflicts: 0 };

    localBlocks.forEach(function (lb) {
      if (!lb || !Number.isInteger(lb.year)) return;
      var rb = remoteByYear.get(lb.year);

      if (!rb) {
        var recs = dedupeRecords(lb.records || []);
        stats.create += 1;
        stats.addRecords += recs.length;
        plan.push({
          year: lb.year,
          action: 'create',
          fields: { identity: lb.identity || '', city: lb.city || '', line: lb.line || '' },
          addRecords: recs,
        });
        return;
      }

      // 块字段：取较新的一方，空字段用另一方补
      var localNewer = ts(lb.updatedAt) >= ts(rb.updatedAt);
      var pick = function (k) {
        var a = lb[k];
        var b = rb[k];
        if (localNewer) return a || b || '';
        return b || a || '';
      };
      var fields = { identity: pick('identity'), city: pick('city'), line: pick('line') };
      var changed = fields.identity !== (rb.identity || '')
        || fields.city !== (rb.city || '')
        || fields.line !== (rb.line || '');
      if (changed) stats.conflicts += 1;

      // 记录：两边并集去重，只把云端没有的挑出来
      var remoteKeys = new Set((rb.records || []).map(function (r) {
        return norm(typeof r === 'string' ? r : (r && r.body) || '');
      }));
      var merged = dedupeRecords((lb.records || []).map(function (r) {
        return typeof r === 'string' ? { body: r } : r;
      }));
      var toAdd = merged.filter(function (r) { return !remoteKeys.has(norm(r.body)); });

      stats.addRecords += toAdd.length;
      if (changed) stats.update += 1; else stats.keep += 1;

      plan.push({
        year: lb.year,
        action: changed ? 'update' : 'keep',
        fields: fields,
        addRecords: toAdd,
      });
    });

    // 云端有、本地没有的年份不动
    remoteBlocks.forEach(function (rb) {
      if (!rb || !Number.isInteger(rb.year)) return;
      var has = localBlocks.some(function (lb) { return lb && lb.year === rb.year; });
      if (!has) stats.keep += 1;
    });

    return { plan: plan, stats: stats };
  }

  // 预览文案：先告诉用户会写什么，再让他决定
  function describe(result) {
    var s = result.stats;
    var lines = [];
    if (s.create) lines.push('新建 ' + s.create + ' 个年份');
    if (s.update) lines.push('更新 ' + s.update + ' 个年份');
    if (s.addRecords) lines.push('补入 ' + s.addRecords + ' 条记录');
    if (!lines.length) lines.push('没有需要合并的内容');
    return lines.join('，');
  }

  return { planMerge: planMerge, dedupeRecords: dedupeRecords, describe: describe, _norm: norm };
});
