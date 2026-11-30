/* PWA：注册 Service Worker、离线提示、添加到主屏引导
   只在 http(s) 下工作；file:// 打开时静默跳过（浏览器不支持） */
(function () {
  var state = { registered: false, offline: false, installable: false, error: null };
  var deferredPrompt = null;

  function supported() {
    return location.protocol === 'http:' || location.protocol === 'https:';
  }

  function toast(text) {
    var el = document.querySelector('.pwa-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'pwa-toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('on'); }, 2600);
  }

  function installBanner() {
    if (document.querySelector('.pwa-install')) return;
    var el = document.createElement('div');
    el.className = 'pwa-install';
    el.innerHTML = '<span>把「25号底片」装到主屏，断网也能翻</span><button>添加</button><i>×</i>';
    document.body.appendChild(el);
    el.querySelector('button').onclick = async function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) {}
      deferredPrompt = null;
      el.remove();
    };
    el.querySelector('i').onclick = function () { el.remove(); };
  }

  async function register() {
    if (!supported() || !('serviceWorker' in navigator)) {
      state.error = 'unsupported';
      return;
    }
    try {
      var reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      state.registered = Boolean(reg);
      // 有新版就悄悄接管，下次刷新即生效
      reg.addEventListener('updatefound', function () {
        var sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', function () {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            toast('新版本已就绪，下次打开生效');
          }
        });
      });
    } catch (e) {
      state.error = String(e && e.message ? e.message : e);
    }
  }

  function watchNetwork() {
    var paint = function () {
      state.offline = !navigator.onLine;
      document.documentElement.classList.toggle('is-offline', state.offline);
      if (state.offline) toast('已离线，记录会先存在本机');
    };
    window.addEventListener('online', function () { paint(); toast('网络恢复'); });
    window.addEventListener('offline', paint);
    paint();
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    state.installable = true;
    // 别一进来就弹：等用户先做点事
    setTimeout(function () {
      var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
      if (!standalone && deferredPrompt) installBanner();
    }, 8000);
  });

  window.addEventListener('appinstalled', function () {
    state.installable = false;
    var el = document.querySelector('.pwa-install');
    if (el) el.remove();
  });

  register();
  watchNetwork();

  window.RL_PWA = {
    state: state,
    async cacheNames() {
      if (!('caches' in window)) return [];
      return await caches.keys();
    },
    async isCached(url) {
      if (!('caches' in window)) return false;
      var keys = await caches.keys();
      for (var i = 0; i < keys.length; i++) {
        var c = await caches.open(keys[i]);
        var hit = await c.match(url);
        if (hit) return true;
      }
      return false;
    },
  };
})();
