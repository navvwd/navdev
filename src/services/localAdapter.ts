import type { DB, TableMap, TableName } from '../types'
import { TABLES } from '../types'
import { CASCADES, emptyDB, type DataAdapter } from './adapter'

/**
 * LOCAL MODE — development / offline storage in this browser only.
 * Nothing here is synced anywhere. Use Settings → Data to export and later
 * import into a Supabase-backed account.
 */
const PREFIX = 'navdev:local:v1:'

function read<K extends TableName>(table: K): TableMap[K][] {
  try {
    const raw = localStorage.getItem(PREFIX + table)
    return raw ? (JSON.parse(raw) as TableMap[K][]) : []
  } catch {
    return []
  }
}

function write<K extends TableName>(table: K, rows: TableMap[K][]) {
  try {
    localStorage.setItem(PREFIX + table, JSON.stringify(rows))
  } catch (e) {
    throw new Error('Browser storage is full or unavailable. Export your data to keep it safe.', { cause: e })
  }
}

export function hasLocalData(): boolean {
  return TABLES.some((t) => t !== 'profiles' && read(t).length > 0)
}

export function readLocalDB(): DB {
  const db = emptyDB()
  for (const t of TABLES) (db as Record<string, unknown[]>)[t] = read(t)
  return db
}

export function clearLocalDB() {
  for (const t of TABLES) localStorage.removeItem(PREFIX + t)
}

export const localAdapter: DataAdapter = {
  mode: 'local',
  async loadAll() {
    return { db: readLocalDB(), missing: [] }
  },
  async loadHistory() {
    return {}
  },
  async insert(table, row) {
    write(table, [...read(table), row])
  },
  async insertMany(table, rows) {
    const existing = read(table)
    const ids = new Set(rows.map((r) => r.id))
    write(table, [...existing.filter((r) => !ids.has(r.id)), ...rows])
  },
  async update(table, id, patch) {
    write(
      table,
      read(table).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    )
  },
  async remove(table, id) {
    write(
      table,
      read(table).filter((r) => r.id !== id),
    )
    for (const c of CASCADES[table] ?? []) {
      write(
        c.table,
        read(c.table).filter((r) => (r as unknown as Record<string, unknown>)[c.key] !== id),
      )
    }
  },
}
