(function () {
  var store = window.RL_IDEA_STORE;
  var views = {
    list: document.getElementById('view-list'),
    detail: document.getElementById('view-detail'),
    privacy: document.getElementById('view-privacy'),
    ctx: document.getElementById('view-ctx'),
  };
  var current = null;

  function show(name) {
    Object.keys(views).forEach(function (k) { views[k].classList.toggle('on', k === name); });
    phone.classList.toggle('detail-mode', name === 'detail');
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

  // ---------- 列表渲染 ----------
  function renderList(items) {
    var box = document.getElementById('ideaList');
    if (!items.length) {
      box.innerHTML = '<div class="idea" style="text-align:center;color:var(--ter);font-size:12px;padding:28px 16px">还没有灵感，点上面记一条</div>';
    } else {
      box.innerHTML = items.map(function (it) {
        var dot = it.status === 'worth' ? 'worth' : '';
        return '<div class="idea" data-id="' + it.id + '">'
          + '<div class="txt">' + esc(it.text) + '</div>'
          + '<div class="meta"><i class="dot ' + dot + '"></i>' + ago(it.createdAt) + ' · ' + statusLabel(it.status) + '</div>'
          + '</div>';
      }).join('');
    }
    var pending = items.filter(function (x) { return x.status === 'pending'; }).length;
    var worth = items.filter(function (x) { return x.status === 'worth'; }).length;
    var park = items.filter(function (x) { return x.status === 'maybe'; }).length;
    document.querySelector('.sub').textContent = pending + ' 条待判断 · 想法只存在这台手机';
    var chips = document.querySelectorAll('.chip');
    if (chips[0]) chips[0].textContent = '待判断 ' + pending;
    if (chips[1]) chips[1].textContent = '值得做 ' + worth;
    if (chips[2]) chips[2].textContent = '放一放 ' + park;
  }

  function refresh() {
    return store.listIdeas().then(renderList);
  }

  // ---------- 详情 ----------
  function openDetail(item) {
    current = item;
    document.getElementById('idea-title').textContent = item.text;
    var v = document.getElementById('vText');
    var h = document.getElementById('vHead');
    var card = document.getElementById('verdictCard');
    var map = {
      worth: ['值得做', '人群与痛点都具体，可以做'],
      maybe: ['放一放', '痛点真实，但差异还没说清'],
      not_worth: ['不值得', '红海无差异，或无法验证'],
      pending: ['待判断', '点「现在就判断」看结论'],
    };
    var m = map[item.status] || map.pending;
    v.textContent = m[0];
    h.textContent = m[1];
    card.classList.toggle('maybe', item.status !== 'worth');
    show('detail');
  }

  // ---------- 事件 ----------
  document.getElementById('ideaList').addEventListener('click', function (e) {
    var card = e.target.closest('.idea');
    if (!card || !card.dataset.id) return;
    store.getIdea(card.dataset.id).then(function (it) { if (it) openDetail(it); });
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
  function playDrop(cb) {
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
      (function (el, delay) {
        el.animate(
          [
            { opacity: 0, transform: 'scale(.6)' },
            { opacity: 1, transform: 'scale(1)', offset: .25 },
            { opacity: 0, transform: 'translate(' + (-Math.cos(a) * r) + 'px,' + (-Math.sin(a) * r) + 'px) scale(.4)' }
          ],
          { duration: 620, delay: delay, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }
        );
      })(d, i * 22);
    }
    ring.classList.add('on');
    setTimeout(function () {
      dots.classList.remove('on');
      ring.classList.remove('on');
      analyzing.classList.remove('on');
      cb();
    }, 1050);
  }

  // 保存并判断：真实存储 + 演示结论
  document.getElementById('saveAndJudge').onclick = function () {
    var text = document.getElementById('composerText').value.trim();
    if (!text) return;
    composer.classList.remove('on');
    document.getElementById('composerText').value = '';
    store.addIdea({ text: text }).then(function (item) {
      playDrop(function () {
        // 原型里先用演示结论；接真实接口时换成 /api/idea/analyze 的返回
        var demo = item.text.indexOf('老人') >= 0 ? 'worth' : 'maybe';
        store.setStatus(item.id, demo, { v: 1, demo: true }).then(function (updated) {
          refresh();
          openDetail(updated);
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
    store.setStatus(current.id, 'worth').then(function () {
      var v = document.getElementById('verdictCard');
      v.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-16px)' }],
        { duration: 260, easing: 'ease-out' }
      ).onfinish = function () { refresh().then(function () { show('list'); }); };
    });
  };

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

  // 导出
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

  // 删除（二段确认）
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
  });
})();
