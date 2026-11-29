/* 离线写入队列
   规则：
     1. 队列落 localStorage，关掉页面也不丢
     2. 每条 op 带客户端生成的 id，重放时作为幂等键
     3. 上限 100 条，超了丢最旧的并返回提示（不静默丢）
     4. 重放按顺序，遇到网络错误就停（保序）；遇到 4xx 记为永久失败，不再重试 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RL_QUEUE = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var KEY = 'dipian.queue';
  var MAX = 100;

  function read() {
    try {
      var raw = JSON.parse(store.get(KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function write(list) {
    try { store.set(KEY, JSON.stringify(list)); } catch (e) { /* 存不下就只在内存 */ }
  }

  function makeId() {
    return 'op-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function push(op) {
    var list = read();
    var item = Object.assign({}, op, { id: (op && op.id) || makeId(), at: Date.now(), tries: 0, failed: null });
    // 同一个 id 不重复入队
    if (list.some(function (x) { return x.id === item.id; })) return { ok: true, duplicated: true, size: list.length };
    list.push(item);
    var dropped = 0;
    while (list.length > MAX) { list.shift(); dropped += 1; }
    write(list);
    return { ok: true, size: list.length, dropped: dropped };
  }

  function all() { return read(); }
  function size() { return read().length; }
  function clear() { write([]); }

  function remove(id) {
    var list = read().filter(function (x) { return x.id !== id; });
    write(list);
    return list.length;
  }

  function markFailed(id, code, message) {
    var list = read();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        list[i].failed = { code: code || 'failed', message: message || '' };
        list[i].tries = (list[i].tries || 0) + 1;
      }
    }
    write(list);
    return read();
  }

  // 可重试的错误只记次数，不能标记成永久失败，否则下次会被跳过
  function markRetry(id, code, message) {
    var list = read();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        list[i].tries = (list[i].tries || 0) + 1;
        list[i].lastError = { code: code || 'network', message: message || '' };
      }
    }
    write(list);
    return read();
  }

  // 重放：send(op) 返回 Promise，抛错则停止
  // 并发保护：online 事件可能连发多次，两次 flush 同时跑会把同一批记录发两遍
  var flushing = false;
  async function flush(send) {
    if (flushing) return { skipped: true, sent: 0, failed: 0, remaining: size(), stopped: 'busy' };
    flushing = true;
    try {
      return await doFlush(send);
    } finally {
      flushing = false;
    }
  }

  async function doFlush(send) {
    var result = { sent: 0, failed: 0, remaining: 0, stopped: null };
    var list = read();
    for (var i = 0; i < list.length; i++) {
      var op = list[i];
      if (op.failed) { result.failed += 1; continue; }
      try {
        await send(op);
        remove(op.id);
        result.sent += 1;
      } catch (err) {
        var code = err && err.code ? err.code : '';
        var status = err && err.status ? err.status : 0;
        // 4xx（除 429）视为永久失败：重试也没用
        if (status >= 400 && status < 500 && status !== 429) {
          markFailed(op.id, code || 'rejected', err && err.message);
          result.failed += 1;
          continue;
        }
        // 网络或 5xx：停下来，保序，下次再试（只记次数，不标永久失败）
        markRetry(op.id, code || 'network', err && err.message);
        result.stopped = code || 'network';
        break;
      }
    }
    result.remaining = size();
    return result;
  }

  return {
    push: push,
    all: all,
    size: size,
    clear: clear,
    remove: remove,
    markFailed: markFailed,
    markRetry: markRetry,
    flush: flush,
    MAX: MAX,
    _key: KEY,
  };
});
