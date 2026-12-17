/**
 * Service Worker for Craftisle PWA
 * Provides offline fallback and caches critical assets.
 *
 * Usage: Place in /public/sw.js (auto-registered by Next.js PWA)
 */

const CACHE_NAME = "craftisle-v2";
const CRITICAL_URLS = [
  "/",
  "/directory",
  "/manifest.json",
];

// Install: cache critical assets.
// Use add() per-URL with allSettled so one missing/404 asset can never
// reject the whole install (addAll is atomic — a single 404 disabled the SW).
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      console.log("📦 Service Worker: caching critical assets");
      const results = await Promise.allSettled(
        CRITICAL_URLS.map((url) => cache.add(url))
      );
      const failed = results
        .map((r, i) => (r.status === "rejected" ? CRITICAL_URLS[i] : null))
        .filter(Boolean);
      if (failed.length) {
        console.warn("⚠️ Service Worker: skipped uncached URLs:", failed);
      }
    })
  );
});

// Activate: clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log("🗑️ Service Worker: deleting old cache", cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Fetch: network-first for HTML, cache-first for assets
self.addEventListener("fetch", (event) => {
  // Skip non-GET requests
  if (event.request.method !== "GET") return;

  // Skip cross-origin requests
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      // Return cached response if found
      if (cachedResponse) {
        // Update cache in background (stale-while-revalidate)
        fetchAndCache(event.request);
        return cachedResponse;
      }

      // Otherwise fetch from network
      return fetch(event.request)
        .then((response) => {
          // Cache successful responses
          if (response && response.status === 200 && response.type === "basic") {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return response;
        })
        .catch(() => {
          // Offline fallback for HTML pages
          if (event.request.headers.get("accept")?.includes("text/html")) {
            return caches.match("/");
          }
        });
    })
  );
});

// Helper: fetch and cache
async function fetchAndCache(request) {
  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response);
    }
  } catch {
    // Network error, skip
  }
}

// Listen for skipWaiting messages (from update UI)
self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") {
    self.skipWaiting();
  }
});

// ── Web Share Target ──────────────────────────────────────────────
// 手机「分享到 Craftisle」时，浏览器 POST multipart 到 /share。
// 我们在 SW 内接收并存到独立 Cache（文件不上传到服务器），
// 然后 303 重定向到转换器页；客户端从 /__shared_file 取回。
const SHARE_CACHE = "craftisle-shared-files";

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (url.pathname === "/share" && event.request.method === "POST") {
    event.respondWith((async () => {
      try {
        const form = await event.request.formData();
        const files = [...form.values()].filter((v) => v instanceof File);
        if (files.length) {
          const cache = await caches.open(SHARE_CACHE);
          // f.arrayBuffer() is async: the map callback must be async too,
          // otherwise `await` here is a SyntaxError and the whole SW fails
          // to parse (which silently disabled offline for the entire site).
          const payload = await Promise.all(
            files.map(async (f) => ({
              name: f.name,
              type: f.type,
              size: f.size,
              bytes: Array.from(new Uint8Array(await f.arrayBuffer())),
            }))
          );
          await cache.put(
            "/__shared_file",
            new Response(JSON.stringify(payload), {
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
      } catch {
        // 分享内容不是文件 —— 忽略
      }
      // Response.redirect() requires an ABSOLUTE URL — a relative path throws
      // TypeError, which rejects respondWith and breaks "share to Craftisle".
      return Response.redirect(
        new URL("/tools/universal-converter?shared=1", self.location.origin).href,
        303
      );
    })());
    return;
  }

  // 客户端取回分享的文件（一次性读取后删除）
  if (url.pathname === "/__shared_file" && event.request.method === "GET") {
    event.respondWith((async () => {
      const cache = await caches.open(SHARE_CACHE);
      const res = await cache.match("/__shared_file");
      if (!res) return new Response("[]", { headers: { "Content-Type": "application/json" } });
      const body = await res.text();
      await cache.delete("/__shared_file"); // 一次性
      return new Response(body, { headers: { "Content-Type": "application/json" } });
    })());
  }
});
