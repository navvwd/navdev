import type { NotifyPrefs, PrayerName } from '../types'

export type PermissionState = NotificationPermission | 'unsupported'

export function notificationPermission(): PermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

/** iOS only delivers web notifications to apps added to the Home Screen. */
export function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
export function isStandalone() {
  return matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

/**
 * Shows a system notification if permission is granted. Prefers the service worker (required on
 * iOS/Android; tapping opens the right page), falls back to the Notification constructor.
 * Same `tag` replaces rather than stacks, so a repeat can never appear twice.
 */
export async function showSystemNotification(title: string, body: string, opts: { tag: string; url?: string }): Promise<boolean> {
  if (notificationPermission() !== 'granted') return false
  const options: NotificationOptions = { body, icon: '/icon-192.png', badge: '/icon-192.png', tag: opts.tag, data: { url: opts.url ?? '/' } }
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (reg) {
      await reg.showNotification(title, options)
      return true
    }
  } catch {
    /* fall through */
  }
  try {
    const n = new Notification(title, options)
    n.onclick = () => {
      window.focus()
      if (opts.url) window.location.assign(opts.url)
      n.close()
    }
    return true
  } catch {
    return false
  }
}

export const DEFAULT_SALAH_TIMES: Record<PrayerName, string> = {
  fajr: '05:20',
  dhuhr: '12:40',
  asr: '16:00',
  maghrib: '17:55',
  isha: '19:20',
}

export const DEFAULT_PREFS: NotifyPrefs = {
  salah: {
    fajr: { on: true, time: DEFAULT_SALAH_TIMES.fajr },
    dhuhr: { on: true, time: DEFAULT_SALAH_TIMES.dhuhr },
    asr: { on: true, time: DEFAULT_SALAH_TIMES.asr },
    maghrib: { on: true, time: DEFAULT_SALAH_TIMES.maghrib },
    isha: { on: true, time: DEFAULT_SALAH_TIMES.isha },
  },
  tahajjud: { on: false, time: '04:30' },
  deadlines: true,
  deadline_lead: 30,
  overdue: true,
  followups: true,
  payments: true,
  digest_time: '09:00',
}

/** Stored prefs may be partial or from an older version — always merge over the defaults. */
export function resolvePrefs(p: Partial<NotifyPrefs> | undefined): NotifyPrefs {
  const salah = { ...DEFAULT_PREFS.salah }
  for (const k of Object.keys(salah) as PrayerName[]) salah[k] = { ...salah[k], ...(p?.salah?.[k] ?? {}) }
  return { ...DEFAULT_PREFS, ...(p ?? {}), salah, tahajjud: { ...DEFAULT_PREFS.tahajjud, ...(p?.tahajjud ?? {}) } }
}

/** Minutes since midnight for "HH:mm". */
export function toMin(hm: string): number {
  const [h, m] = hm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
