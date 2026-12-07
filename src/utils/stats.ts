/* Pure business logic — no React, no I/O. */
import type {
  ClientPayment,
  DB,
  EmployeePayment,
  Habit,
  HabitLog,
  Pillar,
  PrayerName,
  SalahRecord,
  Task,
} from '../types'
import { PRIORITY_ORDER } from '../lib/constants'
import { fmt, weekDays } from '../lib/date'

export type PayState = 'paid' | 'pending' | 'overdue'

export function payState(p: Pick<EmployeePayment | ClientPayment, 'paid_on' | 'due_date'>, today: string): PayState {
  if (p.paid_on) return 'paid'
  return p.due_date < today ? 'overdue' : 'pending'
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1
    const ar = a.top_rank ?? 9
    const br = b.top_rank ?? 9
    if (ar !== br) return ar - br
    if (a.priority !== b.priority) return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    return (a.due_time ?? '99').localeCompare(b.due_time ?? '99')
  })
}

export function tasksOn(db: DB, date: string): Task[] {
  return db.tasks.filter((t) => t.date === date)
}

export function topPriorities(db: DB, date: string): Task[] {
  return db.tasks
    .filter((t) => t.date === date && t.top_rank != null)
    .sort((a, b) => (a.top_rank ?? 0) - (b.top_rank ?? 0))
}

/* ───── Habits ───── */

export function isWeekday(date: string): boolean {
  const d = Number(fmt(date, 'i')) // 1 = Mon … 7 = Sun
  return d <= 5
}

export function habitLog(logs: HabitLog[], habitId: string, date: string): HabitLog | undefined {
  return logs.find((l) => l.habit_id === habitId && l.date === date)
}

export function habitDoneOn(h: Habit, logs: HabitLog[], date: string): boolean {
  const l = habitLog(logs, h.id, date)
  return !!l && l.value >= Math.max(1, h.target)
}

/** Whether a habit is expected on a given day. Weekly habits are "open" every day until the weekly target is met. */
export function habitDueOn(h: Habit, logs: HabitLog[], date: string): boolean {
  if (h.archived) return false
  if (h.created_at && date < h.created_at.slice(0, 10)) return false
  if (h.frequency === 'daily') return true
  if (h.frequency === 'weekdays') return isWeekday(date)
  const done = weekDays(date).filter((d) => d !== date && habitDoneOn(h, logs, d)).length
  return done < h.weekly_target || habitDoneOn(h, logs, date)
}

export function habitsDueToday(db: DB, date: string): { habit: Habit; done: boolean }[] {
  return db.habits
    .filter((h) => habitDueOn(h, db.habit_logs, date))
    .sort((a, b) => a.sort - b.sort)
    .map((habit) => ({ habit, done: habitDoneOn(habit, db.habit_logs, date) }))
}

/** Consistency over days where the habit was expected. Never "resets" — it is a simple ratio. */
export function habitConsistency(h: Habit, logs: HabitLog[], days: string[]): { done: number; expected: number } {
  if (h.frequency === 'weekly') {
    const weeks = new Map<string, string[]>()
    for (const d of days) {
      const k = weekDays(d)[0]
      weeks.set(k, [...(weeks.get(k) ?? []), d])
    }
    let done = 0
    let expected = 0
    for (const ds of weeks.values()) {
      const valid = ds.filter((d) => !h.created_at || d >= h.created_at.slice(0, 10))
      if (!valid.length) continue
      const target = Math.round((h.weekly_target * valid.length) / 7) || 1
      expected += target
      done += Math.min(target, valid.filter((d) => habitDoneOn(h, logs, d)).length)
    }
    return { done, expected }
  }
  const eligible = days.filter(
    (d) => (!h.created_at || d >= h.created_at.slice(0, 10)) && (h.frequency === 'daily' || isWeekday(d)),
  )
  return { done: eligible.filter((d) => habitDoneOn(h, logs, d)).length, expected: eligible.length }
}

export function currentStreak(h: Habit, logs: HabitLog[], today: string, shift: (d: string, n: number) => string) {
  let n = 0
  let d = habitDoneOn(h, logs, today) ? today : shift(today, -1)
  for (let i = 0; i < 400; i++) {
    if (h.frequency === 'weekdays' && !isWeekday(d)) {
      d = shift(d, -1)
      continue
    }
    if (!habitDoneOn(h, logs, d)) break
    n++
    d = shift(d, -1)
  }
  return n
}

/* ───── Salah ───── */

export function salahFor(records: SalahRecord[], date: string): Record<PrayerName, SalahRecord | undefined> {
  const r = {} as Record<PrayerName, SalahRecord | undefined>
  for (const s of records) if (s.date === date) r[s.prayer] = s
  return r
}

export function salahCount(records: SalahRecord[], date: string): number {
  return records.filter((s) => s.date === date && s.completed).length
}

/* ───── Progress ───── */

export interface Progress {
  done: number
  total: number
}
export const pct = (p: Progress) => (p.total === 0 ? 0 : Math.round((p.done / p.total) * 100))

export function pillarProgress(db: DB, date: string): Record<Pillar, Progress> {
  const tasks = tasksOn(db, date)
  const t = (p: Pillar): Progress => {
    const ts = tasks.filter((x) => x.pillar === p)
    return { done: ts.filter((x) => x.completed).length, total: ts.length }
  }
  const habits = habitsDueToday(db, date)
  const deen = t('deen')
  const quranDone = db.quran_records.some((q) => q.date === date && (q.pages > 0 || q.minutes > 0))
  const self = t('self')
  const learnedToday = db.learning_entries.some((l) => l.date === date)
  const personal = t('personal')
  return {
    deen: {
      done: deen.done + salahCount(db.salah_records, date) + (quranDone ? 1 : 0),
      total: deen.total + 5 + 1,
    },
    company: t('company'),
    self: { done: self.done + (learnedToday ? 1 : 0), total: self.total + 1 },
    personal: {
      done: personal.done + habits.filter((h) => h.done).length,
      total: personal.total + habits.length,
    },
  }
}

export function overallProgress(p: Record<Pillar, Progress>): Progress {
  return Object.values(p).reduce((a, b) => ({ done: a.done + b.done, total: a.total + b.total }), { done: 0, total: 0 })
}

export function money(n: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(n || 0)
  } catch {
    return `${currency} ${Math.round(n || 0).toLocaleString()}`
  }
}
