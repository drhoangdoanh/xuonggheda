// Chỉ lưu đệm giao diện. Dữ liệu và ảnh từ Supabase KHÔNG được lưu đệm.
const CACHE = 'ghe-v1';
const FILES = ['./','index.html','styles.css','config.js','supabase.js','db.js','ui.js','buy.js','work.js','sales.js','samples.js','report.js','app.js','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => clients.claim())));
// Ưu tiên mạng (để cập nhật ngay), mất mạng mới dùng bản đệm
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
