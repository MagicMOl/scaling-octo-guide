(function () {
  var store = window.RL_IDEA_STORE;
  var api = window.RL_IDEA_API;
  var views = {
    list: document.getElementById('view-list'),
    detail: document.getElementById('view-detail'),
    privacy: document.getElementById('view-privacy'),
    ctx: document.getElementById('view-ctx'),
  };
  var current = null;
  var phoneEl = document.getElementById('phone');

  function show(name) {
    Object.keys(views).forEach(function (k) { views[k].classList.toggle('on', k === name); });
    phoneEl.classList.toggle('detail-mode', name === 'detail');
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function statusLabel(s) {
    return { pending: '待判断', worth: '值得做', maybe: '放一放', not_worth: '不值得' }[s] || '待判断';
  }
  function ago(ts) {
    var d = Math.floor((Date.now() - ts) / 86400000);
    if (d <= 0) return '今天';
    if (d === 1) return '昨天';
    if (d < 7) return d + ' 天前';
    if (d < 30) return Math.floor(d / 7) + ' 周前';
    return Math.floor(d / 30) + ' 个月前';
  }

  // ---------- 列表 ----------
  function renderList(items) {
    var box = document.getElementById('ideaList');
    if (!items.length) {
      box.innerHTML = '<div class="idea" style="text-align:center;color:var(--ter);font-size:12px;padding:28px 16px">还没有灵感，点上面记一条</div>';
    } else {
      box.innerHTML = items.map(function (it) {
        var dot = it.status === 'worth' ? 'worth' : '';
        var note = it.status === 'pending' ? '' : (it.analysis && it.analysis.demo ? ' · 演示' : '');
        return '<div class="idea" data-id="' + it.id + '">'
          + '<div class="txt">' + esc(it.text) + '</div>'
          + '<div class="meta"><i class="dot ' + dot + '"></i>' + ago(it.createdAt) + ' · ' + statusLabel(it.status) + note + '</div>'
          + '</div>';
      }).join('');
    }
    var pending = items.filter(function (x) { return x.status === 'pending'; }).length;
    var worth = items.filter(function (x) { return x.status === 'worth'; }).length;
    var park = items.filter(function (x) { return x.status === 'maybe'; }).length;
    document.querySelector('#view-list .sub').textContent = pending + ' 条待判断 · 想法只存在这台手机';
    var chips = document.querySelectorAll('.chip');
    if (chips[0]) chips[0].textContent = '待判断 ' + pending;
    if (chips[1]) chips[1].textContent = '值得做 ' + worth;
    if (chips[2]) chips[2].textContent = '放一放 ' + park;
  }

  function refresh() {
    return store.listIdeas().then(renderList);
  }

  // ---------- 详情 ----------
  var VERDICT_TEXT = {
    worth: ['值得做', '人群与痛点都具体，可以做'],
    maybe: ['放一放', '痛点真实，但差异还没说清'],
    not_worth: ['不值得', '红海无差异，或无法验证'],
    pending: ['待判断', '点「现在就判断」看结论'],
  };

  function setText(id, v) {
    var el = document.getElementById(id);
    if (el) el.textContent = v == null ? '' : String(v);
  }

  function renderDetail(item) {
    current = item;
    var a = item.analysis && item.analysis.verdict ? item.analysis : null;
    var status = a ? api.statusOf(a.verdict) : 'pending';
    var pair = VERDICT_TEXT[status] || VERDICT_TEXT.pending;

    setText('idea-title', item.text);
    setText('vText', pair[0]);
    setText('vHead', (a && a.headline) || pair[1]);
    document.getElementById('verdictCard').classList.toggle('maybe', status !== 'worth');

    if (a) {
      setText('dValue', a.valuePoint);
      setText('sNeed', a.scores && a.scores.need);
      setText('sDiff', a.scores && a.scores.diff);
      setText('sDoable', a.scores && a.scores.doable);
      setText('dMissing', a.missing);
      setText('dNext', a.nextStep);

      var evid = document.getElementById('dEvid');
      evid.innerHTML = (a.evidence || []).map(function (e, i) {
        return '<div><i>' + (i + 1) + '</i><span>' + esc(e.text) + '</span></div>';
      }).join('');

      var killWrap = document.getElementById('dKillWrap');
      if (a.killReason) {
        killWrap.style.display = '';
        setText('dKill', a.killReason);
      } else {
        killWrap.style.display = 'none';
      }
    } else {
      setText('dValue', '还没有判断。点「现在就判断」，几秒后出结论。');
      setText('sNeed', '–'); setText('sDiff', '–'); setText('sDoable', '–');
      setText('dMissing', '–'); setText('dNext', '–');
      document.getElementById('dEvid').innerHTML = '<div><i>1</i><span>判断后这里会列出依据</span></div>';
      document.getElementById('dKillWrap').style.display = 'none';
    }
    renderRejudge(item, a);
    show('detail');
  }

  // 需要重判的情况：还没判断，或上次是失败的演示结论
  function renderRejudge(item, analysis) {
    var btn = document.getElementById('rejudgeBtn');
    if (!btn) return;
    var need = !analysis || analysis.demo === true;
    btn.style.display = need ? '' : 'none';
    btn.disabled = false;
    btn.textContent = analysis && analysis.demo ? '重新判断（上次没连上）' : '马上判断';
  }

  // ---------- 事件 ----------
  document.getElementById('ideaList').addEventListener('click', function (e) {
    var card = e.target.closest('.idea');
    if (!card || !card.dataset.id) return;
    store.getIdea(card.dataset.id).then(function (it) { if (it) renderDetail(it); });
  });
  document.getElementById('backBtn').onclick = function () { show('list'); };
  document.getElementById('backBtn2').onclick = function () { show('list'); };
  document.getElementById('backBtn3').onclick = function () { show('list'); };
  document.getElementById('toPrivacy').onclick = function () { show('privacy'); refreshPrivacy(); };

  // 记录浮层
  var composer = document.getElementById('composer');
  document.getElementById('openComposer').onclick = function () {
    composer.classList.add('on');
    setTimeout(function () { document.getElementById('composerText').focus(); }, 260);
  };
  composer.addEventListener('click', function (e) {
    if (e.target === composer) composer.classList.remove('on');
  });

  // 落点动效
  function playDrop(minMs) {
    var dots = document.getElementById('dots');
    var ring = document.getElementById('ring');
    var analyzing = document.getElementById('analyzing');
    dots.innerHTML = '';
    dots.classList.add('on');
    analyzing.classList.add('on');
    for (var i = 0; i < 9; i++) {
      var d = document.createElement('i');
      var a = (Math.PI * 2 * i) / 9;
      var r = 130 + (i % 3) * 26;
      d.style.left = 'calc(50% + ' + Math.cos(a) * r + 'px)';
      d.style.top = 'calc(46% + ' + Math.sin(a) * r + 'px)';
      dots.appendChild(d);
      (function (el, delay, ang, radius) {
        el.animate(
          [
            { opacity: 0, transform: 'scale(.6)' },
            { opacity: 1, transform: 'scale(1)', offset: .25 },
            { opacity: 0, transform: 'translate(' + (-Math.cos(ang) * radius) + 'px,' + (-Math.sin(ang) * radius) + 'px) scale(.4)' }
          ],
          { duration: 620, delay: delay, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }
        );
      })(d, i * 22, a, r);
    }
    ring.classList.add('on');
    return new Promise(function (resolve) {
      setTimeout(function () {
        dots.classList.remove('on');
        ring.classList.remove('on');
        analyzing.classList.remove('on');
        resolve();
        // 实际等待时间由调用方控制，这里只保证最短 1050ms
      }, Math.max(1050, minMs || 0));
    });
  }

  // 保存并判断：真实调接口，失败则保留待判断并演示
  document.getElementById('saveAndJudge').onclick = function () {
    var text = document.getElementById('composerText').value.trim();
    if (!text) return;
    composer.classList.remove('on');
    document.getElementById('composerText').value = '';

    if (!aiEnabled()) {
      store.addIdea({ text: text }).then(function () {
        refresh();
        toast('AI 判断已关闭，这条已保存，可在隐私里打开');
      });
      return;
    }
    store.addIdea({ text: text }).then(function (item) {
      var anim = playDrop(1050);
      var call = api.analyze(text, loadCtx());
      Promise.all([call, anim]).then(function (out) {
        var res = out[0];
        if (res.ok && res.data && res.data.verdict) {
          return store.setStatus(item.id, api.statusOf(res.data.verdict), res.data)
            .then(function (upd) { refresh(); renderDetail(upd); });
        }
        // 失败：保留待判断，给一次演示结果，并在标题里说明
        var demo = /老人/.test(text)
          ? { v: 1, verdict: 'worth', headline: '演示结论：人群具体，差异待验证', valuePoint: '演示用结论', scores: { need: 4, diff: 2, doable: 3 }, evidence: [{ type: 'user', text: text }], missing: '一个真实用户', nextStep: '本周找 2 个人试一次', demo: true }
          : { v: 1, verdict: 'maybe', headline: '演示结论：信息不足，先补一句给谁用', valuePoint: '演示用结论', scores: { need: 3, diff: 2, doable: 3 }, evidence: [{ type: 'user', text: text }], missing: '具体人群', nextStep: '3 天内写下 3 个具体使用者', demo: true };
        return store.setStatus(item.id, api.statusOf(demo.verdict), demo).then(function (upd) {
          refresh();
          renderDetail(upd);
          toast('接口没通（' + (res.error && res.error.code) + '），这次先用演示结论');
        });
      });
    });
  };

  document.getElementById('saveOnly').onclick = function () {
    var text = document.getElementById('composerText').value.trim();
    composer.classList.remove('on');
    document.getElementById('composerText').value = '';
    if (!text) return;
    store.addIdea({ text: text }).then(refresh);
  };

  // 重判：把这条重新送一次接口
  document.getElementById('rejudgeBtn').onclick = function () {
    if (!current) return;
    var btn = document.getElementById('rejudgeBtn');
    btn.disabled = true;
    btn.textContent = '正在判断…';
    api.analyze(current.text, loadCtx()).then(function (res) {
      if (res.ok && res.data && res.data.verdict) {
        return store.setStatus(current.id, api.statusOf(res.data.verdict), res.data).then(function (upd) {
          refresh();
          renderDetail(upd);
          toast('已重新判断');
        });
      }
      btn.disabled = false;
      btn.textContent = '重新判断';
      toast('还是没连上（' + (res.error && res.error.code) + '），稍后再试');
    });
  };

  // 归档 / 推进
  document.getElementById('archiveBtn').onclick = function () {
    if (!current) return;
    var v = document.getElementById('verdictCard');
    store.setStatus(current.id, 'maybe').then(function () {
      v.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(90px,-30px) scale(.9)' }],
        { duration: 320, easing: 'cubic-bezier(.3,0,.6,1)' }
      ).onfinish = function () { refresh().then(function () { show('list'); }); };
    });
  };

  document.getElementById('promoteBtn').onclick = function () {
    if (!current) return;
    var item = current;
    store.setStatus(item.id, 'worth').then(function () {
      // 交接给立项页：文本 + 判定 + 背景卡
      try {
        localStorage.setItem('zuoguo.handoff.v1', JSON.stringify({
          text: item.text,
          verdict: (item.analysis && item.analysis.verdict) || 'maybe',
          ctx: loadCtx(),
          at: Date.now(),
        }));
      } catch (e) {}
      window.location.href = '../dir-1-v7.html#project';
    });
  };

  // ---------- 轻提示 ----------
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 3200);
  }

  // ---------- 背景卡 ----------
  var CTX_KEY = 'zuoguo.ctx.v1';
  function loadCtx() { try { return JSON.parse(localStorage.getItem(CTX_KEY) || '{}'); } catch (e) { return {}; } }
  function saveCtx(c) { try { localStorage.setItem(CTX_KEY, JSON.stringify(c)); } catch (e) {} }
  function ctxFilled(c) {
    return ['doing', 'assets', 'direction'].filter(function (k) { return c && c[k]; }).length + (c && c.hoursWeek ? 1 : 0);
  }
  function refreshCtxPill() {
    var n = ctxFilled(loadCtx());
    var el = document.getElementById('toCtx');
    el.textContent = n ? '背景 已填 ' + n + ' 项' : '背景 未填';
    el.classList.toggle('on', n > 0);
  }
  document.getElementById('toCtx').onclick = function () {
    var c = loadCtx();
    document.getElementById('ctxDoing').value = c.doing || '';
    document.getElementById('ctxAssets').value = c.assets || '';
    document.getElementById('ctxHours').value = c.hoursWeek || '';
    document.getElementById('ctxDirection').value = c.direction || '';
    show('ctx');
  };
  document.getElementById('ctxSave').onclick = function () {
    var hours = Number(document.getElementById('ctxHours').value);
    saveCtx({
      doing: document.getElementById('ctxDoing').value.trim().slice(0, 40),
      assets: document.getElementById('ctxAssets').value.trim().slice(0, 40),
      hoursWeek: Number.isFinite(hours) && hours > 0 ? Math.min(168, Math.round(hours)) : null,
      direction: document.getElementById('ctxDirection').value.trim().slice(0, 40),
    });
    refreshCtxPill();
    show('list');
  };
  document.getElementById('ctxSkip').onclick = function () { show('list'); };

  // ---------- 隐私中心 ----------
  function refreshPrivacy() {
    return store.counts().then(function (c) {
      var kv = document.querySelectorAll('#view-privacy .kv div b');
      if (kv[0]) kv[0].textContent = c.total + ' 条';
      if (kv[1]) kv[1].textContent = (c.total - c.pending) + ' 条';
      var ctxN = ctxFilled(loadCtx());
      if (kv[2]) kv[2].textContent = ctxN ? '已填 ' + ctxN + ' 项' : '未填';
    });
  }

  ['swSync', 'swAI'].forEach(function (id) {
    var el = document.getElementById(id);
    el.onclick = function () { el.classList.toggle('on'); };
  });

  var policyBtn = document.getElementById('policyBtn');
  if (policyBtn) policyBtn.onclick = function () { window.open('../privacy.html', '_blank'); };
  var consentBtn = document.getElementById('consentBtn');
  if (consentBtn) consentBtn.onclick = function () { showConsent(); };

  document.getElementById('exportBtn').onclick = function () {
    store.exportAll().then(function (dump) {
      var blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'zuoguo-ideas.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      var b = document.getElementById('exportBtn');
      b.textContent = '已导出 ' + dump.ideas.length + ' 条';
      setTimeout(function () { b.textContent = '导出全部数据（JSON）'; }, 2500);
    });
  };

  var delArmed = false;
  document.getElementById('delBtn').onclick = function () {
    var b = document.getElementById('delBtn');
    if (!delArmed) {
      delArmed = true;
      b.textContent = '确认删除？本机数据立即清除';
      setTimeout(function () { delArmed = false; b.textContent = '删除全部数据'; }, 4000);
    } else {
      store.clearAll().then(function () {
        delArmed = false;
        b.textContent = '已删除 · 无备份';
        refresh();
        refreshPrivacy();
        setTimeout(function () { b.textContent = '删除全部数据'; }, 3000);
      });
    }
  };

  // ---------- 首次同意 ----------
  var CONSENT_KEY = 'zuoguo.consent.v1';
  function loadConsent() {
    try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveConsent(obj) {
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify(obj)); } catch (e) {}
  }
  function aiEnabled() {
    var c = loadConsent();
    return !c || c.ai !== false; // 没同意过时默认按同意处理，但界面会挡
  }
  function showConsent() {
    var box = document.getElementById('consent');
    if (!box) return;
    box.classList.add('on');
    var check = document.getElementById('consentCheck');
    var ok = document.getElementById('consentOk');
    check.checked = false;
    ok.disabled = true;
    check.onchange = function () { ok.disabled = !check.checked; };
    ok.onclick = function () {
      saveConsent({ v: 1, ai: true, at: Date.now() });
      box.classList.remove('on');
      toast('已记录你的选择');
    };
    document.getElementById('consentNoAi').onclick = function () {
      saveConsent({ v: 1, ai: false, at: Date.now() });
      box.classList.remove('on');
      var sw = document.getElementById('swAI');
      if (sw) sw.classList.remove('on');
      toast('已关闭 AI 判断，仍可记录与查看');
    };
  }

  // ---------- 启动 ----------
  store.seedIfEmpty([
    { text: '给老人做一个大字版记账，子女能远程看', status: 'pending', daysAgo: 3 },
    { text: '租相机按天算，学生党拍作业用', status: 'worth', daysAgo: 7 },
    { text: '做一个只记录好事的日记，不好的不存', status: 'maybe', daysAgo: 14 },
    { text: '帮小餐馆把菜单做成扫码能改的', status: 'pending', daysAgo: 21 },
  ]).then(function () {
    refresh();
    refreshCtxPill();
    refreshPrivacy();
    if (!loadConsent()) showConsent();
  });
})();

