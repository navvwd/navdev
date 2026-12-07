import type { DB, TableMap, TableName } from '../types'
import { TABLES } from '../types'

export type StorageMode = 'local' | 'cloud'

/** Persistence contract. Both local and Supabase implementations satisfy it. */
export interface DataAdapter {
  mode: StorageMode
  loadAll(): Promise<DB>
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
