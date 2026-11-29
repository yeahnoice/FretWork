// Service worker: keeps a copy of the whole app on the phone so it works offline.
// The update script changes VERSION each time you publish, which tells phones
// to download the new files.
const VERSION = 'fretwork-20261129-144332';

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/theory.js',
  'js/audio.js',
  'js/fretboard.js',
  'js/licks.js',
  'js/progressions.js',
  'js/chords.js',
  'js/core.js',
  'js/views/scales.js',
  'js/views/licks.js',
  'js/views/chords.js',
  'js/views/practice.js',
  'js/views/charts.js',
  'js/views/tuner.js',
  'js/exercises.js',
  'js/drills.js',
  'js/tunings.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  );
  // First install: take over straight away. Later updates wait for the user to tap "Update now".
  if (!self.registration.active) self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

// Offline first: answer from the saved copy, fall back to the network.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
    }),
  );
});
