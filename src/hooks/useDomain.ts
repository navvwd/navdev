/* Domain actions built on the generic data layer. Pages call these instead of raw CRUD. */
import { useCallback } from 'react'
import type { DailyPlan, DailyReview, Habit, NewRow, PrayerName, Task } from '../types'
import { useData } from './useData'

export const emptyPlan = (date: string): NewRow<'daily_plans'> => ({
  date,
  focus: '',
  learning_objective: '',
  spiritual_intention: '',
  quran_objective: '',
  company_objective: '',
  habits_note: '',
  notes: '',
  schedule: [],
  planned_at: null,
  started_at: null,
})

export const emptyReview = (date: string): NewRow<'daily_reviews'> => ({
  date,
  went_well: '',
  to_improve: '',
  steps_done: [],
  completed_at: null,
})

export const newTask = (partial: Partial<NewRow<'tasks'>> & { title: string }): NewRow<'tasks'> => ({
  pillar: 'personal',
  priority: 'medium',
  category: null,
  date: null,
  due_time: null,
  top_rank: null,
  completed: false,
  completed_at: null,
  notes: '',
  miss_reason: '',
  ...partial,
})

export function usePlan(date: string) {
  const { db, insert, update } = useData()
  const plan = db.daily_plans.find((p) => p.date === date)
  const save = useCallback(
    async (patch: Partial<DailyPlan>) => {
      if (plan) return update('daily_plans', plan.id, patch)
      return !!(await insert('daily_plans', { ...emptyPlan(date), ...patch }))
    },
    [plan, date, insert, update],
  )
  return { plan, save }
}

export function useReview(date: string) {
  const { db, insert, update } = useData()
  const review = db.daily_reviews.find((p) => p.date === date)
  const save = useCallback(
    async (patch: Partial<DailyReview>) => {
      if (review) return update('daily_reviews', review.id, patch)
      return !!(await insert('daily_reviews', { ...emptyReview(date), ...patch }))
    },
    [review, date, insert, update],
  )
  return { review, save }
}

export function useTaskActions() {
  const { update, db } = useData()
  const toggle = useCallback(
    (t: Task) =>
      update('tasks', t.id, {
        completed: !t.completed,
        completed_at: t.completed ? null : new Date().toISOString(),
      }),
    [update],
  )
  /** Assign a task to top-priority slot 1..3 on its date (or clear with null). Slot holder is displaced. */
  const setRank = useCallback(
    async (t: Task, rank: number | null, date?: string) => {
      const target = date ?? t.date
      if (rank != null) {
        const holder = db.tasks.find((x) => x.date === target && x.top_rank === rank && x.id !== t.id)
        if (holder) await update('tasks', holder.id, { top_rank: null })
      }
      return update('tasks', t.id, { top_rank: rank, date: target })
    },
    [db.tasks, update],
  )
  return { toggle, setRank }
}

export function useSalah() {
  const { db, insert, update } = useData()
  return useCallback(
    async (date: string, prayer: PrayerName, patch: { completed?: boolean; time?: string | null; notes?: string }) => {
      const rec = db.salah_records.find((s) => s.date === date && s.prayer === prayer)
      if (rec) return update('salah_records', rec.id, patch)
      return !!(await insert('salah_records', {
        date,
        prayer,
        completed: false,
        time: null,
        notes: '',
        ...patch,
      }))
    },
    [db.salah_records, insert, update],
  )
}

export function useHabitLog() {
  const { db, insert, update, remove } = useData()
  return useCallback(
    async (habit: Habit, date: string, value: number) => {
      const log = db.habit_logs.find((l) => l.habit_id === habit.id && l.date === date)
      if (value <= 0) return log ? remove('habit_logs', log.id) : true
      if (log) return update('habit_logs', log.id, { value })
      return !!(await insert('habit_logs', { habit_id: habit.id, date, value }))
    },
    [db.habit_logs, insert, update, remove],
  )
}

/** Tahajjud — one voluntary record per date, independent from the five obligatory prayers. */
export function useTahajjud() {
  const { db, insert, update } = useData()
  return useCallback(
    async (date: string, patch: { completed?: boolean; time?: string | null; notes?: string }) => {
      const rec = db.tahajjud_records.find((t) => t.date === date)
      if (rec) return update('tahajjud_records', rec.id, patch)
      return !!(await insert('tahajjud_records', { date, completed: true, time: null, notes: '', ...patch }))
    },
    [db.tahajjud_records, insert, update],
  )
}
