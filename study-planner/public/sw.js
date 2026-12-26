// 연결이 있으면 새 버전을, 없으면 저장해 둔 화면을 연다.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith((async () => {
    const cache = await caches.open("planner-v1");
    try { const res = await fetch(e.request); if (res.ok) cache.put(e.request, res.clone()); return res; }
    catch { return (await cache.match(e.request)) || Response.error(); }
  })());
});
