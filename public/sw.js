self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Pass-through fetch handler so Firebase Auth/Firestore stay live while enabling PWA install
self.addEventListener('fetch', () => {});
