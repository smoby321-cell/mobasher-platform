/* المباشر تراڤيل — service worker (minimal)
   Rules:
   - Navigations are network-first, so a new deploy shows up on the next open. The cache is only a fallback when the phone is offline.
   - Supabase (and every other cross-origin call) is never intercepted and never cached: auth, trips and bookings always go straight to the network.
   - Same-origin static files (icons, manifest) are network-first with a cache fallback too, so nothing stale is served while online.
*/
const CACHE = 'mobasher-shell-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

const isSupabase = url =>
  url.hostname.endsWith('.supabase.co') ||
  url.hostname.endsWith('.supabase.in') ||
  url.hostname === 'jcifqowsecazzsmoicrj.supabase.co';

self.addEventListener('fetch', event => {
  const req = event.request;
  // Writes (auth, RPC bookings, PATCHes) are never touched.
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  // Cross-origin: Supabase, Google Fonts, the CDN libraries. Leave them alone.
  if (url.origin !== self.location.origin) return;
  if (isSupabase(url)) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE);
          cache.put(req, fresh.clone());
        }
        return fresh;
      } catch (err) {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        return new Response(
          '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
          '<meta name="viewport" content="width=device-width,initial-scale=1">' +
          '<title>المباشر تراڤيل</title>' +
          '<body style="font-family:system-ui,sans-serif;padding:32px;text-align:center;color:#09214f">' +
          '<h1 style="font-size:20px">محتاج نت</h1>' +
          '<p>المنصة بتحتاج اتصال بالإنترنت عشان تفتح الرحلات والحجوزات.</p></body></html>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    })());
    return;
  }

  event.respondWith((async () => {
    try {
      const fresh = await fetch(req, { cache: 'no-store' });
      if (fresh && fresh.ok && fresh.type === 'basic') {
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone());
      }
      return fresh;
    } catch (err) {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      throw err;
    }
  })());
});
