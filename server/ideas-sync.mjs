// 灵感云同步（服务端）：按 id 与 updatedAt 做「最后写入者胜」的合并
// 说明：当前为内存实现，用于打通客户端同步链路；接真实 Supabase 时替换本文件的存储部分即可
export function createIdeaSyncStore() {
  const byUser = new Map(); // userId -> Map(id -> item)

  function bucket(userId) {
    if (!byUser.has(userId)) byUser.set(userId, new Map());
    return byUser.get(userId);
  }

  function sanitize(item) {
    if (!item || typeof item !== 'object') return null;
    const id = String(item.id || '').slice(0, 64);
    const text = String(item.text || '').slice(0, 300);
    if (!id || !text) return null;
    const status = ['pending', 'worth', 'maybe', 'not_worth'].includes(item.status) ? item.status : 'pending';
    return {
      id,
      text,
      status,
      createdAt: Number(item.createdAt) || Date.now(),
      updatedAt: Number(item.updatedAt) || Number(item.createdAt) || Date.now(),
      analysis: item.analysis && typeof item.analysis === 'object' ? item.analysis : null,
    };
  }

  // 返回合并后的全量 + 本次被接受的条数
  function sync(userId, incoming) {
    const map = bucket(userId);
    const accepted = [];
    const rejected = [];
    const list = Array.isArray(incoming) ? incoming.slice(0, 200) : [];
    for (const raw of list) {
      const item = sanitize(raw);
      if (!item) { rejected.push(raw && raw.id); continue; }
      const cur = map.get(item.id);
      if (!cur || item.updatedAt >= cur.updatedAt) {
        map.set(item.id, item);
        accepted.push(item.id);
      } else {
        rejected.push(item.id);
      }
    }
    return { accepted, rejected, server: [...map.values()] };
  }

  function snapshot(userId) {
    return [...bucket(userId).values()];
  }

  function reset() { byUser.clear(); }

  return { sync, snapshot, reset };
}

export const ideaSyncStore = createIdeaSyncStore();
