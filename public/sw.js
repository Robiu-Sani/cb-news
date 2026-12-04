const CACHE_VERSION = "code-biruni-v1";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
const IMAGE_CACHE = `${CACHE_VERSION}-images`;
const IMAGE_META_CACHE = `${CACHE_VERSION}-image-meta`;
const OFFLINE_URL = "/offline.html";
const APP_NAME =
  new URL(self.location.href).searchParams.get("appName") || "News";
const APP_LOGO =
  new URL(self.location.href).searchParams.get("appLogo") || "/app-logo.png";
const PAGE_MAX_AGE = 5 * 24 * 60 * 60 * 1000;
const IMAGE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const MAX_PAGES = 40;
const MAX_IMAGES = 100;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, "/app-logo.png", "/logo.png"])),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("code-biruni-") && !key.startsWith(CACHE_VERSION))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: APP_NAME, body: event.data?.text() || "" };
  }
  const title =
    typeof payload.title === "string" ? payload.title.slice(0, 120) : APP_NAME;
  const body = typeof payload.body === "string" ? payload.body.slice(0, 240) : "";
  const href =
    typeof payload.href === "string" &&
    payload.href.startsWith("/") &&
    !payload.href.startsWith("//")
      ? payload.href
      : "/";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: APP_LOGO,
      badge: APP_LOGO,
      data: { href },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href =
    typeof event.notification.data?.href === "string"
      ? event.notification.data.href
      : "/";
  const destination = new URL(href, self.location.origin);
  if (destination.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const client = clients.find((item) => "focus" in item);
      if (client && "navigate" in client) {
        return client.navigate(destination.href).then((windowClient) => windowClient?.focus());
      }
      return self.clients.openWindow(destination.href);
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("Authorization")) return;
  const url = new URL(request.url);
  if (request.destination === "image" && url.protocol === "https:") {
    event.respondWith(imageFirst(request));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || isStaticAsset(url.pathname)) {
    event.respondWith(staticFirst(request));
    return;
  }
  if (request.mode === "navigate" && isPublicPage(url.pathname)) {
    event.respondWith(pageNetworkFirst(request, event.clientId));
  }
});

function isStaticAsset(pathname) {
  return (
    pathname === "/favicon.ico" ||
    /\.(?:css|js|woff2?|ttf|svg|png|jpe?g|webp|ico)$/i.test(pathname)
  );
}

function isPublicPage(pathname) {
  if (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/submit-news") ||
    pathname.startsWith("/_next/") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/feed.xml" ||
    pathname === "/manifest.webmanifest"
  ) {
    return false;
  }
  return true;
}

async function staticFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type !== "opaque") {
    await cache.put(request, response.clone());
  }
  return response;
}

async function pageNetworkFirst(request, clientId) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const response = await fetch(request);
    if (isPublicResponse(response)) {
      await cache.put(request, stamp(response));
      await trimCache(cache, MAX_PAGES);
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached && !isExpired(cached, PAGE_MAX_AGE)) {
      const client = clientId ? await self.clients.get(clientId) : null;
      client?.postMessage({
        type: "PWA_CACHE_TIMESTAMP",
        timestamp: cached.headers.get("X-PWA-Cached-At"),
      });
      return cached;
    }
    if (cached) await cache.delete(request);
    const offline = await caches.open(STATIC_CACHE);
    return (await offline.match(OFFLINE_URL)) || new Response("Offline", { status: 503 });
  }
}

function isPublicResponse(response) {
  const cacheControl = response.headers.get("Cache-Control") || "";
  return (
    response.status === 200 &&
    !response.headers.has("Set-Cookie") &&
    !/\bprivate\b/i.test(cacheControl)
  );
}

async function imageFirst(request) {
  const cache = await caches.open(IMAGE_CACHE);
  const meta = await caches.open(IMAGE_META_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    const timestamp = await meta.match(metaKey(request.url));
    const storedAt = timestamp ? Number(await timestamp.text()) : 0;
    if (storedAt && Date.now() - storedAt < IMAGE_MAX_AGE) return cached;
    await cache.delete(request);
    await meta.delete(metaKey(request.url));
  }
  try {
    const response = await fetch(request);
    if (response.ok || response.type === "opaque") {
      await cache.put(request, response.clone());
      await meta.put(metaKey(request.url), new Response(String(Date.now())));
      await trimCache(cache, MAX_IMAGES);
      await trimCache(meta, MAX_IMAGES);
    }
    return response;
  } catch {
    return cached || Response.error();
  }
}

function metaKey(url) {
  return new Request(
    `${self.location.origin}/__pwa_image_cache_meta__?url=${encodeURIComponent(url)}`,
  );
}

function stamp(response) {
  const headers = new Headers(response.headers);
  headers.set("X-PWA-Cached-At", new Date().toISOString());
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isExpired(response, maxAge) {
  const cachedAt = response.headers.get("X-PWA-Cached-At");
  if (!cachedAt) return true;
  const timestamp = Date.parse(cachedAt);
  return !Number.isFinite(timestamp) || Date.now() - timestamp > maxAge;
}

async function trimCache(cache, maximumEntries) {
  const keys = await cache.keys();
  if (keys.length <= maximumEntries) return;
  await Promise.all(keys.slice(0, keys.length - maximumEntries).map((key) => cache.delete(key)));
}
