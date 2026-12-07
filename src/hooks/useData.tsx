import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DB, NewRow, Profile, TableMap, TableName } from '../types'
import { TABLES } from '../types'
import { CASCADES, emptyDB, type DataAdapter, type StorageMode } from '../services/adapter'
import { localAdapter } from '../services/localAdapter'
import { createSupabaseAdapter } from '../services/supabaseAdapter'
import { supabase } from '../lib/supabase'
import { uid } from '../lib/id'
import { DEFAULT_TZ, nowHM, todayISO } from '../lib/date'
import { useAuth } from './useAuth'
import { useToast } from './useToast'

interface DataCtx {
  db: DB
  mode: StorageMode
  ready: boolean
  loadError: string | null
  reload: () => void
  profile: Profile
  tz: string
  today: string
  hour: number
  insert: <K extends TableName>(table: K, row: NewRow<K>) => Promise<TableMap[K] | null>
  update: <K extends TableName>(table: K, id: string, patch: Partial<TableMap[K]>) => Promise<boolean>
  remove: <K extends TableName>(table: K, id: string, opts?: { undo?: boolean; label?: string }) => Promise<boolean>
  importDB: (data: Partial<DB>) => Promise<number>
}

const Ctx = createContext<DataCtx | null>(null)

const DEFAULT_PROFILE: NewRow<'profiles'> = {
  display_name: '',
  focus_statement: 'Do fewer things, with full presence.',
  timezone: DEFAULT_TZ,
  theme: 'light',
  currency: 'INR',
  notify_night: true,
  notify_morning: true,
  night_time: '22:00',
  morning_time: '08:30',
}

function stamp() {
  return new Date().toISOString()
}

export function applyTheme(theme: Profile['theme']) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#EEF1F7')
  try {
    localStorage.setItem('navdev:theme', theme) // UI preference only — not sensitive
  } catch {
    /* ignore */
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { mode: authMode, userId } = useAuth()
  const { toast } = useToast()
  const [db, setDb] = useState<DB>(emptyDB)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)
  const dbRef = useRef(db)
  dbRef.current = db

  const adapter: DataAdapter = useMemo(
    () => (authMode === 'cloud' && supabase && userId ? createSupabaseAdapter(supabase, userId) : localAdapter),
    [authMode, userId],
  )

  // Load everything for this user (personal-scale data set).
  useEffect(() => {
    let cancelled = false
    setReady(false)
    setLoadError(null)
    adapter
      .loadAll()
      .then(async (data) => {
        if (cancelled) return
        if (data.profiles.length === 0) {
          const t = stamp()
          const p: Profile = { ...DEFAULT_PROFILE, id: uid(), created_at: t, updated_at: t }
          try {
            await adapter.insert('profiles', p)
          } catch (e) {
            console.error(e)
          }
          data.profiles = [p]
        }
        setDb(data)
        setReady(true)
      })
      .catch((e: Error) => {
        if (cancelled) return
        setLoadError(e.message)
        setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [adapter, nonce])

  const profile = db.profiles[0] ?? ({ ...DEFAULT_PROFILE, id: 'pending', created_at: '', updated_at: '' } as Profile)
  const tz = profile.timezone || DEFAULT_TZ

  useEffect(() => {
    if (ready) applyTheme(profile.theme)
    if (profile.theme !== 'system') return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const on = () => applyTheme('system')
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [profile.theme, ready])

  // Clock — keeps "today" correct across midnight in the user's time zone.
  const [clock, setClock] = useState(() => ({ today: todayISO(tz), hour: nowHM(tz).h }))
  useEffect(() => {
    const tick = () => setClock({ today: todayISO(tz), hour: nowHM(tz).h })
    tick()
    const i = setInterval(tick, 30_000)
    return () => clearInterval(i)
  }, [tz])

  const setTable = useCallback(<K extends TableName>(table: K, fn: (rows: TableMap[K][]) => TableMap[K][]) => {
    setDb((d) => ({ ...d, [table]: fn(d[table] as TableMap[K][]) }))
  }, [])

  const insert = useCallback<DataCtx['insert']>(
    async (table, row) => {
      const t = stamp()
      const full = { ...row, id: uid(), created_at: t, updated_at: t } as unknown as TableMap[typeof table]
      setTable(table, (rows) => [...rows, full])
      try {
        await adapter.insert(table, full)
        return full
      } catch (e) {
        setTable(table, (rows) => rows.filter((r) => r.id !== full.id))
        toast(`Couldn’t save: ${(e as Error).message}`, 'error')
        return null
      }
    },
    [adapter, setTable, toast],
  )

  const update = useCallback<DataCtx['update']>(
    async (table, id, patch) => {
      const prev = (dbRef.current[table] as TableMap[typeof table][]).find((r) => r.id === id)
      if (!prev) return false
      const full = { ...patch, updated_at: stamp() }
      setTable(table, (rows) => rows.map((r) => (r.id === id ? { ...r, ...full } : r)))
      try {
        await adapter.update(table, id, full)
        return true
      } catch (e) {
        setTable(table, (rows) => rows.map((r) => (r.id === id ? prev : r)))
        toast(`Couldn’t update: ${(e as Error).message}`, 'error')
        return false
      }
    },
    [adapter, setTable, toast],
  )

  const remove = useCallback<DataCtx['remove']>(
    async (table, id, opts) => {
      const snapshot = dbRef.current
      const row = (snapshot[table] as TableMap[typeof table][]).find((r) => r.id === id)
      if (!row) return false
      const children = (CASCADES[table] ?? []).map((c) => ({
        table: c.table,
        rows: (snapshot[c.table] as unknown as Record<string, unknown>[]).filter((r) => r[c.key] === id),
      }))
      setDb((d) => {
        const next = { ...d, [table]: (d[table] as TableMap[typeof table][]).filter((r) => r.id !== id) }
        for (const c of CASCADES[table] ?? [])
          (next as Record<string, unknown[]>)[c.table] = (d[c.table] as unknown as Record<string, unknown>[]).filter(
            (r) => r[c.key] !== id,
          )
        return next as DB
      })
      try {
        await adapter.remove(table, id)
      } catch (e) {
        setDb(snapshot)
        toast(`Couldn’t delete: ${(e as Error).message}`, 'error')
        return false
      }
      if (opts?.undo) {
        toast(`${opts.label ?? 'Item'} deleted`, 'info', {
          label: 'Undo',
          run: async () => {
            try {
              await adapter.insert(table, row)
              for (const c of children) if (c.rows.length) await adapter.insertMany(c.table, c.rows as never)
              setDb((d) => {
                const next = { ...d, [table]: [...(d[table] as TableMap[typeof table][]), row] } as DB
                for (const c of children)
                  (next as Record<string, unknown[]>)[c.table] = [...(next[c.table] as unknown[]), ...c.rows]
                return next
              })
            } catch (e) {
              toast(`Couldn’t restore: ${(e as Error).message}`, 'error')
            }
          },
        })
      }
      return true
    },
    [adapter, toast],
  )

  const importDB = useCallback<DataCtx['importDB']>(
    async (data) => {
      let count = 0
      for (const t of TABLES) {
        if (t === 'profiles') continue
        const rows = (data[t] ?? []) as TableMap[typeof t][]
        if (!Array.isArray(rows) || rows.length === 0) continue
        const clean = rows.map((r) => {
          const c = { ...r } as Record<string, unknown>
          delete c.user_id
          return c as unknown as TableMap[typeof t]
        })
        await adapter.insertMany(t, clean)
        count += clean.length
      }
      setNonce((n) => n + 1)
      return count
    },
    [adapter],
  )

  const value = useMemo<DataCtx>(
    () => ({
      db,
      mode: adapter.mode,
      ready,
      loadError,
      reload: () => setNonce((n) => n + 1),
      profile,
      tz,
      today: clock.today,
      hour: clock.hour,
      insert,
      update,
      remove,
      importDB,
    }),
    [db, adapter.mode, ready, loadError, profile, tz, clock, insert, update, remove, importDB],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useData must be used inside DataProvider')
  return c
}
