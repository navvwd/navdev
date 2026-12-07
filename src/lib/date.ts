import { addDays, format, parseISO, startOfWeek, differenceInCalendarDays } from 'date-fns'

export const DEFAULT_TZ = 'Asia/Kolkata'

function parts(tz: string, d = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const o: Record<string, string> = {}
  for (const p of f.formatToParts(d)) o[p.type] = p.value
  return o
}

/** Current calendar date (yyyy-MM-dd) in the given time zone. */
export function todayISO(tz: string = DEFAULT_TZ): string {
  const p = parts(tz)
  return `${p.year}-${p.month}-${p.day}`
}

/** Current wall-clock time in the time zone. */
export function nowHM(tz: string = DEFAULT_TZ): { h: number; m: number; hm: string } {
  const p = parts(tz)
  const h = Number(p.hour) % 24
  const m = Number(p.minute)
  return { h, m, hm: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` }
}

export function shiftDate(iso: string, days: number): string {
  return format(addDays(parseISO(iso), days), 'yyyy-MM-dd')
}

export function weekStart(iso: string): string {
  return format(startOfWeek(parseISO(iso), { weekStartsOn: 1 }), 'yyyy-MM-dd')
}

export function rangeDays(endIso: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => shiftDate(endIso, i - count + 1))
}

export function weekDays(iso: string): string[] {
  const s = weekStart(iso)
  return Array.from({ length: 7 }, (_, i) => shiftDate(s, i))
}

export function fmt(iso: string, pattern: string): string {
  return format(parseISO(iso), pattern)
}

export function daysBetween(a: string, b: string): number {
  return differenceInCalendarDays(parseISO(b), parseISO(a))
}

export function relativeDay(iso: string, today: string): string {
  const d = daysBetween(today, iso)
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  if (d > 1 && d < 7) return fmt(iso, 'EEEE')
  return fmt(iso, 'd MMM')
}

export function greeting(h: number): string {
  if (h < 5) return 'Good night'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function formatTime(hm: string | null | undefined): string {
  if (!hm) return ''
  const [h, m] = hm.split(':').map(Number)
  const ap = h >= 12 ? 'PM' : 'AM'
  const hh = h % 12 === 0 ? 12 : h % 12
  return `${hh}:${String(m).padStart(2, '0')} ${ap}`
}

export function dayOfYear(iso: string): number {
  const d = parseISO(iso)
  return differenceInCalendarDays(d, new Date(d.getFullYear(), 0, 0))
}

export const TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Asia/Karachi',
  'Asia/Dhaka',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Jakarta',
  'Europe/London',
  'Europe/Istanbul',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
]
