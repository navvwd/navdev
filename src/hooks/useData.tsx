import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DB, NewRow, Profile, TableMap, TableName } from '../types'
import { TABLES } from '../types'
import { CASCADES, emptyDB, isRecent, RECENT_DAYS, type DataAdapter, type LoadResult, type StorageMode } from '../services/adapter'
import { readSnapshot, writeSnapshot } from '../services/cache'
import { localAdapter } from '../services/localAdapter'
import { createSupabaseAdapter } from '../services/supabaseAdapter'
import { supabase } from '../lib/supabase'
import { uid } from '../lib/id'
import { DEFAULT_TZ, nowHM, shiftDate, todayISO } from '../lib/date'
import { useAuth } from './useAuth'
import { useToast } from './useToast'

interface DataCtx {
  db: DB
  mode: StorageMode
  ready: boolean
  loadError: string | null
  reload: () => void
  /** Optional tables not yet created in the database (migration pending). */
  missing: TableName[]
  /** False until history older than the recent window has been merged in. */
  historyReady: boolean
  profile: Profile
  tz: string
  today: string
  hour: number
  insert: <K extends TableName>(table: K, row: NewRow<K>, opts?: { silent?: boolean }) => Promise<TableMap[K] | null>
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

/** Older snapshots may predate newly added tables. */
function withAllTables(db: DB): DB {
  const out = { ...emptyDB(), ...db }
  return out
}

/**
 * Replace a slice of each table with fresh rows: rows in `prev` for which keep(table,row) holds are
 * kept, everything else comes from `fresh`. Tables absent from `fresh` are left untouched.
 */
function mergeSlice(prev: DB, fresh: Partial<DB>, keep: (t: TableName, r: Record<string, unknown>) => boolean, onlyGiven = false): DB {
  const next = { ...prev } as Record<string, unknown[]>
  for (const t of TABLES) {
    const rows = fresh[t] as unknown[] | undefined
    if (!rows) continue
    const ids = new Set((rows as { id: string }[]).map((r) => r.id))
    const kept = (prev[t] as unknown as Record<string, unknown>[]).filter((r) => keep(t, r) && !ids.has(r.id as string))
    next[t] = onlyGiven ? [...rows, ...kept] : [...kept, ...rows]
  }
  return next as unknown as DB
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
  const [missing, setMissing] = useState<TableName[]>([])
  const [historyReady, setHistoryReady] = useState(false)
  // Write bookkeeping so a background refresh never overwrites an edit made while it was in flight.
  const writeSeq = useRef(0)
  const pending = useRef(0)
  const historyAt = useRef(0)
  const cacheKey = adapter.mode === 'cloud' ? userId : null

  /*
   * Loading strategy (measured: the old version blocked first paint on every table's full history):
   * 1. Render instantly from this browser's last snapshot when there is one.
   * 2. Fetch the recent window (RECENT_DAYS) of history tables + all small tables, merge.
   * 3. Fetch older history in the background (at most once a day; otherwise it comes from the snapshot).
   */
  useEffect(() => {
    let cancelled = false
    setReady(false)
    setLoadError(null)
    setHistoryReady(false)
    const cloud = adapter.mode === 'cloud'
    const cutoff = shiftDate(todayISO(DEFAULT_TZ), -RECENT_DAYS)

    const fetchRecent = async () => {
      for (let attempt = 0; ; attempt++) {
        const seq = writeSeq.current
        const busy = pending.current > 0
        const r = await adapter.loadAll(cloud ? { since: cutoff } : undefined)
        if ((seq === writeSeq.current && !busy) || attempt >= 2) return r
      }
    }

    ;(async () => {
      const snap = cloud && cacheKey ? await readSnapshot(cacheKey) : null
      if (cancelled) return
      if (snap) {
        historyAt.current = snap.historyAt
        setDb(withAllTables(snap.db))
        setReady(true)
      } else setDb(emptyDB())

      let fresh: LoadResult
      try {
        fresh = await fetchRecent()
      } catch (e) {
        if (cancelled) return
        if (snap) toast('Offline or unreachable — showing your last synced data.', 'error')
        else setLoadError((e as Error).message)
        setReady(true)
        return
      }
      if (cancelled) return
      const data = fresh.db
      if (data.profiles.length === 0 && !snap?.db.profiles.length) {
        const t = stamp()
        const p: Profile = { ...DEFAULT_PROFILE, id: uid(), created_at: t, updated_at: t }
        try {
          await adapter.insert('profiles', p)
        } catch (e) {
          console.error(e)
        }
        data.profiles = [p]
      }
      setMissing(fresh.missing)
      setDb((prev) => (cloud ? mergeSlice(prev, data, (t, r) => !isRecent(t, r, cutoff)) : data))
      setReady(true)

      if (!cloud) return setHistoryReady(true)
      if (snap && Date.now() - snap.historyAt < 24 * 3600_000) return setHistoryReady(true)
      // Older history: off the critical path.
      await new Promise((r) => setTimeout(r, 1200))
      if (cancelled) return
      try {
        const old = await adapter.loadHistory(cutoff)
        if (cancelled) return
        historyAt.current = Date.now()
        setDb((prev) => mergeSlice(prev, old, (t, r) => isRecent(t, r, cutoff), true))
      } catch (e) {
        console.warn('History load failed', e)
      }
      if (!cancelled) setHistoryReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [adapter, cacheKey, nonce, toast])

  // Persist the snapshot (debounced) for instant next open.
  useEffect(() => {
    if (ready && !loadError && cacheKey && db.profiles.length) writeSnapshot(cacheKey, { historyAt: historyAt.current, db })
  }, [db, ready, loadError, cacheKey])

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
    const tick = () =>
      setClock((c) => {
        const next = { today: todayISO(tz), hour: nowHM(tz).h }
        return c.today === next.today && c.hour === next.hour ? c : next
      })
    tick()
    const i = setInterval(tick, 30_000)
    return () => clearInterval(i)
  }, [tz])

  /** Marks a write in flight; returns the completion callback. */
  const track = useCallback(() => {
    writeSeq.current++
    pending.current++
    return () => {
      pending.current--
      writeSeq.current++
    }
  }, [])

  const setTable = useCallback(<K extends TableName>(table: K, fn: (rows: TableMap[K][]) => TableMap[K][]) => {
    setDb((d) => ({ ...d, [table]: fn(d[table] as TableMap[K][]) }))
  }, [])

  const insert = useCallback<DataCtx['insert']>(
    async (table, row, opts) => {
      const t = stamp()
      const full = { ...row, id: uid(), created_at: t, updated_at: t } as unknown as TableMap[typeof table]
      setTable(table, (rows) => [...rows, full])
      const done = track()
      try {
        await adapter.insert(table, full)
        return full
      } catch (e) {
        setTable(table, (rows) => rows.filter((r) => r.id !== full.id))
        if (!opts?.silent) toast(`Couldn’t save: ${(e as Error).message}`, 'error')
        return null
      } finally {
        done()
      }
    },
    [adapter, setTable, toast, track],
  )

  const update = useCallback<DataCtx['update']>(
    async (table, id, patch) => {
      const prev = (dbRef.current[table] as TableMap[typeof table][]).find((r) => r.id === id)
      if (!prev) return false
      const full = { ...patch, updated_at: stamp() }
      setTable(table, (rows) => rows.map((r) => (r.id === id ? { ...r, ...full } : r)))
      const done = track()
      try {
        await adapter.update(table, id, full)
        return true
      } catch (e) {
        setTable(table, (rows) => rows.map((r) => (r.id === id ? prev : r)))
        toast(`Couldn’t update: ${(e as Error).message}`, 'error')
        return false
      } finally {
        done()
      }
    },
    [adapter, setTable, toast, track],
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
      const done = track()
      try {
        await adapter.remove(table, id)
      } catch (e) {
        setDb(snapshot)
        toast(`Couldn’t delete: ${(e as Error).message}`, 'error')
        return false
      } finally {
        done()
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
    [adapter, toast, track],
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
      missing,
      historyReady,
      profile,
      tz,
      today: clock.today,
      hour: clock.hour,
      insert,
      update,
      remove,
      importDB,
    }),
    [db, adapter.mode, ready, loadError, missing, historyReady, profile, tz, clock, insert, update, remove, importDB],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useData must be used inside DataProvider')
  return c
}
