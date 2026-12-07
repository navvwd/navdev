import type { DB } from '../types'

/**
 * Per-user snapshot of the last loaded workspace, kept in this browser's IndexedDB so the app can
 * render immediately on the next open and refresh from Supabase in the background
 * (stale-while-revalidate). Cleared on sign-out. Every call fails soft: no cache = normal load.
 */
export interface Snapshot {
  v: 1
  savedAt: number
  /** When older history (before the recent window) was last fetched from the server. */
  historyAt: number
  db: DB
}

const DB_NAME = 'navdev-cache'
const STORE = 'snapshots'

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  }).finally(() => db.close()) as Promise<T | null>
}

export async function readSnapshot(userId: string): Promise<Snapshot | null> {
  const s = await run<Snapshot>('readonly', (st) => st.get(userId) as IDBRequest<Snapshot>)
  return s && s.v === 1 && s.db ? s : null
}

let timer: ReturnType<typeof setTimeout> | undefined
/** Debounced: many quick edits produce one write. */
export function writeSnapshot(userId: string, snap: Omit<Snapshot, 'v' | 'savedAt'>) {
  clearTimeout(timer)
  timer = setTimeout(() => {
    void run('readwrite', (st) => st.put({ v: 1, savedAt: Date.now(), ...snap }, userId))
  }, 800)
}

export async function clearSnapshots() {
  clearTimeout(timer)
  await run('readwrite', (st) => st.clear())
}
