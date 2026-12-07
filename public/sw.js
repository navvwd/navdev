/* NAVDEV service worker — notification delivery only (no offline caching, so deploys are never stale).
 * Showing notifications through a service worker is required on iOS (Home Screen web apps) and Android,
 * and lets a tap on a notification focus or open NAVDEV at the right page. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin) {
          return w.focus().then((f) => (f && 'navigate' in f ? f.navigate(target) : f))
        }
      }
      return self.clients.openWindow(target)
    }),
  )
})

/* Ready for a future Web Push backend: a push with {title, body, url} is shown as-is.
 * No push server is configured today, so nothing arrives while NAVDEV is closed. */
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (e) {
    data = { title: 'NAVDEV', body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'NAVDEV', {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag,
      data: { url: data.url || '/' },
    }),
  )
})
