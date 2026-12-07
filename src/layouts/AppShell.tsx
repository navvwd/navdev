import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { m as motion } from 'framer-motion'
import { Cloud, HardDrive, Keyboard, MoreHorizontal, Plus, Search, Timer } from 'lucide-react'
import { cn } from '../lib/cn'
import { NAV_ITEMS } from './nav'
import { useData } from '../hooks/useData'
import { useAuth } from '../hooks/useAuth'
import { useUI } from '../hooks/useUI'
import { useShortcuts } from '../hooks/useShortcuts'
import { useReminders } from '../hooks/useNotifications'
import { usePrefetchRoutes } from '../routes'
import { CommandPalette } from '../components/CommandPalette'
import { FocusPill, FocusTimerModal } from '../components/FocusTimer'
import { ShortcutsHelp } from '../components/ShortcutsHelp'
import { Button, IconButton } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { BrandMark } from '../components/BrandMark'
import { NotificationBell, NotificationCenter } from '../components/NotificationCenter'

function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5 select-none', className)}>
      <BrandMark className="size-7" />
      <span className="text-[15px] font-bold tracking-[0.16em]">NAVDEV</span>
    </span>
  )
}

function StorageStatus() {
  const { mode } = useData()
  const { email } = useAuth()
  return (
    <NavLink
      to="/settings#data"
      className="flex items-center gap-2 rounded-full px-3 py-2 text-[12.5px] text-muted hover:bg-fill-strong"
      title={mode === 'local' ? 'Data is stored only in this browser' : 'Synced to your Supabase account'}
    >
      {mode === 'local' ? <HardDrive className="size-3.5 shrink-0" /> : <Cloud className="size-3.5 shrink-0 text-accent" />}
      <span className="truncate">{mode === 'local' ? 'Local mode · this device only' : `Synced · ${email ?? ''}`}</span>
    </NavLink>
  )
}

const MOBILE_PRIMARY = NAV_ITEMS.slice(0, 4)
const MOBILE_MORE = NAV_ITEMS.slice(4)
const spring = { type: 'spring', stiffness: 520, damping: 40 } as const

export function AppShell() {
  useShortcuts()
  useReminders()
  usePrefetchRoutes()
  const { openTask, setSearchOpen, setFocusOpen, setShortcutsOpen } = useUI()
  const loc = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const [inboxOpen, setInboxOpen] = useState(false)
  const moreActive = MOBILE_MORE.some((n) => loc.pathname.startsWith(n.to))
  const current = NAV_ITEMS.find((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to)))
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 56)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [loc.pathname])

  return (
    <div className="min-h-dvh">
      {/* Desktop — floating Liquid Glass sidebar (iPadOS style) */}
      <aside className="glass fixed top-3 bottom-3 left-3 z-30 hidden w-[248px] flex-col rounded-[30px] px-3 py-5 md:flex">
        <div className="px-3 pb-5">
          <Logo />
        </div>
        <button
          onClick={() => setSearchOpen(true)}
          className="mx-1 mb-4 flex h-9 items-center gap-2 rounded-full bg-fill-strong px-3.5 text-[14px] text-muted transition-colors hover:text-ink"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Search</span>
          <kbd className="font-sans text-[12px] text-subtle">⌘K</kbd>
        </button>
        <nav className="flex flex-col gap-0.5" aria-label="Main">
          {NAV_ITEMS.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative flex h-10 items-center gap-3 rounded-full px-3.5 text-[15px] transition-colors',
                  isActive ? 'font-semibold text-accent' : 'text-ink hover:bg-fill',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-full bg-accent-soft" transition={spring} />}
                  <n.icon className="relative size-[19px] text-accent" strokeWidth={isActive ? 2.3 : 1.9} />
                  <span className="relative">{n.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          <div className="flex items-center gap-1 px-1 pb-2">
            <Button variant="primary" size="sm" className="flex-1" icon={<Plus className="size-4" strokeWidth={2.5} />} onClick={() => openTask()}>
              New task
            </Button>
            <IconButton label="Focus timer (F)" onClick={() => setFocusOpen(true)} className="size-8 bg-fill-strong text-accent">
              <Timer className="size-4" />
            </IconButton>
            <NotificationBell onOpen={() => setInboxOpen(true)} className="size-8 bg-fill-strong text-accent" />
            <IconButton label="Keyboard shortcuts (?)" onClick={() => setShortcutsOpen(true)} className="size-8 bg-fill-strong text-accent">
              <Keyboard className="size-4" />
            </IconButton>
          </div>
          <StorageStatus />
        </div>
      </aside>

      {/* Mobile — iOS navigation bar: clear at rest, frosted with an inline title once the large title scrolls away */}
      <header
        className={cn(
          'pt-safe sticky top-0 z-30 transition-[background-color,box-shadow,backdrop-filter] duration-300 md:hidden',
          scrolled ? 'glass-bar shadow-[0_0.5px_0_var(--line)]' : 'bg-transparent',
        )}
      >
        <div className="relative flex h-14 items-center justify-between gap-2 px-4">
        <motion.span animate={{ opacity: scrolled ? 0 : 1 }} transition={{ duration: 0.2 }}>
          <Logo />
        </motion.span>
        <motion.span
          className="t-headline pointer-events-none absolute left-1/2 -translate-x-1/2 truncate"
          initial={false}
          animate={{ opacity: scrolled ? 1 : 0, y: scrolled ? 0 : 6 }}
          transition={{ duration: 0.2 }}
          aria-hidden={!scrolled}
        >
          {current?.label === 'Daily Planner' ? 'Planner' : current?.label}
        </motion.span>
        <div className="flex items-center gap-1.5">
          <NotificationBell onOpen={() => setInboxOpen(true)} className="glass size-9 text-ink" />
          <IconButton label="Search" onClick={() => setSearchOpen(true)} className="glass size-9 text-ink">
            <Search className="size-[18px]" />
          </IconButton>
          <IconButton label="Focus timer" onClick={() => setFocusOpen(true)} className="glass size-9 text-ink">
            <Timer className="size-[18px]" />
          </IconButton>
          <IconButton label="New task" onClick={() => openTask()} className="size-9 bg-accent text-accent-ink hover:bg-accent hover:text-accent-ink">
            <Plus className="size-[19px]" strokeWidth={2.5} />
          </IconButton>
        </div>
        </div>
      </header>

      <main className="md:pl-[264px]">
        {/* No exit animation: the next page starts rendering immediately instead of waiting ~220 ms. */}
        <div
          key={loc.pathname}
          className="page-enter mx-auto w-full max-w-[1120px] px-4 pt-4 pb-[calc(112px+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 md:px-8 md:pt-10 md:pb-16"
        >
          <Outlet />
        </div>
      </main>

      {/* Mobile — floating Liquid Glass tab bar */}
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(14px,env(safe-area-inset-bottom))] md:hidden">
        <div className="glass mx-auto grid h-[62px] max-w-md grid-cols-5 rounded-full p-1">
          {MOBILE_PRIMARY.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition-colors',
                  isActive ? 'text-accent' : 'text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="tab-active" className="absolute inset-0 rounded-full bg-fill-strong" transition={spring} />}
                  <n.icon className="relative size-[22px]" strokeWidth={isActive ? 2.2 : 1.8} />
                  <span className="relative">{n.label === 'Daily Planner' ? 'Planner' : n.label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button
            onClick={() => setMoreOpen(true)}
            className={cn('relative flex flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold', moreActive ? 'text-accent' : 'text-ink')}
          >
            {moreActive && <motion.span layoutId="tab-active" className="absolute inset-0 rounded-full bg-fill-strong" transition={spring} />}
            <MoreHorizontal className="relative size-[22px]" strokeWidth={1.8} />
            <span className="relative">More</span>
          </button>
        </div>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="More" size="sm">
        <div className="overflow-hidden rounded-[22px] bg-surface">
          {MOBILE_MORE.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              onClick={() => setMoreOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3.5 border-b border-line px-4 py-3.5 text-[17px] last:border-0',
                  isActive ? 'font-semibold text-accent' : 'active:bg-fill',
                )
              }
            >
              <span className="flex size-[30px] items-center justify-center rounded-[8px] bg-accent text-accent-ink">
                <n.icon className="size-[17px]" />
              </span>
              {n.label}
            </NavLink>
          ))}
        </div>
        <div className="mt-3">
          <StorageStatus />
        </div>
      </Modal>

      <NotificationCenter open={inboxOpen} onClose={() => setInboxOpen(false)} />
      <CommandPalette />
      <FocusTimerModal />
      <FocusPill />
      <ShortcutsHelp />
    </div>
  )
}
