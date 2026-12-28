// Keeps a copy of every file on the computer, so the app opens with no internet.
// When there is internet, it uses the newest files and freshens the copy.

const COPY = 'the-eye-that-sees-you';
const FILES = [
  './', 'style.css', 'map.jpg', 'manifest.webmanifest',
  'js/main.js', 'js/shader.js', 'js/tracker.js', 'js/install.js',
  'fonts/im-fell-english.woff2', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(COPY).then((copy) => copy.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const copy = await caches.open(COPY);
    try {
      const fresh = await fetch(request);
      if (fresh.ok) event.waitUntil(copy.put(request, fresh.clone()));
      return fresh;
    } catch (offline) {
      const saved = await copy.match(request, { ignoreSearch: true })
        || (request.mode === 'navigate' && await copy.match('./'));
      if (saved) return saved;
      throw offline;
    }
  })());
});
