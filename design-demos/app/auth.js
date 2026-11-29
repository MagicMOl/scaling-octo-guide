/* 认证：Supabase GoTrue 的极简客户端（零依赖）
   只做四件事：发登录链接、收跳转回来的 session、过期自动续期、退出。
   匿名登录需要项目里显式开启，未开启时调用会返回可读错误。 */
(function () {
  var SESSION_KEY = 'dipian.session';
  var listeners = [];

  function cfg() {
    var url = (store.get('dipian.supabaseUrl') || '').replace(/\/+$/, '');
    var anon = store.get('dipian.supabaseAnon') || '';
    return { url: url, anon: anon, ready: Boolean(url && anon) };
  }

  function emit() {
    listeners.forEach(function (cb) { try { cb(getSession()); } catch (e) {} });
  }

  function saveSession(s) {
    store.set(SESSION_KEY, JSON.stringify(s));
    store.set('dipian.token', s.access_token || '');
  }

  function clearSession() {
    store.set(SESSION_KEY, '');
    store.set('dipian.token', '');
  }

  // 从 URL hash 里取 session（magic link 回跳时 GoTrue 会把 token 放在 hash）
  function consumeRedirect() {
    var h = location.hash || '';
    if (h.indexOf('access_token=') < 0) return null;
    var p = {};
    h.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) p[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    if (!p.access_token) return null;
    var s = {
      access_token: p.access_token,
      refresh_token: p.refresh_token || '',
      expires_at: Number(p.expires_at) || Math.floor(Date.now() / 1000) + Number(p.expires_in || 3600),
    };
    saveSession(s);
    // 清掉 hash，避免刷新时重复解析、也不让 token 留在地址栏
    // 本地用 file:// 打开时 history.replaceState 会抛 SecurityError，退回改 hash
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) {
      try { location.hash = ''; } catch (e2) { /* 清不掉也不影响登录态 */ }
    }
    return s;
  }

  function getSession() {
    var raw = store.get(SESSION_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  function isExpired(s, skewSec) {
    if (!s || !s.access_token) return true;
    var now = Math.floor(Date.now() / 1000);
    return Number(s.expires_at || 0) - (skewSec || 60) <= now;
  }

  function authHeaders() {
    var c = cfg();
    return { apikey: c.anon, 'Content-Type': 'application/json' };
  }

  async function request(path, init) {
    var c = cfg();
    if (!c.ready) throw new Error('还没配置 Supabase 地址与 anon key。');
    var res = await fetch(c.url + path, Object.assign({ headers: Object.assign(authHeaders(), (init && init.headers) || {}) }, init || {}));
    var text = await res.text();
    var body = null;
    try { body = text ? JSON.parse(text) : null; } catch (e) { body = null; }
    if (!res.ok) {
      var msg = (body && (body.msg || body.error_description || body.message)) || ('HTTP ' + res.status);
      var err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return body;
  }

  // 发登录链接：用户点邮件里的链接回到本页
  async function sendMagicLink(email) {
    var to = String(email || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) throw new Error('邮箱格式不对。');
    await request('/auth/v1/otp', {
      method: 'POST',
      body: JSON.stringify({ email: to, create_user: true }),
    });
    return { sent: true, email: to };
  }

  // 匿名登录：项目未开启时 GoTrue 会返回 422/400
  async function signInAnonymously() {
    var body = await request('/auth/v1/signup', {
      method: 'POST',
      body: JSON.stringify({ data: {}, gotrue_meta_security: {} }),
    });
    if (!body || !body.access_token) throw new Error('匿名登录没有返回 token，检查项目是否开启匿名登录。');
    var s = {
      access_token: body.access_token,
      refresh_token: body.refresh_token || '',
      expires_at: Math.floor(Date.now() / 1000) + Number(body.expires_in || 3600),
      anonymous: true,
    };
    saveSession(s);
    emit();
    return s;
  }

  async function refresh() {
    var s = getSession();
    if (!s || !s.refresh_token) return null;
    var body = await request('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    if (!body || !body.access_token) return null;
    var next = {
      access_token: body.access_token,
      refresh_token: body.refresh_token || s.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + Number(body.expires_in || 3600),
      anonymous: Boolean(s.anonymous),
    };
    saveSession(next);
    emit();
    return next;
  }

  // 给业务方用：保证拿到一个未过期的 token
  async function ensureToken() {
    var s = getSession();
    if (s && !isExpired(s)) return s.access_token;
    if (s) {
      try {
        var r = await refresh();
        if (r) return r.access_token;
      } catch (e) { /* 续期失败就当作未登录 */ }
    }
    clearSession();
    return null;
  }

  async function logout() {
    var s = getSession();
    try {
      if (s && s.access_token) {
        await request('/auth/v1/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token } });
      }
    } catch (e) { /* 服务端失败也要清本地 */ }
    clearSession();
    emit();
  }

  function onChange(cb) { listeners.push(cb); return function () { listeners = listeners.filter(function (x) { return x !== cb; }); }; }

  function current() {
    var s = getSession();
    if (!s) return { signedIn: false };
    var expired = isExpired(s);
    var payload = {};
    try { payload = JSON.parse(atob(s.access_token.split('.')[1] || '')); } catch (e) { payload = {}; }
    return {
      signedIn: !expired,
      expired: expired,
      anonymous: Boolean(payload.is_anonymous || s.anonymous),
      email: payload.email || '',
      expiresAt: s.expires_at,
    };
  }

  window.RL_AUTH = {
    configReady: function () { return cfg().ready; },
    sendMagicLink: sendMagicLink,
    signInAnonymously: signInAnonymously,
    consumeRedirect: consumeRedirect,
    ensureToken: ensureToken,
    getSession: getSession,
    current: current,
    logout: logout,
    onChange: onChange,
  };

  // 页面加载时先把回跳的 session 收下
  consumeRedirect();
})();
