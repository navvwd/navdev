import type { SupabaseClient } from '@supabase/supabase-js'
import type { DB, TableName } from '../types'
import { TABLES } from '../types'
import { emptyDB, type DataAdapter } from './adapter'

const PAGE = 1000

async function selectAll(client: SupabaseClient, table: TableName) {
  const rows: unknown[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from(table)
      .select('*')
      .order('created_at', { ascending: true })
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) break
  }
  return rows
}

/** CLOUD MODE — Supabase/Postgres with Row Level Security (user_id = auth.uid()). */
export function createSupabaseAdapter(client: SupabaseClient, userId: string): DataAdapter {
  const withUser = <T extends object>(row: T) => ({ ...row, user_id: userId })

  return {
    mode: 'cloud',
    async loadAll() {
      const db = emptyDB()
      const results = await Promise.all(TABLES.map((t) => selectAll(client, t)))
      TABLES.forEach((t, i) => ((db as Record<string, unknown[]>)[t] = results[i]))
      return db as DB
    },
    async insert(table, row) {
      const { error } = await client.from(table).insert(withUser(row))
      if (error) throw new Error(error.message)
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
      const { error } = await client.from(table).update(clean).eq('id', id)
      if (error) throw new Error(error.message)
    },
    async remove(table, id) {
      const { error } = await client.from(table).delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
  }
}
