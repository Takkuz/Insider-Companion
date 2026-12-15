/**
 * Offline support: precaches the app shell and serves it network-first,
 * so updates show up immediately when online and the cache is the offline fallback.
 */

// Bump the version whenever the precache list changes so old caches are dropped.
const CACHE_VERSION = 'insider-v2';

const PRECACHE_URLS = [
    './',
    'index.html',
    'manifest.webmanifest',
    'css/tokens.css',
    'css/base.css',
    'css/layout.css',
    'css/components.css',
    'css/screens.css',
    'css/responsive.css',
    'js/main.js',
    'js/config.js',
    'js/data/restrictions.js',
    'js/data/roles.js',
    'js/data/words.js',
    'js/screens/countdown.js',
    'js/screens/home.js',
    'js/screens/restrictions.js',
    'js/screens/roles.js',
    'js/screens/word.js',
    'js/services/audio.js',
    'js/services/serviceWorker.js',
    'js/services/settings.js',
    'js/services/wakeLock.js',
    'js/ui/navigation.js',
    'js/utils/dom.js',
    'js/utils/format.js',
    'js/utils/random.js',
    'icons/icon.svg',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
    'icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_VERSION);
        await cache.addAll(PRECACHE_URLS);
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key)));
        await self.clients.claim();
    })());
});

/** @param {FetchEvent} event */
async function networkFirst(event) {
    const { request } = event;
    try {
        const response = await fetch(request);
        if (response.ok) {
            const copy = response.clone();
            // Keep the worker alive until the cache write completes.
            event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)));
        }
        return response;
    } catch {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) {
            return cached;
        }
        if (request.mode === 'navigate') {
            const shell = await caches.match('index.html');
            if (shell) {
                return shell;
            }
        }
        return Response.error();
    }
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
        return;
    }
    event.respondWith(networkFirst(event));
});
