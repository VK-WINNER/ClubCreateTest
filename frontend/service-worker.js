const CACHE_NAME = "kids-club-cache-v13";

const files = [
    "./",
    "./index.html",
    "./application.html",
    "./dashboard.html",
    "./clubchat.html",
    "./clubchat.js",
    "./admin.html",
    "./login.html",
    "./userlogin.html",
    "./style.css",
    "./font-size.js",
    "./manifest.json",
    "./apple-touch-icon.png",
    "./icon-120.png",
    "./icon-152.png",
    "./icon-167.png",
    "./icon-180.png",
    "./icon-192.png",
    "./icon-512.png",
    "./supabase-config.js",
    "./application.js",
    "./dashboard.js",
    "./admin.js",
    "./login.js",
    "./userlogin.js"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            // cache each file on its own so one missing file cant block install.
            return Promise.all(files.map(file => cache.add(file).catch(() => {})));
        })
    );
    self.skipWaiting();
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)));
        await self.clients.claim();
        // refresh open tabs so they leave the old unupdated page behind.
        const windowClients = await self.clients.matchAll({ type: "window" });
        windowClients.forEach(client => client.navigate(client.url));
    })());
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;
    if (new URL(event.request.url).origin !== self.location.origin) return;
    // netwrk first so edits show up instant. fall back to cache offline.
    event.respondWith(
        fetch(event.request)
            .then(response => {
                const copy = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
                return response;
            })
            .catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
});