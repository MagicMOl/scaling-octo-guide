/* Service Worker：外壳缓存 + 离线可读
   策略：
     - 导航请求：网络优先，失败回落缓存的外壳
     - 同源静态资源：先给缓存，后台更新（stale-while-revalidate）
     - 跨源（Supabase / BFF）：完全不碰，交给网络层与离线队列
   发版时改 VERSION，旧缓存会在 activate 时被清掉。 */
const VERSION = 'v3';
const CACHE = 'dipian-' + VERSION;
const SHELL = './dir-1-v7.html';

const ASSETS = [
  SHELL,
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './app/tokens.css',
  './app/styles.css',
  './app/templates.js',
  './app/utils.js',
  './app/cover.js',
  './app/phone.js',
  './app/auth.js',
  './app/merge.js',
  './app/data.js',
  './app/queue.js',
  './app/import-photo.js',
  './app/import-ics.js',
  './app/import-resume.js',
  './app/mobile.js',
  './app/pwa.js',
  './app/i18n.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 单个失败不该让整次安装失败，逐个加并忽略错误
    await Promise.all(ASSETS.map((url) => cache.add(url).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // 跨源一律不拦：鉴权、模型、数据库都走网络
  if (url.origin !== self.location.origin) return;

  // 导航：网络优先，断网回落外壳
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put(SHELL, fresh.clone());
        return fresh;
      } catch (e) {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(SHELL);
        if (cached) return cached;
        return new Response('离线，且没有缓存', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  // 静态资源：先给缓存，后台更新
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const network = fetch(req).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    return cached || (await network) || new Response('', { status: 504 });
  })());
});

// 页面可以要求立即更新
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
