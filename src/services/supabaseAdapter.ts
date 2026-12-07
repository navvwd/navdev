import type { DB, TableName } from '../types'
import { OPTIONAL_TABLES, TABLES } from '../types'
import type { LeanSupabase } from '../lib/supabase'
import { emptyDB, WINDOWED, type DataAdapter } from './adapter'

const PAGE = 1000

type Filter = 'recent' | 'history' | 'all'

class MissingTable extends Error {}

async function select(client: LeanSupabase, table: TableName, filter: Filter, cutoff?: string) {
  const rows: unknown[] = []
  const col = WINDOWED[table]
  for (let from = 0; ; from += PAGE) {
    let q = client.from(table).select('*')
    if (filter !== 'all' && cutoff) {
      if (table === 'tasks')
        q = filter === 'recent' ? q.or(`date.is.null,date.gte.${cutoff},completed.eq.false`) : q.lt('date', cutoff).eq('completed', true)
      else if (col) q = filter === 'recent' ? q.gte(col, cutoff) : q.lt(col, cutoff)
    }
    const { data, error } = await q.order('created_at', { ascending: true }).range(from, from + PAGE - 1)
    if (error) {
      // Table not created yet (migration pending) — PostgREST PGRST205 / Postgres 42P01.
      if (error.code === 'PGRST205' || error.code === '42P01' || /could not find the table/i.test(error.message)) throw new MissingTable(table)
      throw new Error(`${table}: ${error.message}`)
    }
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) break
  }
  return rows
}

/** Columns added by migration 0002. Until it runs, writes retry without them so saving still works. */
const NEW_COLUMNS: Partial<Record<TableName, string[]>> = { learning_entries: ['title', 'implementation_notes'] }
const isMissingColumn = (e: { code?: string; message: string }) => e.code === 'PGRST204' || e.code === '42703' || /could not find the '.*' column/i.test(e.message)
const isNewValueRejected = (e: { code?: string; message: string }) => e.code === '23514' && /learning_entries_(category|source_type)_check/.test(e.message)
function stripNew<T extends object>(table: TableName, row: T): T {
  const c = { ...row } as Record<string, unknown>
  for (const k of NEW_COLUMNS[table] ?? []) delete c[k]
  return c as T
}
function friendly(e: { code?: string; message: string }) {
  return isNewValueRejected(e) ? 'This category or source needs the latest database update (migration 0002).' : e.message
}

/** CLOUD MODE — Supabase/Postgres with Row Level Security (user_id = auth.uid()). */
export function createSupabaseAdapter(client: LeanSupabase, userId: string): DataAdapter {
  const withUser = <T extends object>(row: T) => ({ ...row, user_id: userId })

  return {
    mode: 'cloud',
    async loadAll(opts) {
      const db = emptyDB() as Record<string, unknown[]>
      const missing: TableName[] = []
      await Promise.all(
        TABLES.map(async (t) => {
          try {
            db[t] = await select(client, t, opts?.since ? 'recent' : 'all', opts?.since)
          } catch (e) {
            if (e instanceof MissingTable && OPTIONAL_TABLES.includes(t)) missing.push(t)
            else throw e
          }
        }),
      )
      return { db: db as unknown as DB, missing }
    },
    async loadHistory(before) {
      const out: Record<string, unknown[]> = {}
      const tables = TABLES.filter((t) => t === 'tasks' || WINDOWED[t])
      await Promise.all(
        tables.map(async (t) => {
          try {
            out[t] = await select(client, t, 'history', before)
          } catch (e) {
            if (!(e instanceof MissingTable)) throw e
          }
        }),
      )
      return out as Partial<DB>
    },
    async insert(table, row) {
      let { error } = await client.from(table).insert(withUser(row))
      if (error && NEW_COLUMNS[table] && isMissingColumn(error)) ({ error } = await client.from(table).insert(withUser(stripNew(table, row))))
      if (error) throw new Error(friendly(error))
    },
    async insertMany(table, rows) {
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await client.from(table).upsert(rows.slice(i, i + 500).map(withUser))
        if (error) throw new Error(`${table}: ${error.message}`)
      }
    },
    async update(table, id, patch) {
      const clean = { ...patch } as Record<string, unknown>
      delete clean.id
      delete clean.user_id
      delete clean.created_at
      let { error } = await client.from(table).update(clean).eq('id', id)
      if (error && NEW_COLUMNS[table] && isMissingColumn(error)) ({ error } = await client.from(table).update(stripNew(table, clean)).eq('id', id))
      if (error) throw new Error(friendly(error))
    },
    async remove(table, id) {
      const { error } = await client.from(table).delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
  }
}
