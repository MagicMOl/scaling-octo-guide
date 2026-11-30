/* 灵感判断的接口调用（浏览器侧）
   约定：
   - 默认打同源 /api/idea/analyze；可用 localStorage.zuoguo.apiBase 或 window.RL_IDEA_API_BASE 覆盖
   - 失败不抛异常，统一返回 { ok:false, error:{code,message} }，上层好降级
   - 只发送 text 与背景卡，不发任何身份信息 */
(function (global) {
  'use strict';

  function baseUrl() {
    try {
      var fromWin = global.RL_IDEA_API_BASE;
      if (fromWin) return String(fromWin).replace(/\/+$/, '');
      var fromLs = localStorage.getItem('zuoguo.apiBase');
      if (fromLs) return String(fromLs).replace(/\/+$/, '');
    } catch (e) {}
    return '';
  }

  function endpoint() {
    var b = baseUrl();
    return (b || '') + '/api/idea/analyze';
  }

  // 只传有值的背景字段
  function ctxPayload(ctx) {
    if (!ctx) return null;
    var out = {};
    if (ctx.doing) out.doing = ctx.doing;
    if (ctx.assets) out.assets = ctx.assets;
    if (ctx.hoursWeek) out.hoursWeek = Number(ctx.hoursWeek);
    if (ctx.direction) out.direction = ctx.direction;
    return Object.keys(out).length ? out : null;
  }

  function body(text, ctx) {
    var b = { text: String(text || '').slice(0, 300) };
    var c = ctxPayload(ctx);
    if (c) b.ctx = c;
    return b;
  }

  var VERDICT_TO_STATUS = { worth: 'worth', maybe: 'maybe', not_worth: 'not_worth' };
  function statusOf(verdict) {
    return VERDICT_TO_STATUS[verdict] || 'maybe';
  }

  function analyze(text, ctx, opts) {
    opts = opts || {};
    var url = opts.url || endpoint();
    var payload = body(text, ctx);
    return fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) {
          if (!res.ok || !json || json.ok !== true) {
            var err = (json && json.error) || {};
            return { ok: false, status: res.status, error: { code: err.code || 'http_' + res.status, message: err.message || '判断失败', details: err.details } };
          }
          return { ok: true, status: res.status, data: json.data, usage: json.usage, model: json.model };
        });
      })
      .catch(function (e) {
        return { ok: false, status: 0, error: { code: 'network', message: String(e && e.message || e) } };
      });
  }

  global.RL_IDEA_API = {
    baseUrl: baseUrl,
    endpoint: endpoint,
    body: body,
    ctxPayload: ctxPayload,
    statusOf: statusOf,
    analyze: analyze,
  };
})(typeof window !== 'undefined' ? window : globalThis);
