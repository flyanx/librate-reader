// Librate Reader Service Worker
// 策略：静态资源 cache-first，API stale-while-revalidate，封面缓存优先

const CACHE_VERSION = 'librate-v1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const API_CACHE = `${CACHE_VERSION}-api`;
const COVER_CACHE = `${CACHE_VERSION}-covers`;

// 静态资源：JS/CSS/字体等（含 hash 指纹，可永久缓存）
const STATIC_RE = /\/assets\/|\.css$|\.js$|\.woff2?$|\.ttf$|\.otf$/;
// API 请求
const API_RE = /\/api\//;
// 封面请求
const COVER_RE = /\/api\/books\/\d+\/cover/;

// 安装：预缓存核心资源
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.add('/'))
  );
});

// 激活：清理旧版本缓存
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// 请求拦截
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // 只处理 GET 请求
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 跳过非同源请求
  if (url.origin !== self.location.origin) return;

  // 1. 封面图片：cache-first（7天 immutable，命中后永不请求）
  if (COVER_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(COVER_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) cache.put(request, response.clone());
          return response;
        } catch (e) {
          return cached || new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // 2. 静态资源（含 hash 指纹）：cache-first
  if (STATIC_RE.test(url.pathname) || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) cache.put(request, response.clone());
          return response;
        } catch (e) {
          return cached || new Response('Offline', { status: 503 });
        }
      })
    );
    return;
  }

  // 3. API 请求：stale-while-revalidate（先返回缓存，后台更新）
  if (API_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        // 后台更新（不阻塞响应）
        const fetchPromise = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => null);
        // 有缓存先返回，无缓存等网络
        return cached || fetchPromise || new Response('Offline', { status: 503 });
      })
    );
    return;
  }

  // 4. 其他请求：正常走网络
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
