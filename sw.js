/* ChrisFit v2.21: app shell only. Never intercept the fitness API.
 * Bump this release cache on every static app release.
 * Deliberately avoid skipWaiting: old tabs keep a consistent shell until closed.
 */
const CACHE_PREFIX = 'chrisfit-shell-';
const CACHE_NAME = CACHE_PREFIX + 'v2.21';
const scope = new URL(self.registration.scope);
const index = new URL('index.html', scope).href;
const paths = [
  "index.html",
  "manifest.webmanifest",
  "icon.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "css/base.css",
  "css/components.css",
  "css/dark-mode.css",
  "css/dialogs.css",
  "css/history-graph.css",
  "css/history.css",
  "css/layout.css",
  "css/responsive.css",
  "css/storage-manager.css",
  "css/variables.css",
  "js/api.js",
  "js/app.js",
  "js/cache.js",
  "js/calculations.js",
  "js/config.js",
  "js/connection-reports.js",
  "js/date-utils.js",
  "js/dialogs.js",
  "js/guidance.js",
  "js/history-graph-data.js",
  "js/history-graph.js",
  "js/history.js",
  "js/navigation.js",
  "js/settings.js",
  "js/state.js",
  "js/storage-manager.js",
  "js/theme.js",
  "js/ui.js",
  "js/pwa.js"
];
const assets = new Set(paths.map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })))
  ));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const navigation = request.mode === 'navigate' &&
    (url.pathname === scope.pathname || url.pathname === new URL(index).pathname);
  if (!navigation && !assets.has(url.href)) return;
  // Only release-pinned, same-origin app assets are cached. API, query-string
  // requests, non-shell URLs and writes retain their original network behavior.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(navigation ? index : url.href);
    return cached || fetch(request);
  })());
});
