// VANTA Web offline (written by scripts/web-build.mjs: version and file list). It keeps the app, the AI library, the
// dictionary, the listening and the photo reading on the device. The AI model itself is cached by its library.
// Pictures and downloads from /api/… (Vault, profile picture) are answered by the page: the server runs there.
const CACHE = 'vanta-web-0.25.0-d8bbe940';
const PARTS = 'vanta-web-parts';
const FILES = ["./","./app.js","./apple-touch-icon.png","./art-aufgaben.webp","./art-bogen.svg","./art-dateien.webp","./art-eingabe.webp","./art-kalender.webp","./art-notiz.webp","./art-stern.webp","./art/bg-waves-tall.webp","./art/bg-waves.webp","./art/card-einkauf-1.webp","./art/card-einkauf-2.webp","./art/card-einkauf-3.webp","./art/card-einkauf-4.webp","./art/card-einkauf-5.webp","./art/card-einkauf-6.webp","./art/card-gruppe-1.webp","./art/card-gruppe-2.webp","./art/card-gruppe-3.webp","./art/card-gruppe-4.webp","./art/card-gruppe-5.webp","./art/card-gruppe-6.webp","./art/card-vault-1.webp","./art/card-vault-2.webp","./art/card-vault-3.webp","./art/card-vault-4.webp","./art/card-vault-5.webp","./art/card-vault-6.webp","./art/hero-aufgaben.webp","./art/hero-bots.webp","./art/hero-einkauf.webp","./art/hero-gruppen.webp","./art/hero-owner.webp","./art/hero-profil.webp","./art/hero-sicherheit.webp","./art/hero-start.webp","./art/hero-system.webp","./art/hero-vault.webp","./art/hero-verbinden.webp","./art/hero-voice.webp","./bots.css","./chat-muster.svg","./ear-worker.js","./icon-192.png","./icon-512.png","./manifest.webmanifest","./owner.css","./plan.css","./security.css","./start.js","./start.webp","./styles.css","./system.css","./voice.css","./web.css","./worker.js"];
const scope = new URL(self.registration.scope);
const PINNED = /^https:\/\/cdn\.jsdelivr\.net\/npm\/(?:@mlc-ai\/web-llm@|@huggingface\/transformers@|onnxruntime-web@|tesseract\.js(?:-core)?@|@tesseract\.js-data\/|dictionary-(?:de|en)@|.+@\d)/;

self.addEventListener('install', (event) => {
  // One missing picture must not stop the rest.
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(FILES.map((file) => cache.add(new Request(file, { cache: 'reload' })).catch(() => undefined)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('vanta-web-') && key !== CACHE && key !== PARTS).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

/** Asks the page that runs the server. */
async function fromPage(event) {
  const own = event.clientId ? await self.clients.get(event.clientId) : null;
  const pages = own ? [own] : await self.clients.matchAll({ type: 'window' });
  const page = pages.find((one) => one.url.startsWith(scope.href)) ?? pages[0];
  if (!page) return new Response('VANTA ist nicht offen.', { status: 503 });
  const channel = new MessageChannel();
  const answer = new Promise((resolve) => { channel.port1.onmessage = ({ data }) => resolve(data); setTimeout(() => resolve(null), 30000); });
  const headers = {};
  for (const name of ['range', 'accept', 'if-none-match']) { const value = event.request.headers.get(name); if (value) headers[name] = value; }
  page.postMessage({ kind: 'vanta-api', method: event.request.method, url: event.request.url, headers }, [channel.port2]);
  const data = await answer;
  if (!data) return new Response('', { status: 504 });
  return new Response(data.status === 204 || data.status === 304 ? null : data.body, { status: data.status, headers: data.headers });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === scope.origin && url.pathname.startsWith('/api/')) { event.respondWith(fromPage(event)); return; }
  // The app itself: fresh from the network, from the cache when offline or when the network hangs. Always asks whether there
  // is something newer (GitHub lets browsers keep files for 10 minutes: page and scripts could be of two versions).
  if (url.origin === scope.origin && url.pathname.startsWith(scope.pathname)) {
    event.respondWith((async () => {
      const kept = () => caches.match(request, { ignoreSearch: true }).then((hit) => hit ?? (request.mode === 'navigate' ? caches.match(new URL('./', scope).href) : undefined));
      try {
        const response = await Promise.race([fetch(request, { cache: 'no-cache' }), new Promise((resolve, reject) => { setTimeout(() => reject(new Error('slow')), 6000); })]);
        if (response.ok && response.status === 200) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined)); }
        return response;
      } catch { return (await kept()) ?? fetch(request); }
    })());
    return;
  }
  // Pinned versions never change: from the device first.
  if (PINNED.test(request.url)) {
    // A short hiccup of the connection: once more.
    const load = () => fetch(request).catch(() => new Promise((resolve) => { setTimeout(resolve, 900); }).then(() => fetch(request)));
    event.respondWith(caches.match(request).then((hit) => hit ?? load().then((response) => {
      if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(PARTS).then((cache) => cache.put(request, copy)).catch(() => undefined)); }
      return response;
    })));
  }
});
// A tap on a reminder brings VANTA back to the front.
self.addEventListener('notificationclick', (event) => { event.notification.close(); event.waitUntil(self.clients.matchAll({ type: 'window' }).then((pages) => (pages[0] ? pages[0].focus() : self.clients.openWindow(scope.href)))); });
