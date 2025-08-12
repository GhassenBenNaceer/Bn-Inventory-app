const CACHE_NAME = 'ben-naser-inventory-v1.0.2';
const urlsToCache = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/app.js',
  '/js/api.js',
  '/js/products.js',
  '/js/sales.js',
  '/js/stock.js',
  '/js/reports.js',
  '/manifest.json',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css'
];

// Install service worker
self.addEventListener('install', event => {
  console.log('Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
      .catch(error => {
        console.error('Failed to cache resources:', error);
      })
  );
  // Activate the new SW immediately
  self.skipWaiting();
});

// Fetch event - serve from cache when offline
self.addEventListener('fetch', event => {
  const { request } = event;
  const isNavigate = request.mode === 'navigate';
  const destination = request.destination;
  const isStaticAsset = destination === 'style' || destination === 'script';

  const isApi = request.url.includes('/api/');

  if (isApi) {
    // Always network for API to avoid stale data; do not cache API responses
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() => new Response(JSON.stringify({ error: 'Offline' }), { status: 503, headers: { 'Content-Type': 'application/json' } }))
    );
  } else if (isNavigate || isStaticAsset) {
    // Network-first for HTML, CSS, and JS to get latest changes in dev
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(networkResponse => {
          // Cache a copy for offline use
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          return networkResponse;
        })
        .catch(() => {
          // Fallback to cache (ignore query string for versioned assets)
          return caches.match(request, { ignoreSearch: true })
            .then(cached => cached || (isNavigate ? caches.match('/index.html') : undefined));
        })
    );
  } else {
    // Cache-first for other assets (images, icons, etc.)
    event.respondWith(
      caches.match(request).then(response => {
        return response || fetch(request).then(networkResponse => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          return networkResponse;
        });
      })
    );
  }
});

// Activate service worker
self.addEventListener('activate', event => {
  console.log('Service Worker activating...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Background sync for offline actions
self.addEventListener('sync', event => {
  console.log('Background sync triggered:', event.tag);
  
  if (event.tag === 'background-sync') {
    event.waitUntil(doBackgroundSync());
  }
});

async function doBackgroundSync() {
  try {
    // Get pending actions from IndexedDB or localStorage
    const pendingActions = getPendingActions();
    
    for (const action of pendingActions) {
      try {
        await executeAction(action);
        removePendingAction(action.id);
      } catch (error) {
        console.error('Failed to sync action:', action, error);
      }
    }
  } catch (error) {
    console.error('Background sync failed:', error);
  }
}

function getPendingActions() {
  // Implementation would depend on your offline storage strategy
  return [];
}

function executeAction(action) {
  // Implementation would depend on your action types
  return Promise.resolve();
}

function removePendingAction(actionId) {
  // Implementation would depend on your offline storage strategy
}

// Push notifications (if needed in the future)
self.addEventListener('push', event => {
  const options = {
    body: event.data ? event.data.text() : 'New notification',
    icon: '/img/icon-192.png',
    badge: '/img/icon-72.png',
    vibrate: [200, 100, 200],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'explore',
        title: 'Open App',
        icon: '/img/icon-72.png'
      },
      {
        action: 'close',
        title: 'Close',
        icon: '/img/icon-72.png'
      }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification('Ben Naser Inventory', options)
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', event => {
  event.notification.close();
  
  if (event.action === 'explore') {
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});

console.log('Service Worker loaded successfully');