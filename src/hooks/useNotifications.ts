import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AppNotification, NewRow, NotificationKind, NotifyPrefs } from '../types'
import { PRAYERS } from '../lib/constants'
import { formatTime, nowHM } from '../lib/date'
import { notificationPermission, resolvePrefs, showSystemNotification, toMin, type PermissionState } from '../lib/notify'
import { payState } from '../utils/stats'
import { useData } from './useData'

export { notificationPermission, type PermissionState }

export function usePermission() {
  const [perm, setPerm] = useState<PermissionState>(notificationPermission)
  // Permission can change in browser settings while the app is open.
  useEffect(() => {
    const sync = () => setPerm(notificationPermission())
    window.addEventListener('focus', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('focus', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  /** Must be called from a user gesture (button tap). */
  const request = async () => {
    if (perm === 'unsupported') return perm
    try {
      const p = await Notification.requestPermission()
      setPerm(p)
      return p
    } catch {
      return notificationPermission()
    }
  }
  return { perm, request }
}

/** Notification preferences: the settings row (if any) merged over defaults, plus a saver. */
export function useNotifySettings() {
  const { db, insert, update, missing } = useData()
  const row = db.notification_settings[0]
  const prefs = useMemo(() => resolvePrefs(row?.prefs), [row?.prefs])
  const enabled = row?.enabled ?? true
  const save = useCallback(
    async (patch: { enabled?: boolean; prefs?: Partial<NotifyPrefs> }) => {
      const next = { enabled: patch.enabled ?? enabled, prefs: { ...prefs, ...(patch.prefs ?? {}) } }
      if (row) return update('notification_settings', row.id, next)
      return !!(await insert('notification_settings', next))
    },
    [row, enabled, prefs, insert, update],
  )
  return { enabled, prefs, save, available: !missing.includes('notification_settings') }
}

export interface Reminder {
  key: string
  kind: NotificationKind
  title: string
  body: string
  link: string
}

/** Returns true when `now` falls in [at, at + grace) minutes. */
const inWindow = (now: number, at: string, grace: number) => now >= toMin(at) && now < toMin(at) + grace

/** Pure: which reminders are due right now. Each key is unique per occurrence (dedupe). */
export function dueReminders(db: ReturnType<typeof useData>['db'], profile: ReturnType<typeof useData>['profile'], prefs: NotifyPrefs, today: string, nowMin: number): Reminder[] {
  const out: Reminder[] = []
  if (profile.notify_night && inWindow(nowMin, profile.night_time, 90))
    out.push({ key: `night:${today}`, kind: 'planning', title: 'Night planning', body: 'Take 30 minutes to review today and plan tomorrow.', link: '/planner?view=night' })
  if (profile.notify_morning && inWindow(nowMin, profile.morning_time, 90))
    out.push({ key: `morning:${today}`, kind: 'planning', title: 'Morning briefing', body: 'Your plan for today is ready. Start your day with intention.', link: '/planner?view=morning' })

  for (const p of PRAYERS) {
    const cfg = prefs.salah[p.id]
    if (!cfg.on || !inWindow(nowMin, cfg.time, 45)) continue
    if (db.salah_records.some((s) => s.date === today && s.prayer === p.id && s.completed)) continue
    out.push({ key: `salah:${p.id}:${today}`, kind: 'salah', title: `${p.label} reminder`, body: `It’s time for ${p.label}.`, link: '/deen' })
  }
  if (prefs.tahajjud.on && inWindow(nowMin, prefs.tahajjud.time, 60) && !db.tahajjud_records.some((t) => t.date === today && t.completed))
    out.push({ key: `tahajjud:${today}`, kind: 'tahajjud', title: 'Tahajjud', body: 'A quiet moment for the night prayer, if you are able.', link: '/deen' })

  if (prefs.deadlines)
    for (const t of db.tasks) {
      if (t.completed || t.date !== today || !t.due_time) continue
      const due = toMin(t.due_time)
      if (nowMin >= due - prefs.deadline_lead && nowMin < due)
        out.push({ key: `due:${t.id}:${today}`, kind: 'task', title: 'Task due soon', body: `${t.title} — due at ${formatTime(t.due_time)}`, link: '/planner' })
    }

  // Daily digests: sent once on or after the digest time (catches up if NAVDEV is opened later).
  if (nowMin >= toMin(prefs.digest_time)) {
    if (prefs.overdue) {
      const overdue = db.tasks.filter((t) => !t.completed && t.date && t.date < today)
      if (overdue.length)
        out.push({
          key: `overdue:${today}`,
          kind: 'task',
          title: overdue.length === 1 ? '1 overdue task' : `${overdue.length} overdue tasks`,
          body: overdue.slice(0, 3).map((t) => t.title).join(' · ') + (overdue.length > 3 ? ' …' : ''),
          link: '/planner',
        })
    }
    if (prefs.followups) {
      const due = db.clients.filter((c) => c.next_follow_up && c.next_follow_up <= today && (c.status === 'active' || c.status === 'prospect'))
      if (due.length)
        out.push({
          key: `followup:${today}`,
          kind: 'followup',
          title: due.length === 1 ? 'Client follow-up due' : `${due.length} client follow-ups due`,
          body: due.slice(0, 3).map((c) => c.name).join(' · ') + (due.length > 3 ? ' …' : ''),
          link: '/company?tab=clients',
        })
    }
    if (prefs.payments) {
      const soon = (d: string) => d <= today || (d > today && d <= shift(today, 2))
      const recv = db.client_payments.filter((p) => payState(p, today) !== 'paid' && p.due_date <= today)
      const pay = db.employee_payments.filter((p) => payState(p, today) !== 'paid' && soon(p.due_date))
      if (recv.length || pay.length) {
        const parts = []
        if (recv.length) parts.push(`${recv.length} client payment${recv.length > 1 ? 's' : ''} due or overdue`)
        if (pay.length) parts.push(`${pay.length} salary payment${pay.length > 1 ? 's' : ''} due`)
        out.push({ key: `payments:${today}`, kind: 'payment', title: 'Pending payments', body: parts.join(' · '), link: '/company' })
      }
    }
  }
  return out
}

function shift(iso: string, days: number) {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const FIRED = 'navdev:fired'
function firedSet(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(FIRED) || '{}')
  } catch {
    return {}
  }
}
function markFired(key: string) {
  try {
    const s = firedSet()
    s[key] = Date.now()
    const cutoff = Date.now() - 3 * 86400_000
    for (const k of Object.keys(s)) if (s[k] < cutoff) delete s[k]
    localStorage.setItem(FIRED, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}

/** Serialises reminder checks across open tabs so a reminder fires once. */
async function withLock(fn: () => Promise<void>) {
  const locks = (navigator as Navigator & { locks?: LockManager }).locks
  if (locks) await locks.request('navdev-reminders', fn)
  else await fn()
}

/**
 * Reminder engine. Runs while NAVDEV is open (any tab, foreground or background):
 * checks every 30 s and whenever the app regains focus. Each due reminder is recorded once in
 * the in-app notification center (deduplicated by key, across tabs and devices) and shown as a
 * system notification when permission is granted.
 *
 * Honest limitation: with no push server, nothing fires while every NAVDEV tab/app is closed.
 */
export function useReminders() {
  const { db, profile, tz, ready, today, insert, missing } = useData()
  const { prefs, enabled } = useNotifySettings()
  const latest = useRef({ db, profile, prefs, enabled, today, insert, missing })
  latest.current = { db, profile, prefs, enabled, today, insert, missing }

  useEffect(() => {
    if (!ready) return
    let running = false
    const check = async () => {
      const { db, profile, prefs, enabled, insert, missing } = latest.current
      if (!enabled || running) return
      running = true
      try {
        const { h, m } = nowHM(tz)
        const day = latest.current.today
        const due = dueReminders(db, profile, prefs, day, h * 60 + m)
        if (!due.length) return
        await withLock(async () => {
          const fired = firedSet()
          const stored = new Set(latest.current.db.notifications.map((n) => n.dedupe_key))
          for (const r of due) {
            if (fired[r.key] || stored.has(r.key)) continue
            markFired(r.key)
            if (!missing.includes('notifications'))
              await insert('notifications', { dedupe_key: r.key, kind: r.kind, title: r.title, body: r.body, link: r.link, read_at: null } as NewRow<'notifications'>, { silent: true })
            await showSystemNotification(r.title, r.body, { tag: r.key, url: r.link })
          }
        })
      } finally {
        running = false
      }
    }
    void check()
    const i = setInterval(check, 30_000)
    const onVis = () => document.visibilityState === 'visible' && void check()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', onVis)
    return () => {
      clearInterval(i)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', onVis)
    }
  }, [ready, tz])
}

/** In-app notification center data. */
export function useNotificationCenter() {
  const { db, update } = useData()
  const items = useMemo(
    () => [...db.notifications].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 60),
    [db.notifications],
  )
  const unread = useMemo(() => db.notifications.filter((n) => !n.read_at).length, [db.notifications])
  const markRead = useCallback((n: AppNotification) => (n.read_at ? Promise.resolve(true) : update('notifications', n.id, { read_at: new Date().toISOString() })), [update])
  const markAllRead = useCallback(async () => {
    const now = new Date().toISOString()
    await Promise.all(db.notifications.filter((n) => !n.read_at).map((n) => update('notifications', n.id, { read_at: now })))
  }, [db.notifications, update])
  return { items, unread, markRead, markAllRead }
}
