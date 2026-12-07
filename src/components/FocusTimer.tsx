import { useState } from 'react'
import { AnimatePresence, m as motion } from 'framer-motion'
import { Pause, Play, Square, Timer } from 'lucide-react'
import type { Pillar } from '../types'
import { PILLARS } from '../lib/constants'
import { cn } from '../lib/cn'
import { useUI } from '../hooks/useUI'
import { useData } from '../hooks/useData'
import { Button } from './ui/Button'
import { Input, Select } from './ui/Field'
import { Modal } from './ui/Modal'
import { ProgressRing } from './ui/Progress'

const PRESETS = [15, 25, 45, 60, 90]

function clock(ms: number) {
  const m = Math.floor(ms / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function FocusTimerModal() {
  const { focusOpen, setFocusOpen, focus, startFocus, pauseFocus, resumeFocus, stopFocus } = useUI()
  const { db, today } = useData()
  const [minutes, setMinutes] = useState(25)
  const [custom, setCustom] = useState('')
  const [label, setLabel] = useState('')
  const [pillar, setPillar] = useState<Pillar>('self')
  const [error, setError] = useState<string | null>(null)

  const todayMinutes = db.focus_sessions.filter((s) => s.date === today).reduce((a, s) => a + s.minutes, 0)
  const pctLeft = focus.running ? 100 - (focus.remainingMs / (focus.minutes * 60_000)) * 100 : 0

  function start() {
    const m = custom ? Number(custom) : minutes
    if (!Number.isFinite(m) || m < 1 || m > 240) return setError('Choose between 1 and 240 minutes.')
    setError(null)
    startFocus(Math.round(m), label, pillar)
  }

  return (
    <Modal open={focusOpen} onClose={() => setFocusOpen(false)} title="Focus session" size="sm">
      {focus.running ? (
        <div className="flex flex-col items-center gap-6 py-4">
          <ProgressRing value={pctLeft} size={200} stroke={8} tone="accent">
            <span className="tabular text-[44px] font-light tracking-tight">{clock(focus.remainingMs)}</span>
            <span className="mt-1 max-w-[140px] truncate text-[13px] text-muted">{focus.label || 'Focus'}</span>
          </ProgressRing>
          <div className="flex gap-2">
            {focus.paused ? (
              <Button variant="primary" icon={<Play className="size-4" />} onClick={resumeFocus}>
                Resume
              </Button>
            ) : (
              <Button icon={<Pause className="size-4" />} onClick={pauseFocus}>
                Pause
              </Button>
            )}
            <Button variant="ghost" icon={<Square className="size-4" />} onClick={() => stopFocus(true)}>
              End &amp; save
            </Button>
          </div>
          <button className="text-[13px] text-subtle hover:text-danger" onClick={() => stopFocus(false)}>
            Discard session
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pt-1">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => {
                  setMinutes(p)
                  setCustom('')
                }}
                className={cn(
                  'h-10 min-w-14 rounded-xl border px-3 text-sm font-medium transition-colors',
                  minutes === p && !custom
                    ? 'border-primary bg-primary text-primary-ink'
                    : 'border-line-strong hover:bg-fill',
                )}
              >
                {p}m
              </button>
            ))}
          </div>
          <Input
            label="Custom minutes"
            type="number"
            min={1}
            max={240}
            inputMode="numeric"
            placeholder="e.g. 50"
            value={custom}
            error={error}
            onChange={(e) => setCustom(e.target.value)}
          />
          <Input label="What are you focusing on?" placeholder="Proposal draft" value={label} onChange={(e) => setLabel(e.target.value)} />
          <Select
            label="Pillar"
            value={pillar}
            onChange={(e) => setPillar(e.target.value as Pillar)}
            options={PILLARS.map((p) => ({ value: p.id, label: p.label }))}
          />
          <Button variant="primary" size="lg" icon={<Play className="size-4" />} onClick={start}>
            Start focus
          </Button>
          <p className="text-center text-[13px] text-muted">
            {todayMinutes > 0 ? `${todayMinutes} focused minutes today` : 'No focus sessions yet today'}
          </p>
        </div>
      )}
    </Modal>
  )
}

export function FocusPill() {
  const { focus, setFocusOpen } = useUI()
  return (
    <AnimatePresence>
      {focus.running && (
        <motion.button
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.95 }}
          onClick={() => setFocusOpen(true)}
          className="fixed right-4 bottom-[calc(86px+max(14px,env(safe-area-inset-bottom)))] z-40 flex items-center gap-2 rounded-full bg-accent py-2.5 pr-4 pl-3.5 text-[15px] font-semibold text-accent-ink shadow-pop md:bottom-6"
          aria-label="Open focus timer"
        >
          <Timer className={cn('size-4', !focus.paused && 'animate-pulse')} />
          <span className="tabular">{clock(focus.remainingMs)}</span>
          {focus.paused && <span className="opacity-70">Paused</span>}
        </motion.button>
      )}
    </AnimatePresence>
  )
}
