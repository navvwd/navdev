import { useEffect, useState } from 'react'
import { nowHM, todayISO } from '../lib/date'
import { useData } from './useData'

export type PermissionState = NotificationPermission | 'unsupported'

export function notificationPermission(): PermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

/** Shows a browser notification only if permission is actually granted. Returns whether it was shown. */
export function notify(title: string, body: string): boolean {
  if (notificationPermission() !== 'granted') return false
  try {
    new Notification(title, { body, icon: '/logo.png', tag: title })
    return true
  } catch {
    return false
  }
}

export function usePermission() {
  const [perm, setPerm] = useState<PermissionState>(notificationPermission)
  const request = async () => {
    if (perm === 'unsupported') return perm
    const p = await Notification.requestPermission()
    setPerm(p)
    return p
  }
  return { perm, request }
}

/**
 * Local-time-aware reminders for Night Planning and Morning Briefing.
 * Honest limitation: these fire only while NAVDEV is open in a browser tab
 * (there is no push server). The Settings page states this clearly.
 */
export function useReminders() {
  const { profile, tz, ready } = useData()
  useEffect(() => {
    if (!ready) return
    const check = () => {
      if (notificationPermission() !== 'granted') return
      const { hm } = nowHM(tz)
      const today = todayISO(tz)
      const fire = (key: string, title: string, body: string) => {
        const k = `navdev:reminded:${key}`
        if (localStorage.getItem(k) === today) return
        if (notify(title, body)) localStorage.setItem(k, today)
      }
      if (profile.notify_night && hm === profile.night_time)
        fire('night', 'Night planning', 'Take 30 minutes to review today and plan tomorrow.')
      if (profile.notify_morning && hm === profile.morning_time)
        fire('morning', 'Morning briefing', 'Your plan for today is ready. Start your day with intention.')
    }
    check()
    const i = setInterval(check, 20_000)
    return () => clearInterval(i)
  }, [ready, tz, profile.notify_night, profile.notify_morning, profile.night_time, profile.morning_time])
}
