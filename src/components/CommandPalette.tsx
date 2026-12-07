import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, m as motion } from 'framer-motion'
import {
  BookOpen,
  Briefcase,
  CheckSquare,
  CornerDownLeft,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Timer,
  User,
  Users,
} from 'lucide-react'
import { cn } from '../lib/cn'
import { useData } from '../hooks/useData'
import { useUI } from '../hooks/useUI'
import { NAV_ITEMS } from '../layouts/nav'
import { modalOpened } from '../lib/modalCount'

interface Item {
  id: string
  group: string
  label: string
  hint?: string
  icon: ReactNode
  run: () => void
}

export function CommandPalette() {
  const { searchOpen, setSearchOpen, openTask, setFocusOpen } = useUI()
  const { db, profile, update } = useData()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!searchOpen) return
    setQ('')
    setIdx(0)
    const t = setTimeout(() => input.current?.focus(), 30)
    const release = modalOpened()
    return () => {
      clearTimeout(t)
      release()
    }
  }, [searchOpen])

  const close = () => setSearchOpen(false)

  const items = useMemo<Item[]>(() => {
    const go = (path: string) => () => {
      nav(path)
      close()
    }
    const actions: Item[] = [
      { id: 'a-task', group: 'Actions', label: 'New task', hint: 'N', icon: <Plus />, run: () => (close(), openTask()) },
      { id: 'a-focus', group: 'Actions', label: 'Start focus session', hint: 'F', icon: <Timer />, run: () => (close(), setFocusOpen(true)) },
      { id: 'a-night', group: 'Actions', label: 'Night planning', icon: <Moon />, run: go('/planner?view=night') },
      { id: 'a-morning', group: 'Actions', label: 'Morning briefing', icon: <Sun />, run: go('/planner?view=morning') },
      {
        id: 'a-theme',
        group: 'Actions',
        label: profile.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        icon: profile.theme === 'dark' ? <Sun /> : <Moon />,
        run: () => {
          update('profiles', profile.id, { theme: profile.theme === 'dark' ? 'light' : 'dark' })
          close()
        },
      },
      ...NAV_ITEMS.map((n, i) => ({
        id: 'n-' + n.to,
        group: 'Go to',
        label: n.label,
        hint: String(i + 1),
        icon: <n.icon />,
        run: go(n.to),
      })),
    ]
    const term = q.trim().toLowerCase()
    if (!term) return actions.slice(0, 13)
    const m = (s: string | null | undefined) => !!s && s.toLowerCase().includes(term)
    const found: Item[] = [
      ...actions.filter((a) => m(a.label)),
      ...db.tasks
        .filter((t) => m(t.title) || m(t.notes))
        .slice(0, 8)
        .map((t) => ({
          id: t.id,
          group: 'Tasks',
          label: t.title,
          hint: t.date ?? 'Inbox',
          icon: <CheckSquare />,
          run: () => (close(), openTask(t)),
        })),
      ...db.clients
        .filter((c) => m(c.name) || m(c.company) || m(c.services))
        .slice(0, 5)
        .map((c) => ({ id: c.id, group: 'Clients', label: c.name, hint: c.company, icon: <Briefcase />, run: go(`/company?tab=clients&q=${encodeURIComponent(c.name)}`) })),
      ...db.employees
        .filter((e) => m(e.name) || m(e.role))
        .slice(0, 5)
        .map((e) => ({ id: e.id, group: 'Employees', label: e.name, hint: e.role, icon: <Users />, run: go(`/company?tab=team&q=${encodeURIComponent(e.name)}`) })),
      ...db.learning_entries
        .filter((l) => m(l.topic) || m(l.takeaway) || m(l.learned) || m(l.source))
        .slice(0, 6)
        .map((l) => ({ id: l.id, group: 'Knowledge', label: l.topic, hint: l.source, icon: <BookOpen />, run: go(`/knowledge?q=${encodeURIComponent(l.topic)}`) })),
      ...db.habits
        .filter((h) => m(h.name))
        .slice(0, 4)
        .map((h) => ({ id: h.id, group: 'Habits', label: h.name, hint: h.category, icon: <Sparkles />, run: go('/habits') })),
      ...db.weekly_reviews
        .filter((w) => m(w.lessons) || m(w.achievement) || m(w.went_well))
        .slice(0, 3)
        .map((w) => ({ id: w.id, group: 'Weekly reviews', label: `Week of ${w.week_start}`, icon: <User />, run: go(`/insights?week=${w.week_start}`) })),
    ]
    return found
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, db, profile.theme])

  useEffect(() => setIdx(0), [q])
  useEffect(() => {
    list.current?.querySelector(`[data-idx="${idx}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [idx])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setIdx((i) => Math.min(items.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setIdx((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      items[idx]?.run()
    } else if (e.key === 'Escape') close()
  }

  let last = ''
  return createPortal(
    <AnimatePresence>
      {searchOpen && (
        <div className="fixed inset-0 z-[65] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div
            className="absolute inset-0 bg-black/20 dark:bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={close}
          />
          <motion.div
            role="dialog"
            aria-label="Search"
            initial={{ opacity: 0, scale: 0.98, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -8 }}
            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
            className="glass-strong relative w-full max-w-xl overflow-hidden rounded-[30px]"
            onKeyDown={onKey}
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-[20px] text-muted" />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search tasks, clients, knowledge… or run an action"
                className="h-[58px] flex-1 bg-transparent text-[20px] tracking-[-0.02em] outline-none placeholder:text-subtle"
                aria-label="Search"
              />
              <kbd className="rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] text-muted">esc</kbd>
            </div>
            <div ref={list} className="max-h-[55vh] overflow-y-auto p-2">
              {items.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No results for “{q}”</p>}
              {items.map((it, i) => {
                const header = it.group !== last ? it.group : null
                last = it.group
                return (
                  <div key={it.group + it.id}>
                    {header && (
                      <p className="px-3 pt-3 pb-1 text-[11.5px] font-semibold tracking-wide text-subtle uppercase">
                        {header}
                      </p>
                    )}
                    <button
                      data-idx={i}
                      onMouseMove={() => setIdx(i)}
                      onClick={it.run}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left text-[15px]',
                        i === idx ? 'bg-accent text-accent-ink [&_*]:!text-accent-ink' : '',
                      )}
                    >
                      <span className="text-accent [&>svg]:size-[18px]">{it.icon}</span>
                      <span className="min-w-0 flex-1 truncate">{it.label}</span>
                      {it.hint && <span className="shrink-0 text-[12.5px] text-subtle">{it.hint}</span>}
                      {i === idx && <CornerDownLeft className="size-3.5 shrink-0 text-subtle" />}
                    </button>
                  </div>
                )
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
