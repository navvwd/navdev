import type { DB, TableMap, TableName } from '../types'
import { TABLES } from '../types'

export type StorageMode = 'local' | 'cloud'

export interface LoadResult {
  db: DB
  /** Optional tables that do not exist in the database yet (migration not applied). */
  missing: TableName[]
}

/** Persistence contract. Both local and Supabase implementations satisfy it. */
export interface DataAdapter {
  mode: StorageMode
  /** With `since`, date-based history tables only return rows on/after that date (see isRecent). */
  loadAll(opts?: { since?: string }): Promise<LoadResult>
  /** Rows older than `before` for the date-based history tables. */
  loadHistory(before: string): Promise<Partial<DB>>
  insert<K extends TableName>(table: K, row: TableMap[K]): Promise<void>
  insertMany<K extends TableName>(table: K, rows: TableMap[K][]): Promise<void>
  update<K extends TableName>(table: K, id: string, patch: Partial<TableMap[K]>): Promise<void>
  remove(table: TableName, id: string): Promise<void>
}

export function emptyDB(): DB {
  return Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as DB
}

/** Child tables removed together with their parent (mirrors ON DELETE CASCADE). */
export const CASCADES: Partial<Record<TableName, { table: TableName; key: string }[]>> = {
  employees: [{ table: 'employee_payments', key: 'employee_id' }],
  clients: [{ table: 'client_payments', key: 'client_id' }],
  habits: [{ table: 'habit_logs', key: 'habit_id' }],
}

/**
 * History tables that grow every day. The app loads a recent window first (enough for every
 * screen's default view) and fetches older rows in the background.
 */
export const WINDOWED: Partial<Record<TableName, string>> = {
  salah_records: 'date',
  tahajjud_records: 'date',
  quran_records: 'date',
  habit_logs: 'date',
  focus_sessions: 'date',
  daily_plans: 'date',
  daily_reviews: 'date',
  business_logs: 'date',
  weekly_reviews: 'week_start',
  notifications: 'created_at',
}
/** Days of history loaded up front (Insights' longest range is 90 days). */
export const RECENT_DAYS = 120

/** Whether a row belongs to the "recent" slice. Old completed tasks are history; open tasks are always recent. */
export function isRecent(table: TableName, row: Record<string, unknown>, cutoff: string): boolean {
  if (table === 'tasks') return row.date == null || String(row.date) >= cutoff || !row.completed
  const col = WINDOWED[table]
  if (!col) return true
  return String(row[col] ?? '').slice(0, 10) >= cutoff
}
