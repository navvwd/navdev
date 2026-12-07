/** Registers /sw.js (notification delivery). Fails soft — notifications fall back to `new Notification()`. */
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  const go = () => navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('Service worker registration failed', e))
  if (document.readyState === 'complete') go()
  else window.addEventListener('load', go, { once: true })
}
