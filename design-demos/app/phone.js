/* 手机骨架与七屏逻辑（buildPhone 主体，后续按屏拆出） */
  /* ---------- 底片数据模型 + AI 调用 ---------- */
  const memStore = {};
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return memStore[k] || null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { memStore[k] = v; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { delete memStore[k]; } },
  };

  // 把用户补记的记录并回数据模型（下次打开还在）
  try {
    // ---------- 离线队列重放 ----------
  // 队列里的记录只带年份与正文；重放时先按年 upsert 块，拿到 id 再写记录
  async function flushQueue() {
    if (!window.RL_QUEUE || !window.RL_DATA || !window.RL_DATA.configReady()) return null;
    if (!navigator.onLine) return null;
    return window.RL_QUEUE.flush(async (op) => {
      if (op.type !== 'record') return;
      const block = await window.RL_DATA.upsertBlock(Number(op.year), {}, 'block-' + op.year);
      if (!block || !block.id) throw new Error('拿不到 block id');
      await window.RL_DATA.addRecord(block.id, op.body, op.source || 'manual', op.id);
    });
  }
  window.RL_SYNC = { flush: flushQueue, size: () => (window.RL_QUEUE ? window.RL_QUEUE.size() : 0) };
  window.addEventListener('online', () => { flushQueue(); });

  const savedLogs = JSON.parse(store.get('dipian.logs') || '{}');
    Object.keys(savedLogs).forEach((y) => {
      if (YEARS[y]) YEARS[y].logs = YEARS[y].logs.concat(savedLogs[y]);
    });
  } catch (e) { /* 忽略损坏数据 */ }

  // 数据模型 → 提示词用的结构化摘要
  // 底片结论 -> 立项页的带入条（跨手机统一刷新）
function syncMeOrder() {
  let o = null;
  try { o = JSON.parse(store.get('dipian.order') || 'null'); } catch (e) { o = null; }
  const delivered = o && (o.stage || 0) >= 4;
  document.querySelectorAll('#stage [data-order-em]').forEach((el) => {
    if (!o) { el.textContent = '未下单'; el.classList.remove('ok'); return; }
    el.textContent = '¥27,197 · ' + (delivered ? '已到货' : '运输中');
    el.classList.toggle('ok', delivered);
  });
}

function syncFromFilmAll(focus) {
  let c = null;
  try { c = JSON.parse(store.get('dipian.conclusion') || 'null'); } catch (e) { c = null; }
  document.querySelectorAll('#stage [data-fromfilm]').forEach((el) => {
    if (!c || (!c.strength && !c.openings)) { el.classList.remove('on'); return; }
    el.classList.add('on');
    const t = el.querySelector('[data-fromtext]');
    if (t) t.textContent = '你擅长的：' + (c.strength || '—') + '。可以打开的方向：' + (c.openings || '—') + '。';
  });
  if (focus) {
    const b = document.querySelector('#stage [data-fromfilm].on [data-fill]');
    if (b) b.focus();
  }
}

function filmSummary() {
  return Object.keys(YEARS).sort()
    .filter((y) => {
      const d = YEARS[y];
      return (d.logs && d.logs.length) || (d.skills && d.skills.length);
    })
    .map((y) => {
      const d = YEARS[y];
      return {
        年: y, 身份: d.sub, 在做: d.doing, 城市: d.city,
        一句话: d.line, 技能: (d.skills || []).map(([k, v]) => k + ' ' + v), 记录: d.logs || [],
      };
    });
}

// 新建一年：先只有空壳，等用户写下第一条记录
function createNextYear() {
  const keys = Object.keys(YEARS).filter((k) => /^\d+$/.test(k)).map(Number);
  const maxY = keys.length ? String(Math.max(...keys)) : '2026';
  const y = String(Number(maxY) + 1);
  if (!YEARS[y]) {
    const prev = (YEARS[maxY] && YEARS[maxY].sub) || '';
    const m = prev.match(/(\d+)/);
    const n = m ? Number(m[1]) + 1 : keys.length + 1;
    YEARS[y] = {
      sub: '第 ' + n + ' 年', doing: '还没写', city: '—',
      line: '还没写', skills: [], logs: [],
    };
  }
  return y;
}


  const AI_SYS = '你是一位资深的产品与职业顾问。只根据用户提供的「底片」数据判断，不要编造年份或事件。'
    + '输出严格的 JSON，结构见契约 v1：'
    + '{ "v": 1, "strength": "一句话，6–20 个汉字，说清他真正擅长什么，不用「具有」开头，不加句号", '
    + '"evidence": [{ "year": 2021, "event": "这一年发生的具体事，6–40 字，来自底片原文", "why": "不超过 12 字" }], '
    + '"openings": "一句话，6–20 个汉字，说清 AI 时代可以往哪打开", "confidence": 0.7 }。'
    + 'evidence 必须恰好 3 条，年份必须是底片里出现过的年份。不要输出多余文字，不要给价格。'
    + '【字数硬约束】strength 与 openings 各自不得超过 20 个汉字，超过即判定失败；'
    + '写完先数字数，超了就删到 20 字以内再输出。宁可短，不要长。';

  async function callJSON(system, user, temp) {
    const endpoint = store.get('dipian.endpoint');
    const model = store.get('dipian.model') || 'deepseek-chat';
    const t = typeof temp === 'number' ? temp : 0.6;

    // 首选：走自己的 BFF（Key 在服务端，前端拿不到）
    if (endpoint) {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ system, user, model, temperature: t }),
      });
      let j = null;
      try { j = await r.json(); } catch (e) { j = null; }
      if (!r.ok) {
        const msg = (j && j.error && j.error.message) || ('HTTP ' + r.status);
        throw new Error(msg);
      }
      if (!j || !j.data || typeof j.data !== 'object') throw new Error('BFF 返回格式不对。');
      return { data: j.data, usage: j.usage || null, model: j.model || model };
    }

    // 回退：直连（仅演示，Key 在浏览器本地）
    const key = store.get('dipian.apiKey');
    const body = {
      model,
      temperature: t,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    };
    const r = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      let detail = '';
      try { detail = (await r.text()).slice(0, 140); } catch (e) { detail = ''; }
      throw new Error('HTTP ' + r.status + (detail ? ' · ' + detail : ''));
    }
    const j = await r.json();
    const txt = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    let data;
    try { data = JSON.parse(txt); } catch (e) { throw new Error('返回不是合法 JSON：' + txt.slice(0, 100)); }
    return { data, usage: j.usage, model };
  }

  // 契约 v1 的 blocks：把底片摘要转成服务端认可的形状
  function toBlocks() {
    return filmSummary()
      .map((f) => ({
        year: Number(f.年),
        identity: f.身份 || '',
        city: f.城市 || '',
        line: f.一句话 || '',
        records: (f.记录 || []).slice(0, 20),
      }))
      .filter((b) => Number.isInteger(b.year));
  }

  function bffBase(endpoint) {
    return String(endpoint || '').replace(/\/api\/(chat|analyze)\/?$/, '');
  }

  // 首选：走 /api/analyze —— 服务端做契约校验、年份查重、记账与落库
  // 没有登录态时返回 null，由调用方退回旧链路
  async function analyzeViaBFF() {
    const endpoint = store.get('dipian.endpoint');
    if (!endpoint) return null;

    // 优先用认证模块拿一个未过期的 token（会自动续期）
    let token = '';
    if (window.RL_AUTH && window.RL_AUTH.configReady()) {
      token = (await window.RL_AUTH.ensureToken()) || '';
    }
    if (!token) token = store.get('dipian.token') || '';
    if (!token) return null;

    const blocks = toBlocks();
    if (!blocks.length) throw new Error('还没有可分析的年份，先在底片里补一条。');

    const r = await fetch(bffBase(endpoint) + '/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ blocks }),
    });
    let j = null;
    try { j = await r.json(); } catch (e) { j = null; }
    if (!r.ok) {
      const code = j && j.error && j.error.code;
      const msg = (j && j.error && j.error.message) || ('HTTP ' + r.status);
      const err = new Error(msg);
      err.code = code;
      throw err;
    }
    if (!j || !j.data) throw new Error('服务端没有返回结论。');
    return { data: j.data, usage: j.usage || null, model: 'deepseek-chat', persisted: j.persisted };
  }

  async function callAI() {
    const viaBff = await analyzeViaBFF();
    if (viaBff) return viaBff;
    // 回退：旧链路（直连或旧 chat 接口），结果未经服务端契约校验
    const legacy = await callJSON(AI_SYS, JSON.stringify(filmSummary()), 0.6);
    return Object.assign({}, legacy, { unchecked: true });
  }

  const PROJ_SYS = '你是资深产品负责人。根据用户的三个回答和底片摘要，给出两个差异明显的方案和一次评审。'
    + '只根据给定信息，不要编造数据。输出严格 JSON：'
    + '{"plans":[{"name":"不超过6字","desc":"一句话不超过24字","pros":"优点不超过12字","cons":"代价不超过12字"},{"name":"","desc":"","pros":"","cons":""}],'
    + '"recommended":0, "review":{"concept":0.0,"cost":0.0,"risk":0.0},'
    + '"verdict":"结论一句话，含周期与预算，不超过40字","keep":"保留什么","fix":"要改什么","risky":"风险是什么"}'
    + '。review 三项为 0–10 的一位小数；两个方案必须真的不同（一个是稳的、一个是快的或准的）。不要输出多余文字。';

  async function callProject(req, film) {
    return callJSON(PROJ_SYS, JSON.stringify({ 需求: req, 底片: film }), 0.5);
  }

  function buildPhone(cfg) {
    const wrap = document.createElement('div');    wrap.className = 'pwrap';
    wrap.style.left = cfg.x + 'px';
    wrap.style.top = cfg.y + 'px';
    wrap.style.transform = `scale(${SCALE})`;

    const phone = document.createElement('div');
    phone.className = 'phone';
    phone.innerHTML = `
      <div class="screen">
        <div class="sbar"><span>9:41</span>
          <div class="sicons">
            <div class="sig"><i style="height:4px"></i><i style="height:6px"></i><i style="height:9px"></i><i style="height:11px"></i></div>
            <div class="bat"><b></b></div>
          </div>
        </div>
        <div class="island"></div>
        <div class="content"></div>
        <div class="tabbar"></div>
        <div class="home"></div>
      </div>`;

    const content = phone.querySelector('.content');
    ['cover', 'idea', 'project', 'team', 'invest', 'tech', 'order', 'me'].forEach((k) => content.appendChild(document.getElementById('tpl-' + k).content.cloneNode(true)));

    const screen = phone.querySelector('.screen');
    const scr = content.querySelectorAll('.scr');
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    screen.appendChild(sheet);
    const isheet = document.createElement('div');
    isheet.className = 'sheet';
    screen.appendChild(isheet);
    const ys = document.createElement('div');
    ys.className = 'sheet ysheet';
    screen.appendChild(ys);
    const aisheet = document.createElement('div');
    aisheet.className = 'sheet aisheet';
    screen.appendChild(aisheet);

    const GROUP = { cover: 'cover', idea: 'idea', me: 'me', project: 'project', team: 'project', invest: 'project', tech: 'project', order: 'project' };
    const show = (name) => {
      scr.forEach((s) => s.classList.toggle('on', s.dataset.name === name));
      const active = GROUP[name] || name;
      phone.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === active));
      phone.querySelectorAll('.steps span').forEach((sp) => sp.classList.toggle('on', sp.dataset.step === name));
      sheet.classList.remove('on');
      isheet.classList.remove('on');
      ys.classList.remove('on');
      aisheet.classList.remove('on');
    };

    if (window.RL_IDEA_UI) window.RL_IDEA_UI.mount(phone);

    const tabbar = phone.querySelector('.tabbar');
    TABS.forEach((t) => {
      const b = document.createElement('div');
      b.className = 'tab';
      b.dataset.tab = t.key;
      b.textContent = t.label;
      b.addEventListener('click', () => show(t.key));
      tabbar.appendChild(b);
    });

    phone.querySelectorAll('.steps span').forEach((sp) => {
      sp.addEventListener('click', (ev) => { ev.stopPropagation(); show(sp.dataset.step); });
    });

    // 底片：点开某一年，看信息并补记录
    const openYear = (y, imgSrc) => {
        const d = YEARS[y];
        if (!d) return;
        const img = imgSrc ? { src: imgSrc } : null;
        ys.innerHTML = `<div class="yh">
            <div class="yimg">${img ? `<img src="${img.src}" alt="">` : '照片位'}</div>
            <div><b>${y}</b><span>${d.sub}</span></div>
            <button class="x">×</button>
          </div>
          <div class="yinfo">
            <div><span>在做</span>${d.doing}</div>
            <div><span>城市</span>${d.city}</div>
            <div><span>一句</span>${d.line}</div>
          </div>
          ${(d.skills && d.skills.length)
            ? `<div class="fl">这一年积累的</div>
          <div class="skills">${d.skills.map(([k, v]) => `<div class="s"><span>${k}</span><div class="track"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join('')}</div>`
            : ''}
          <div class="fl">这一年的记录</div>
          ${(d.logs && d.logs.length)
            ? `<div class="ylist">${d.logs.map((l) => `<div>${l}</div>`).join('')}</div>`
            : `<div class="empty"><b>这一年还没有记录</b><span>写下当时在做什么、卡在哪里。下次读底片时，这段会进到模型输入里。</span><button class="eadd">补一条</button></div>`}
          <div class="yfill"><input type="text" placeholder="记一句这一年的事…"><button>存</button></div>
          <button class="ygo">带着这一年去立项 →</button>`;
        ys.classList.add('on');
        ys.querySelector('.x').onclick = (ev) => { ev.stopPropagation(); ys.classList.remove('on'); };
        const input = ys.querySelector('.yfill input');
        const eadd = ys.querySelector('.eadd');
        if (eadd) eadd.onclick = (ev) => { ev.stopPropagation(); input.focus(); };
        ys.querySelector('.yfill button').onclick = (ev) => {
          ev.stopPropagation();
          const v = input.value.trim();
          if (!v) return;
          let list = ys.querySelector('.ylist');
          if (!list) {
            // 空态：第一次补记时，把空态换成列表
            const empty = ys.querySelector('.empty');
            list = document.createElement('div');
            list.className = 'ylist';
            if (empty) empty.replaceWith(list);
            else ys.insertBefore(list, input.parentElement);
          }
          const div = document.createElement('div');
          div.textContent = v;
          list.appendChild(div);
          input.value = '';
          // 存到本机，下次打开还在，也会进入 AI 的输入
          try {
            const saved = JSON.parse(store.get('dipian.logs') || '{}');
            saved[y] = (saved[y] || []).concat([v]);
            store.set('dipian.logs', JSON.stringify(saved));
            if (YEARS[y]) YEARS[y].logs.push(v);
          } catch (err) { /* 存不了就只在本次会话里 */ }

          // 云端：能写就写，写不了进离线队列
          const toCloud = async () => {
            if (!window.RL_DATA || !window.RL_DATA.configReady()) return;
            if (!navigator.onLine) { window.RL_QUEUE && window.RL_QUEUE.push({ type: 'record', year: Number(y), body: v, source: 'manual' }); return; }
            try {
              const block = await window.RL_DATA.upsertBlock(Number(y), {}, 'block-' + y);
              if (!block || !block.id) throw new Error('拿不到 block id');
              await window.RL_DATA.addRecord(block.id, v, 'manual', 'rec-' + Date.now());
            } catch (err) {
              // 网络或服务端出问题都进队列，恢复后重放
              window.RL_QUEUE && window.RL_QUEUE.push({ type: 'record', year: Number(y), body: v, source: 'manual' });
            }
          };
          toCloud();
        };
        ys.querySelector('.ygo').onclick = (ev) => { ev.stopPropagation(); ys.classList.remove('on'); show('project'); };
    };

    phone.querySelectorAll('.cell[data-year]').forEach((c) => {
      c.addEventListener('click', (e) => {
        e.stopPropagation();
        const im = c.querySelector('.ph img');
        openYear(c.dataset.year, im ? im.src : null);
      });
    });

    const addYearBtn = phone.querySelector('.addyear');
    if (addYearBtn) {
      addYearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openYear(createNextYear(), null);
      });
    }

    /* ---------- AI 读底片 ---------- */
    const aiBtn = phone.querySelector('.aibtn');
    const aiState = phone.querySelector('.aistate');
    const syncAI = () => {
      if (!aiState) return;
      const ep = store.get('dipian.endpoint');
      const k = store.get('dipian.apiKey');
      if (ep) {
        let host = ep;
        try { host = new URL(ep).host; } catch (e) { host = ep.slice(0, 22); }
        aiState.textContent = 'BFF · ' + host;
        aiState.classList.add('on');
      } else if (k) {
        aiState.textContent = '直连 · ' + (store.get('dipian.model') || 'deepseek-chat');
        aiState.classList.add('on');
      } else {
        aiState.textContent = '未连接 · 点这里设置';
        aiState.classList.remove('on');
      }
    };
    const closeAI = () => aisheet.classList.remove('on');
    const bindX = () => { const x = aisheet.querySelector('.x'); if (x) x.onclick = (e) => { e.stopPropagation(); closeAI(); }; };

    const renderDemo = () => {
      aisheet.innerHTML = `<div class="ai-hd"><b style="font-size: 15px;">AI 读完了十一年</b><button class="x">×</button></div>
        <div class="ai-lab">你擅长的</div>
        <div class="ai-big">把混乱收进秩序</div>
        <div><div class="ai-ev"><div>2021 · 用 42 个组件把混乱的界面收进秩序</div><div>2024 · 砍掉三个功能，留存 11% → 19%</div><div>2026 · 十周一个人上线，7 个真实用户</div></div></div>
        <div class="ai-lab">可以打开的</div>
        <div class="ai-big">用 AI 做决策，不做设计稿</div>
        <div class="ai-meta">演示结果 · 未调用 API</div>
        <div class="ai-actions"><button class="again">配置 Key 重新读</button></div>`;
      bindX();
      aisheet.querySelector('.again').onclick = (e) => { e.stopPropagation(); openKey(); };
      aisheet.classList.add('on');
    };

    const renderResult = ({ data, usage, model, persisted, unchecked }) => {
      const ev = Array.isArray(data.evidence) ? data.evidence : [];
      // 契约 v1：evidence 为 {year, event, why?} 对象；同时兼容旧的字符串写法
      const evHtml = ev.map((e) => {
        if (e && typeof e === 'object') {
          const why = e.why ? ` <i>${e.why}</i>` : '';
          return `<div>${e.year || ''} · ${e.event || ''}${why}</div>`;
        }
        return `<div>${e}</div>`;
      }).join('');
      const conf = typeof data.confidence === 'number' ? ` · 把握 ${Math.round(data.confidence * 100)}%` : '';
      const state = unchecked ? ' · 未经服务端校验' : (persisted === false ? ' · 未落库' : '');
      aisheet.innerHTML = `<div class="ai-hd"><b style="font-size: 15px;">AI 读完了十一年</b><button class="x">×</button></div>
        <div class="ai-lab">你擅长的</div>
        <div class="ai-big">${data.strength || '—'}</div>
        <div class="ai-ev">${evHtml}</div>
        <div class="ai-lab">可以打开的</div>
        <div class="ai-big">${data.openings || '—'}</div>
        <div class="ai-meta">${model} · 输入 ${(usage && usage.prompt_tokens) || '-'} / 输出 ${(usage && usage.completion_tokens) || '-'} tokens${conf}${state} · ${data.why || ''}</div>
        <div class="ai-actions"><button class="again">再读一次</button><button class="toinv">带着结论去立项 →</button></div>`;
      bindX();
      aisheet.querySelector('.again').onclick = (e) => { e.stopPropagation(); runAI(); };
      aisheet.querySelector('.toinv').onclick = (e) => {
        e.stopPropagation();
        store.set('dipian.conclusion', JSON.stringify({ strength: data.strength || '', openings: data.openings || '' }));
        closeAI();
        show('project');
        syncFromFilmAll(true);
      };
      aisheet.classList.add('on');
    };

    const renderError = (msg) => {
      aisheet.innerHTML = `<div class="ai-hd"><b style="font-size: 15px;">AI 没读成</b><button class="x">×</button></div>
        <div class="ai-err">${msg}</div>
        <div class="ai-actions"><button class="retry">重试</button><button class="demo">先用演示结果</button><button class="cfg">改 Key</button></div>`;
      bindX();
      aisheet.querySelector('.retry').onclick = (e) => { e.stopPropagation(); runAI(); };
      aisheet.querySelector('.demo').onclick = (e) => { e.stopPropagation(); renderDemo(); };
      aisheet.querySelector('.cfg').onclick = (e) => { e.stopPropagation(); openKey(); };
      aisheet.classList.add('on');
    };

    const runAI = async () => {
      aisheet.innerHTML = `<div class="ai-hd"><b style="font-size: 15px;">读底片</b><button class="x">×</button></div>
        <div class="ai-lab">你擅长的</div>
        <div class="skel skel-b" style="width: 70%;"></div>
        <div class="skel skel-l"></div>
        <div class="skel skel-l" style="width: 84%;"></div>
        <div class="skel skel-l" style="width: 60%;"></div>
        <div class="ai-lab" style="margin-top: 22px;">可以打开的</div>
        <div class="skel skel-b" style="width: 56%;"></div>
        <div class="ai-meta">正在读十一年的记录…</div>`;
      bindX();
      aisheet.classList.add('on');
      try {
        const res = await callAI();
        renderResult(res);
      } catch (err) {
        renderError(String(err && err.message ? err.message : err));
      }
    };

    const openKey = () => {
      aisheet.innerHTML = `<div class="ai-hd"><b style="font-size: 15px;">AI 连接设置</b><button class="x">×</button></div>
        <div class="ai-meta" style="margin-top: 10px;">推荐填服务地址（BFF）：Key 只在服务端，浏览器拿不到。留空则退回直连模式，Key 存在本机 localStorage，仅适合自己试。</div>
        <div class="ai-lab" style="margin-top: 14px;">服务地址</div>
        <input class="kinput ept" type="text" placeholder="http://localhost:8787/api/chat">
        <div class="ai-lab">直连 Key（可选）</div>
        <input class="kinput key" type="password" placeholder="sk-...">
        <select class="ksel"><option value="deepseek-chat">deepseek-chat</option><option value="deepseek-reasoner">deepseek-reasoner</option></select>
        <div class="ai-actions"><button class="ksave">保存</button><button class="kclear">清除</button></div>

        <div class="ai-lab" style="margin-top: 20px;">登录（走服务端校验需要）</div>
        <div class="ai-meta authstate"></div>
        <input class="kinput authmail" type="email" placeholder="你的邮箱，发登录链接">
        <div class="ai-actions"><button class="authsend">发登录链接</button><button class="authlogout">退出</button></div>

        <div class="ai-lab" style="margin-top: 20px;">把本机数据同步到云端</div>
        <div class="ai-meta syncstate">先登录，再点下面的按钮预览会写入什么</div>
        <div class="ai-actions"><button class="syncstart">预览合并</button></div>

        <div class="ai-lab" style="margin-top: 20px;">我的数据</div>
        <div class="ai-meta datastate">导出为 JSON，或删除账号（24 小时内清除）</div>
        <div class="ai-actions"><button class="exportbtn">导出数据</button><button class="delbtn">删除账号</button></div>

        <div class="ai-lab" style="margin-top: 20px;">从相册导入</div>
        <div class="ai-meta importstate">照片在本机解析，不上传</div>
        <input class="importfiles" type="file" accept="image/jpeg" multiple style="display:none">
        <div class="ai-actions"><button class="importpick">选择照片</button></div>

        <div class="ai-lab" style="margin-top: 16px;">从日历或简历导入</div>
        <div class="ai-meta importstate2">支持 .ics 日历、.txt / .md 简历文本</div>
        <input class="importdoc" type="file" accept=".ics,.txt,.md" style="display:none">
        <div class="ai-actions"><button class="importdocbtn">选择文件</button></div>`;
      bindX();
      const epInput = aisheet.querySelector('.ept');
      const keyInput = aisheet.querySelector('.key');
      const sel = aisheet.querySelector('.ksel');
      epInput.value = store.get('dipian.endpoint') || '';
      keyInput.value = store.get('dipian.apiKey') || '';
      sel.value = store.get('dipian.model') || 'deepseek-chat';
      aisheet.querySelector('.ksave').onclick = (e) => {
        e.stopPropagation();
        const ep = epInput.value.trim();
        const kk = keyInput.value.trim();
        if (ep) store.set('dipian.endpoint', ep); else store.del('dipian.endpoint');
        if (kk) store.set('dipian.apiKey', kk); else store.del('dipian.apiKey');
        store.set('dipian.model', sel.value);
        syncAI();
        closeAI();
      };
      aisheet.querySelector('.kclear').onclick = (e) => {
        e.stopPropagation();
        store.del('dipian.endpoint');
        store.del('dipian.apiKey');
        syncAI();
        closeAI();
      };

      // ---------- 登录区 ----------
      const authState = aisheet.querySelector('.authstate');
      const paintAuth = () => {
        if (!window.RL_AUTH) { authState.textContent = '认证模块未加载'; return; }
        const s = window.RL_AUTH.current();
        authState.textContent = s.signedIn
          ? (s.anonymous ? '已以匿名身份登录' : '已登录：' + (s.email || '已登录'))
          : (window.RL_AUTH.configReady() ? '未登录' : '未配置 Supabase 地址与 anon key');
      };
      paintAuth();
      aisheet.querySelector('.authsend').onclick = async (e) => {
        e.stopPropagation();
        if (!window.RL_AUTH) { authState.textContent = '认证模块未加载'; return; }
        const mail = aisheet.querySelector('.authmail').value.trim();
        authState.textContent = '正在发送…';
        try {
          await window.RL_AUTH.sendMagicLink(mail);
          authState.textContent = '已发送到 ' + mail + '，点邮件里的链接回到本页';
        } catch (err) {
          authState.textContent = '发送失败：' + (err && err.message ? err.message : err);
        }
      };
      aisheet.querySelector('.authlogout').onclick = async (e) => {
        e.stopPropagation();
        if (!window.RL_AUTH) return;
        await window.RL_AUTH.logout();
        paintAuth();
      };

      // ---------- 合并预览与写入 ----------
      const syncState = aisheet.querySelector('.syncstate');

      // 本地快照：当前底片 → 合并模块认识的形状
      const localSnapshot = () => ({
        blocks: filmSummary().map((f) => ({
          year: Number(f.年),
          identity: f.身份 || '',
          city: f.城市 || '',
          line: f.一句话 || '',
          updatedAt: new Date().toISOString(),
          records: (f.记录 || []).map((body) => ({ body, source: 'manual' })),
        })).filter((b) => Number.isInteger(b.year)),
      });

      const runSync = async () => {
        if (!window.RL_DATA || !window.RL_MERGE) { syncState.textContent = '数据层没加载'; return; }
        if (!window.RL_DATA.configReady()) { syncState.textContent = '还没配置 Supabase 地址与 anon key'; return; }
        syncState.textContent = '正在读取云端数据…';
        let remote;
        try {
          remote = await window.RL_DATA.snapshot();
        } catch (err) {
          syncState.textContent = '读取失败：' + (err.message || err);
          return;
        }
        const merged = window.RL_MERGE.planMerge(localSnapshot(), remote);
        const text = window.RL_MERGE.describe(merged);
        syncState.textContent = text;

        // 预览：列出前三个年份的动作，再让用户确认
        const preview = merged.plan.slice(0, 3).map((p) =>
          `${p.year} · ${{ create: '新建', update: '更新', keep: '不动' }[p.action]}${p.addRecords.length ? ' + ' + p.addRecords.length + ' 条记录' : ''}`,
        ).join('；');
        aisheet.querySelector('.syncstart').textContent = '确认写入';
        aisheet.querySelector('.syncstart').onclick = async (e2) => {
          e2.stopPropagation();
          syncState.textContent = '正在写入…';
          let blocks = 0; let records = 0; const fails = [];
          for (const item of merged.plan) {
            if (item.action === 'keep' && !item.addRecords.length) continue;
            try {
              const row = await window.RL_DATA.upsertBlock(item.year, item.fields, 'sync-' + item.year);
              blocks += 1;
              const blockId = row && row.id;
              if (blockId) {
                for (const rec of item.addRecords) {
                  await window.RL_DATA.addRecord(blockId, rec.body, rec.source || 'manual', 'sync-' + item.year + '-' + Math.random().toString(36).slice(2, 8));
                  records += 1;
                }
              }
            } catch (err) {
              fails.push(item.year + '：' + (err.message || err));
            }
          }
          syncState.textContent = fails.length
            ? `写入 ${blocks} 个年份、${records} 条记录，${fails.length} 个失败：` + fails.slice(0, 2).join('；')
            : `已写入 ${blocks} 个年份、${records} 条记录`;
          aisheet.querySelector('.syncstart').textContent = '再预览一次';
          aisheet.querySelector('.syncstart').onclick = (e3) => { e3.stopPropagation(); runSync(); };
        };
        if (preview) syncState.textContent += '（' + preview + '）';
      };

      aisheet.querySelector('.syncstart').onclick = (e) => { e.stopPropagation(); runSync(); };

      // ---------- 我的数据：导出与删除 ----------
      const dataState = aisheet.querySelector('.datastate');
      const exportBtn = aisheet.querySelector('.exportbtn');
      const delBtn = aisheet.querySelector('.delbtn');
      let delArmed = false;

      exportBtn.onclick = async (e) => {
        e.stopPropagation();
        if (!window.RL_DATA || !window.RL_DATA.configReady()) { dataState.textContent = '还没配置 Supabase'; return; }
        dataState.textContent = '正在导出…';
        try {
          const r = await window.RL_DATA.exportAll();
          const c = r.counts;
          dataState.textContent = `已导出 ${c.blocks} 个年份、${c.records} 条记录、${c.projects} 个项目（${Math.round(r.bytes / 1024)} KB）`;
        } catch (err) {
          dataState.textContent = '导出失败：' + (err && err.message ? err.message : err);
        }
      };

      // ---------- 导入：相册 / 日历 / 简历 ----------
      const importState = aisheet.querySelector('.importstate');
      const importInput = aisheet.querySelector('.importfiles');
      const importBtn = aisheet.querySelector('.importpick');
      const docState = aisheet.querySelector('.importstate2');
      const docInput = aisheet.querySelector('.importdoc');
      const docBtn = aisheet.querySelector('.importdocbtn');
      let pendingPlan = null;

      // 三个入口共用同一套「预览 → 确认 → 写本机」
      const applyPending = (stateEl, btn) => {
        const saved = JSON.parse(store.get('dipian.logs') || '{}');
        const ops = [];
        pendingPlan.groups.forEach((g) => {
          const rec = pendingPlan.recordsFor(g);
          saved[g.year] = (saved[g.year] || []).concat([rec]);
          ops.push({ type: 'record', year: Number(g.year), body: rec, source: pendingPlan.source || 'manual' });
        });
        store.set('dipian.logs', JSON.stringify(saved));

        // 同步到云端：能直连就直连，不能就排队（导入的内容换设备也要在）
        const pushToCloud = async () => {
          if (!window.RL_DATA || !window.RL_DATA.configReady()) return;
          if (!window.RL_QUEUE) return;
          const token = store.get('dipian.token') || '';
          // 断网或没登录：全部进队列，等网络/登录恢复后重放
          if (!navigator.onLine || !token) {
            ops.forEach((op) => window.RL_QUEUE.push(op));
            return;
          }
          for (const op of ops) {
            try {
              const block = await window.RL_DATA.upsertBlock(op.year, {}, 'block-' + op.year);
              if (!block || !block.id) throw new Error('拿不到 block id');
              await window.RL_DATA.addRecord(block.id, op.body, op.source, 'imp-' + op.year + '-' + Date.now());
            } catch (err) {
              window.RL_QUEUE.push(op);
            }
          }
        };
        pushToCloud();

        stateEl.textContent = '已写入 ' + pendingPlan.groups.length + ' 个年份，正在刷新…';
        setTimeout(() => location.reload(), 800);
      };

      const armPreview = (groups, recordsFor, describeFn, plan, stateEl, btn, source) => {
        pendingPlan = { groups: groups, recordsFor: recordsFor, source: source || 'manual' };
        stateEl.textContent = describeFn(plan) + '。确认就再点一次。';
        btn.textContent = '确认导入';
      };

      importBtn.onclick = (e) => {
        e.stopPropagation();
        if (pendingPlan) { applyPending(importState, importBtn); return; }
        importInput.click();
      };

      importInput.onchange = async () => {
        const files = Array.prototype.slice.call(importInput.files || []);
        if (!files.length) return;
        if (!window.RL_IMPORT) { importState.textContent = '导入模块没加载'; return; }
        importState.textContent = '正在读取照片时间…';
        try {
          const plan = await window.RL_IMPORT.planImport(files);
          if (!plan.groups.length) { importState.textContent = window.RL_IMPORT.describe(plan); return; }
          armPreview(plan.groups, window.RL_IMPORT.recordsFor, window.RL_IMPORT.describe, plan, importState, importBtn, 'import_photo');
        } catch (err) {
          importState.textContent = '读取失败：' + (err && err.message ? err.message : err);
        }
      };

      docBtn.onclick = (e) => {
        e.stopPropagation();
        if (pendingPlan) { applyPending(docState, docBtn); return; }
        docInput.click();
      };

      docInput.onchange = async () => {
        const file = (docInput.files || [])[0];
        if (!file) return;
        const isIcs = /\.ics$/i.test(file.name);
        docState.textContent = '正在解析 ' + file.name + '…';
        try {
          const text = await file.text();
          const mod = isIcs ? window.RL_IMPORT_ICS : window.RL_IMPORT_RESUME;
          if (!mod) { docState.textContent = '导入模块没加载'; return; }
          const items = isIcs ? mod.parseICS(text) : mod.parseResume(text);
          const groups = mod.groupByYear(items);
          const plan = { groups: groups, total: items.length };
          if (!groups.length) { docState.textContent = mod.describe(plan); return; }
          armPreview(groups, mod.recordsFor, mod.describe, plan, docState, docBtn, isIcs ? 'import_calendar' : 'import_resume');
        } catch (err) {
          docState.textContent = '解析失败：' + (err && err.message ? err.message : err);
        }
      };

      // 删除是两段式：第一次点只是「举起」，第二次才真的删
      delBtn.onclick = async (e) => {
        e.stopPropagation();
        if (!window.RL_DATA || !window.RL_DATA.configReady()) { dataState.textContent = '还没配置 Supabase'; return; }
        if (!delArmed) {
          delArmed = true;
          delBtn.textContent = '确认删除';
          dataState.textContent = '删除后 24 小时内清除全部数据，且无法恢复。要删就再点一次。';
          return;
        }
        dataState.textContent = '正在删除…';
        try {
          const r = await window.RL_DATA.deleteAccount();
          delBtn.disabled = true;
          delBtn.textContent = '已提交';
          dataState.textContent = '已提交删除，' + new Date(r.purge_after).toLocaleString() + ' 前清空。';
        } catch (err) {
          delArmed = false;
          delBtn.textContent = '删除账号';
          dataState.textContent = '删除失败：' + (err && err.message ? err.message : err);
        }
      };
      aisheet.classList.add('on');
    };

    if (aiBtn) {
      aiBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!store.get('dipian.endpoint') && !store.get('dipian.apiKey')) { openKey(); return; }
        runAI();
      });
      aiState.addEventListener('click', (e) => { e.stopPropagation(); openKey(); });
      syncAI();
    }

    /* ---------- 立项：可编辑需求 + AI 生成方案与评审 ---------- */
    const fillBtn = phone.querySelector('[data-fill]');
    if (fillBtn) {
      fillBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        let c = null;
        try { c = JSON.parse(store.get('dipian.conclusion') || 'null'); } catch (err) { c = null; }
        if (!c || !c.openings) return;
        const what = phone.querySelector('.rq[data-k="what"]');
        if (what) {
          what.value = c.openings;
          const cur = {};
          rqInputs.forEach((i) => { cur[i.dataset.k] = i.value; });
          store.set('dipian.req', JSON.stringify(cur));
          what.focus();
        }
      });
    }

    syncFromFilmAll();
    syncMeOrder();

    const REQ_DEFAULT = {
      what: '把手机里的旅行照，自动排成一本能打印的小册子',
      who: '一年旅行 ≥3 次、懒得修图的人',
      when: '10 周内看到第一个能寄出去的版本',
    };
    const rqInputs = phone.querySelectorAll('.rq');
    let savedReq = {};
    try { savedReq = JSON.parse(store.get('dipian.req') || '{}'); } catch (e) { savedReq = {}; }
    rqInputs.forEach((inp) => {
      const k = inp.dataset.k;
      inp.value = savedReq[k] || REQ_DEFAULT[k] || '';
      inp.placeholder = REQ_DEFAULT[k] || '';
      inp.addEventListener('change', () => {
        const cur = {};
        rqInputs.forEach((i) => { cur[i.dataset.k] = i.value; });
        store.set('dipian.req', JSON.stringify(cur));
      });
    });

    const genBtn = phone.querySelector('.genbtn');
    const solEl = phone.querySelector('[data-sol]');
    const revEl = phone.querySelector('[data-rev]');
    const verdictEl = phone.querySelector('[data-verdict]');
    const rev2El = phone.querySelector('[data-rev2]');
    const gmsg = phone.querySelector('[data-gmsg]');

    const renderProject = (d) => {
      const plans = Array.isArray(d.plans) ? d.plans.slice(0, 2) : [];
      if (plans.length === 2 && solEl) {
        solEl.innerHTML = plans.map((p, i) => {
          const rec = i === Number(d.recommended);
          return `<div class="card2 ${rec ? 'rec' : ''}">${rec ? '<div class="tag">推荐</div>' : ''}`
            + `<div class="t">${i === 0 ? 'A ' : 'B '}${p.name || ''}</div>`
            + `<div class="d">${p.desc || ''}</div>`
            + `<div class="pm">${[p.pros, p.cons].filter(Boolean).join(' · ')}</div></div>`;
        }).join('');
      }
      const r = d.review || {};
      const n = (v) => (typeof v === 'number' && isFinite(v) ? v.toFixed(1) : '—');
      if (revEl) {
        revEl.innerHTML = `<div><b>${n(r.concept)}</b><span>概念</span></div>`
          + `<div><b>${n(r.cost)}</b><span>成本</span></div>`
          + `<div><b class="risk">${n(r.risk)}</b><span>风险</span></div>`;
      }
      if (d.verdict && verdictEl) verdictEl.textContent = '结论：' + d.verdict;
      const rows = [['保留', d.keep], ['要改', d.fix], ['风险', d.risky]].filter((x) => x[1]);
      if (rows.length && rev2El) {
        rev2El.innerHTML = rows.map(([k, v]) => `<div><span>${k}</span>${v}</div>`).join('');
      }
    };

    if (genBtn) {
      genBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!store.get('dipian.endpoint') && !store.get('dipian.apiKey')) {
          gmsg.textContent = '先在底片页配置服务地址或 Key，再回来生成。';
          return;
        }
        const reqData = {};
        rqInputs.forEach((i) => { reqData[i.dataset.k] = i.value.trim(); });
        store.set('dipian.req', JSON.stringify(reqData));
        genBtn.disabled = true;
        const oldLabel = genBtn.textContent;
        genBtn.textContent = '生成中…';
        gmsg.textContent = '';
        try {
          const { data } = await callProject(reqData, filmSummary());
          renderProject(data);
          gmsg.textContent = '';
        } catch (err) {
          gmsg.textContent = '生成失败：' + String(err && err.message ? err.message : err);
        } finally {
          genBtn.disabled = false;
          genBtn.textContent = oldLabel;
        }
      });
    }

    phone.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', (e) => { e.stopPropagation(); show(el.dataset.go); });
    });

    /* ---------- 下单后的物流追踪 ---------- */
    const orderScr = phone.querySelector('.scr[data-name="order"]');
    if (orderScr) {
      const orderBox = orderScr.querySelector('.order');
      const trackBox = orderScr.querySelector('[data-track]');
      const confirmBtn = orderScr.querySelector('.confirm');
      const TNO = 'SF1234567890';
      const NODES = [
        ['已下单', '11 / 20 10:12'],
        ['已发货 · 顺丰速运', '11 / 20 18:40'],
        ['运输中 · 已到达上海转运中心', '11 / 21 07:05'],
        ['派送中', '11 / 21 13:40'],
        ['已签收', '11 / 21 14:12'],
      ];
      const readOrder = () => {
        try { return JSON.parse(store.get('dipian.order') || 'null'); } catch (e) { return null; }
      };
      const STATUS = ['已下单', '已发货', '运输中', '派送中', '已签收'];
      const renderTrack = () => {
        if (!trackBox) return;
        const o = readOrder();
        if (!o) return;
        const stage = Math.min(o.stage || 0, NODES.length - 1);
        const done = stage >= NODES.length - 1;
        trackBox.innerHTML = `<div class="theader">
            <div class="tstatus"><b>${STATUS[stage]}</b></div>
            <span class="stamp">${done ? '已到货' : '已冲洗'}</span>
          </div>
          <span class="tno">${TNO} · 顺丰速运</span>
          <div class="tl">${NODES.map(([t, s], i) => {
            const k = i < stage ? 'done' : (i === stage ? 'on' : 'wait');
            return `<div class="n ${k}"><b>${t}</b><span>${s}</span></div>`;
          }).join('')}</div>
          <div class="tact">
            <button class="copy">复制单号</button>
            ${done ? '<button class="back">去「我」</button>' : '<button class="next">推进到下一节点</button>'}
          </div>
          <div class="tnote">${done
            ? '已签收，订单记为「已到货」，保修与发票在「我」里。'
            : '演示用：点「推进到下一节点」可以让物流往前走一步；签收后自动回到「我」页。'}</div>`;
        const copyBtn = trackBox.querySelector('.copy');
        copyBtn.onclick = async (e) => {
          e.stopPropagation();
          try {
            await navigator.clipboard.writeText(TNO);
            copyBtn.textContent = '已复制';
          } catch (err) { copyBtn.textContent = TNO; }
        };
        const backBtn = trackBox.querySelector('.back');
        if (backBtn) backBtn.onclick = (e) => { e.stopPropagation(); show('me'); syncMeOrder(); };
        const nextBtn = trackBox.querySelector('.next');
        if (nextBtn) {
          nextBtn.onclick = (e) => {
            e.stopPropagation();
            const cur = readOrder();
            if (!cur) return;
            const ns = Math.min((cur.stage || 0) + 1, NODES.length - 1);
            store.set('dipian.order', JSON.stringify({ ...cur, stage: ns }));
            const h1n = orderScr.querySelector('.h1');
            if (h1n) h1n.textContent = ns >= NODES.length - 1 ? '已签收，冲洗完了。' : '已下单，正在路上。';
            renderTrack();
            syncMeOrder();
            if (ns >= NODES.length - 1) {
              // 签收：停一下让人看到最后一个节点亮起，再自动切到「我」
              setTimeout(() => { show('me'); syncMeOrder(); }, 1400);
            }
          };
        }
      };
      const applyOrderState = () => {
        const h1 = orderScr.querySelector('.h1');
        const o = readOrder();
        if (o) {
          orderBox.classList.add('tracked');
          if (h1) h1.textContent = (o.stage || 0) >= NODES.length - 1 ? '已签收，冲洗完了。' : '已下单，正在路上。';
          renderTrack();
        } else {
          orderBox.classList.remove('tracked');
          if (h1) h1.textContent = '确认清单';
        }
      };
      if (confirmBtn) {
        confirmBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          store.set('dipian.order', JSON.stringify({ no: TNO, carrier: '顺丰速运', at: Date.now(), stage: 2 }));
          applyOrderState();
          syncMeOrder();
        });
      }
      applyOrderState();
    }

    show(cfg.initial);

    // 团队成员详情
    phone.querySelectorAll('[data-mem]').forEach((n) => {
      n.addEventListener('click', (e) => {
        e.stopPropagation();
        const m = TEAM[n.dataset.mem];
        if (!m) return;
        const face = m.ai
          ? `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#2B5C86"/><circle cx="32" cy="32" r="14" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="32" cy="32" r="4" fill="#fff"/><path d="M32 8v10M32 46v10M8 32h10M46 32h10" stroke="#fff" stroke-width="1.2" opacity=".65"/></svg>`
          : `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="#1B1711"/><circle cx="32" cy="24" r="11" fill="#EFE8D8"/><path d="M11 64c0-12 9-19 21-19s21 7 21 19z" fill="#EFE8D8"/></svg>`;
        sheet.innerHTML = `<div class="pf">
            <div class="pf-img">${face}</div>
            <div class="pf-t"><b>${m.name}</b><i>${m.role}</i><div class="pm">${m.foot}</div></div>
            <button class="x">×</button>
          </div>
          <div class="ds">${m.desc}</div>
          <div class="skills">${m.skills.map(([k, v]) => `<div class="s"><span>${k}</span><div class="track"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join('')}</div>
          <div class="fl">个人底片</div>
          <div class="strip">${m.film.map(([y, l]) => `<div class="mf ${m.ai ? 'ai' : ''}"><b>${y}</b><span>${l}</span></div>`).join('')}</div>
          <div class="tags"><span>远程协作</span><span>按周</span><span>两周一次评审</span></div>`;
        sheet.classList.add('on');
        sheet.querySelector('.x').addEventListener('click', (ev) => { ev.stopPropagation(); sheet.classList.remove('on'); });
      });
    });

    // 商家比价
    const sumEl = phone.querySelector('.sum2');
    const recalc = () => {
      let total = 0;
      phone.querySelectorAll('.item2').forEach((it) => {
        const p = it.querySelector('.shop.on');
        if (p) total += Number(p.dataset.price);
      });
      if (sumEl) sumEl.textContent = '¥' + total.toLocaleString('en-US');
    };
    phone.querySelectorAll('.item2').forEach((it) => {
      it.querySelectorAll('.shop').forEach((sh) => {
        sh.addEventListener('click', (e) => {
          e.stopPropagation();
          it.querySelectorAll('.shop').forEach((x) => x.classList.remove('on'));
          sh.classList.add('on');
          const priceEl = it.querySelector('.price');
          if (priceEl) priceEl.textContent = '¥' + Number(sh.dataset.price).toLocaleString('en-US');
          recalc();
        });
      });
    });
    recalc();

    // 投资信息展示（不做资金流）
    let amt = 5;
    const invBtn = phone.querySelector('.invbtn');
    const cks = phone.querySelectorAll('.ck');
    cks.forEach((c) => c.addEventListener('click', (e) => {
      e.stopPropagation();
      c.classList.toggle('on');
      const ok = [...cks].every((x) => x.classList.contains('on'));
      if (invBtn) {
        invBtn.disabled = !ok;
        invBtn.classList.toggle('off', !ok);
      }
    }));
    if (invBtn) {
      invBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        isheet.innerHTML = `<div class="hd"><div><b>投资信息</b><i style="font-style: normal; font-size: 9.5px; color: #8A7E62;">天使轮 · 投前估值 ¥450 万</i></div><button class="x">×</button></div>
          <div class="iamt"><div data-amt="3">¥3 万</div><div data-amt="5" class="on">¥5 万</div><div data-amt="10">¥10 万</div></div>
          <div class="inote">团队跟投上限 5 万；外部投资人需做合格投资者认证，10 万起投。锁定期 6 个月，3 年内可按 1.5 倍回购。以上为信息展示，不构成投资建议。</div>
          <button class="invbtn" style="margin-top: 18px;">了解投资信息 <span class="sel">¥5 万</span></button>`;
        isheet.classList.add('on');
        isheet.querySelector('.x').addEventListener('click', (ev) => { ev.stopPropagation(); isheet.classList.remove('on'); });
        isheet.querySelectorAll('.iamt div').forEach((d) => {
          d.addEventListener('click', () => {
            isheet.querySelectorAll('.iamt div').forEach((x) => x.classList.remove('on'));
            d.classList.add('on');
            amt = Number(d.dataset.amt);
            isheet.querySelector('.invbtn .sel').textContent = '¥' + amt + ' 万';
          });
        });
        isheet.querySelector('.invbtn').addEventListener('click', (ev) => {
          ev.stopPropagation();
          const list = phone.querySelector('.plist');
          if (list) {
            const row = document.createElement('div');
            row.className = 'pl';
            row.innerHTML = `<span class="who">你<i>团队跟投</i></span><span class="mo">¥${amt} 万</span><em>待签约</em>`;
            list.appendChild(row);
          }
          const now = 32 + amt;
          const pct = Math.min(100, Math.round(now / 50 * 100));
          const amtEl = phone.querySelector('.amt');
          const pctEl = phone.querySelector('.pct');
          const barEl = phone.querySelector('.prog .track i');
          if (amtEl) amtEl.textContent = '¥' + now + ' 万';
          if (pctEl) pctEl.textContent = pct + '%';
          if (barEl) barEl.style.width = pct + '%';
          const h1 = phone.querySelector('.inv .h1');
          if (h1) h1.innerHTML = '天使轮 50 万，<br>还差 ' + Math.max(0, 50 - now) + ' 万。';
          isheet.classList.remove('on');
        });
      });
    }

    wrap.appendChild(phone);
    return wrap;
  }

  PHONES.forEach((cfg) => {
    stage.appendChild(buildPhone(cfg));
    const label = document.createElement('div');
    label.className = 'plabel';
    label.textContent = cfg.label;
    label.style.left = cfg.x + 'px';
    label.style.top = (cfg.y + 876 * SCALE + 12) + 'px';
    stage.appendChild(label);
  });

  document.querySelectorAll('#road').forEach(buildRoad);
  tearAll(document);

  /* 按窗口缩放整块版心：任何预览尺寸都能看到完整的六台手机 */
  function fitBoard() {
    const s = Math.min(window.innerWidth / 1800, window.innerHeight / 1000, 1);
    const b = document.getElementById('board');
    if (b) b.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  }
  window.addEventListener('resize', fitBoard);
  fitBoard();
