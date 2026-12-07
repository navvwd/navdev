import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { NewRow, Pillar, Task } from '../types'
import { TaskForm } from '../components/TaskForm'
import { useData } from './useData'
import { useToast } from './useToast'
import { showSystemNotification } from '../lib/notify'

export interface FocusState {
  running: boolean
  paused: boolean
  minutes: number
  label: string
  pillar: Pillar
  endsAt: number | null
  remainingMs: number
  startedAt: string | null
}

interface UICtx {
  openTask: (task?: Task | null, defaults?: Partial<NewRow<'tasks'>>) => void
  searchOpen: boolean
  setSearchOpen: (v: boolean) => void
  focusOpen: boolean
  setFocusOpen: (v: boolean) => void
  shortcutsOpen: boolean
  setShortcutsOpen: (v: boolean) => void
  focus: FocusState
  startFocus: (minutes: number, label: string, pillar: Pillar) => void
  pauseFocus: () => void
  resumeFocus: () => void
  stopFocus: (save: boolean) => void
}

const Ctx = createContext<UICtx | null>(null)

const idleFocus: FocusState = {
  running: false,
  paused: false,
  minutes: 25,
  label: '',
  pillar: 'self',
  endsAt: null,
  remainingMs: 25 * 60_000,
  startedAt: null,
}

export function UIProvider({ children }: { children: ReactNode }) {
  const { insert, today } = useData()
  const { toast } = useToast()
  const [taskModal, setTaskModal] = useState<{ open: boolean; task: Task | null; defaults?: Partial<NewRow<'tasks'>> }>({
    open: false,
    task: null,
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [focusOpen, setFocusOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [focus, setFocus] = useState<FocusState>(idleFocus)
  const focusRef = useRef(focus)
  focusRef.current = focus

  const openTask = useCallback<UICtx['openTask']>((task = null, defaults) => {
    setTaskModal({ open: true, task, defaults })
  }, [])

  const finish = useCallback(
    async (save: boolean, completed: boolean) => {
      const f = focusRef.current
      setFocus((s) => ({ ...idleFocus, minutes: s.minutes, label: s.label, pillar: s.pillar, remainingMs: s.minutes * 60_000 }))
      if (!save || !f.startedAt) return
      const elapsed = completed ? f.minutes : Math.round((f.minutes * 60_000 - f.remainingMs) / 60_000)
      if (elapsed < 1) {
        toast('Session under a minute — not recorded', 'info')
        return
      }
      const ok = await insert('focus_sessions', {
        date: today,
        started_at: f.startedAt,
        minutes: elapsed,
        label: f.label.trim() || 'Focus session',
        pillar: f.pillar,
      })
      if (ok) {
        toast(`${elapsed}-minute focus session recorded`)
        if (completed) void showSystemNotification('Focus session complete', `${elapsed} minutes — ${f.label || 'well done'}.`, { tag: `focus:${Date.now()}` })
      }
    },
    [insert, today, toast],
  )

  // Ticker
  useEffect(() => {
    if (!focus.running || focus.paused || !focus.endsAt) return
    const i = setInterval(() => {
      const left = (focusRef.current.endsAt ?? 0) - Date.now()
      if (left <= 0) {
        clearInterval(i)
        finish(true, true)
      } else setFocus((s) => ({ ...s, remainingMs: left }))
    }, 250)
    return () => clearInterval(i)
  }, [focus.running, focus.paused, focus.endsAt, finish])

  useEffect(() => {
    if (focus.running) {
      const m = Math.floor(focus.remainingMs / 60000)
      const s = Math.floor((focus.remainingMs % 60000) / 1000)
      document.title = `${m}:${String(s).padStart(2, '0')} · NAVDEV`
    } else document.title = 'NAVDEV'
  }, [focus.running, focus.remainingMs])

  const value = useMemo<UICtx>(
    () => ({
      openTask,
      searchOpen,
      setSearchOpen,
      focusOpen,
      setFocusOpen,
      shortcutsOpen,
      setShortcutsOpen,
      focus,
      startFocus: (minutes, label, pillar) =>
        setFocus({
          running: true,
          paused: false,
          minutes,
          label,
          pillar,
          endsAt: Date.now() + minutes * 60_000,
          remainingMs: minutes * 60_000,
          startedAt: new Date().toISOString(),
        }),
      pauseFocus: () => setFocus((s) => ({ ...s, paused: true, endsAt: null })),
      resumeFocus: () => setFocus((s) => ({ ...s, paused: false, endsAt: Date.now() + s.remainingMs })),
      stopFocus: (save) => finish(save, false),
    }),
    [openTask, searchOpen, focusOpen, shortcutsOpen, focus, finish],
  )

  return (
    <Ctx.Provider value={value}>
      {children}
      <TaskForm
        open={taskModal.open}
        task={taskModal.task}
        defaults={taskModal.defaults}
        onClose={() => setTaskModal((m) => ({ ...m, open: false }))}
      />
    </Ctx.Provider>
  )
}

export function useUI() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useUI must be used inside UIProvider')
  return c
}
