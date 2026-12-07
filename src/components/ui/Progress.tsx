import { useEffect, useRef, useState } from 'react'
import { animate, m as motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'

export function AnimatedNumber({ value, suffix = '', className }: { value: number; suffix?: string; className?: string }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (reduce) {
      setShown(value)
      return
    }
    const c = animate(from.current, value, {
      duration: 0.6,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    })
    from.current = value
    return () => c.stop()
  }, [value, reduce])
  return (
    <span className={cn('tabular', className)}>
      {shown}
      {suffix}
    </span>
  )
}

export function ProgressBar({
  value,
  className,
  tone = 'ink',
  height = 6,
}: {
  value: number
  className?: string
  tone?: 'ink' | 'accent' | 'success'
  height?: number
}) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full bg-fill-strong', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className={cn(
          'h-full rounded-full',
          tone === 'ink' && 'bg-primary',
          tone === 'accent' && 'bg-accent',
          tone === 'success' && 'bg-success',
        )}
        initial={false}
        animate={{ width: `${v}%` }}
        transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      />
    </div>
  )
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 10,
  children,
  tone = 'ink',
}: {
  value: number
  size?: number
  stroke?: number
  children?: React.ReactNode
  tone?: 'ink' | 'accent' | 'success'
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'var(--fill-strong)' }} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          style={{ stroke: tone === 'success' ? 'var(--success)' : 'var(--accent)' }}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c - (v / 100) * c }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

/** Concentric rings in the style of Apple's Activity rings — one accent, graded by opacity. */
export const RING_OPACITY = [1, 0.74, 0.52, 0.34]

export function ActivityRings({
  values,
  size = 150,
  stroke = 13,
  gap = 3,
  children,
}: {
  values: number[]
  size?: number
  stroke?: number
  gap?: number
  children?: React.ReactNode
}) {
  const c = size / 2
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        {values.map((v, i) => {
          const r = c - stroke / 2 - i * (stroke + gap)
          if (r <= stroke / 2) return null
          const len = 2 * Math.PI * r
          const pct = Math.max(0, Math.min(100, v))
          const color = `color-mix(in srgb, var(--accent) ${RING_OPACITY[i % RING_OPACITY.length] * 100}%, transparent)`
          return (
            <g key={i}>
              <circle cx={c} cy={c} r={r} fill="none" style={{ stroke: 'var(--accent)' }} strokeOpacity={0.13} strokeWidth={stroke} />
              <motion.circle
                cx={c}
                cy={c}
                r={r}
                fill="none"
                style={{ stroke: color }}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={len}
                initial={{ strokeDashoffset: len }}
                animate={{ strokeDashoffset: pct === 0 ? len : len - (pct / 100) * len }}
                transition={{ duration: 1, delay: 0.08 * i, ease: [0.2, 0.8, 0.2, 1] }}
              />
            </g>
          )
        })}
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>}
    </div>
  )
}
