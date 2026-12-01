/* 灵感 → 立项 的交接
   灵感库点「带去做方案」时，把内容写进 localStorage，跳到主原型；
   本脚本在主原型加载后读取、预填三问、加一条来源提示，并切到项目页。

   注意：展板上有 7 台手机、手机模式还有 1 台，project 屏是多份 DOM 实例，
   必须对所有实例都填，否则只有展板那台生效。 */
(function () {
  'use strict';
  var KEY = 'zuoguo.handoff.v1';

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) {}
  }

  function fillOne(scr, h) {
    var what = scr.querySelector('.rq[data-k="what"]');
    var who = scr.querySelector('.rq[data-k="who"]');
    // 来自灵感时直接覆盖模板里的演示值——用户是明确把这条带过来的
    if (what) what.value = String(h.text).slice(0, 60);
    if (who && h.ctx && h.ctx.direction) who.value = String(h.ctx.direction).slice(0, 40);

    // 旧模板里的「第 25 格」是隐喻时代的编号，交接过来时去掉
    var fnum = scr.querySelector('.pblock.framefilm .fnum');
    if (fnum) fnum.remove();

    var host = scr.querySelector('.proj');
    if (host && !host.querySelector('.idea-src')) {
      var bar = document.createElement('div');
      bar.className = 'idea-src';
      var label = h.verdict === 'worth' ? '值得做' : h.verdict === 'not_worth' ? '不值得' : '放一放';
      bar.innerHTML = '<b>来自灵感判断</b><span>' + label + '</span><i>×</i>';
      host.insertBefore(bar, host.firstChild);
      bar.querySelector('i').onclick = function () { bar.remove(); };
    }
  }

  function apply() {
    var h = read();
    if (!h || !h.text) return;

    var screens = document.querySelectorAll('.scr[data-name="project"]');
    if (!screens.length) return;

    Array.prototype.forEach.call(screens, function (scr) { fillOne(scr, h); });

    // 切到项目页：手机模式下点 #mstage 里的底部导航（手机可能延迟构建，重试几次）
    function gotoProject(tries) {
      var tab = document.querySelector('#mstage .tab[data-tab="project"]');
      if (tab) { tab.click(); return; }
      if (tries > 0) { setTimeout(function () { gotoProject(tries - 1); }, 250); return; }
      var phone = screens[0].closest('.pwrap');
      if (phone) phone.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
    gotoProject(8);

    clear();
  }

  // 供同页跳转时手动触发
  window.RL_IDEA_HANDOFF = { applyNow: apply };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(apply, 700); });
  } else {
    setTimeout(apply, 700);
  }
})();
