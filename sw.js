/* 资源加速：把本地 3D / 手势模型请求改走 fastly 镜像（同一仓库，同一路径） */
var MIRROR = 'https://fastly.jsdelivr.net/gh/lubo1120/yuyumerrychristmas@main';
var CACHE = 'mirror-assets-v1';
var PREFIXES = ['/vendor/', '/public/'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (!PREFIXES.some(function (p) { return url.pathname.indexOf(p) === 0; })) return;
  event.respondWith(serve(url, req));
});

function serve(url, req) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(MIRROR + url.pathname, { mode: 'cors', credentials: 'omit' })
        .then(function (res) {
          if (res && res.status === 200) cache.put(req, res.clone());
          return res;
        })
        .catch(function () {
          return fetch(req);
        });
    });
  });
}
