import type { ReactNode } from 'react'
import { m as motion } from 'framer-motion'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../lib/cn'
import { fmt, relativeDay, shiftDate } from '../../lib/date'
import { IconButton } from './Button'

export function Card({
  children,
  className,
  title,
  action,
  subtitle,
  as: Tag = 'section',
}: {
  children: ReactNode
  className?: string
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  as?: 'section' | 'div' | 'article'
}) {
  return (
    <Tag className={cn('glass-card min-w-0 rounded-[26px] p-4 min-[375px]:p-5 sm:rounded-[28px] sm:p-6', className)}>
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="t-headline sm:text-[19px] sm:leading-6">{title}</h2>}
            {subtitle && <p className="t-footnote mt-0.5 text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </Tag>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  eyebrow?: ReactNode
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-0.5 text-[13px] font-semibold tracking-wide text-muted uppercase">{eyebrow}</p>}
        <h1 className="t-large sm:text-[40px] sm:leading-[46px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-muted sm:text-[17px]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'success' | 'warn' | 'danger' | 'accent'
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold whitespace-nowrap',
        tone === 'neutral' && 'bg-fill-strong text-muted',
        tone === 'success' && 'bg-success-soft text-success',
        tone === 'warn' && 'bg-warn-soft text-warn',
        tone === 'danger' && 'bg-danger-soft text-danger',
        tone === 'accent' && 'bg-accent-soft text-accent',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function EmptyState({
  icon,
  title,
  message,
  action,
  compact,
}: {
  icon?: ReactNode
  title: string
  message?: string
  action?: ReactNode
  compact?: boolean
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'py-6' : 'py-12')}>
      {icon && (
        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent [&>svg]:size-5">
          {icon}
        </div>
      )}
      <p className="t-headline">{title}</p>
      {message && <p className="t-subhead mt-1 max-w-sm text-muted">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn('inline-block size-5 animate-spin rounded-full border-2 border-fill-strong border-t-accent', className)}
      aria-label="Loading"
    />
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  layoutId,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
  layoutId: string
}) {
  return (
    <div
      role="tablist"
      className={cn('scrollbar-none flex w-full overflow-x-auto rounded-full bg-fill-strong p-[3px] sm:inline-flex sm:w-auto', className)}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative h-[32px] min-w-fit flex-1 shrink-0 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap transition-colors sm:h-[30px] sm:flex-none sm:px-4',
              active ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-full bg-surface shadow-[0_3px_8px_rgba(0,0,0,0.12),0_1px_1px_rgba(0,0,0,0.04)] dark:bg-[#636366]"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function CheckCircle({
  checked,
  onChange,
  label,
  size = 22,
  className,
}: {
  checked: boolean
  onChange: () => void
  label: string
  size?: number
  className?: string
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      style={{ width: size, height: size }}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-200 before:absolute before:-inset-[11px] before:content-[''] active:scale-90",
        checked ? 'border-accent bg-accent text-accent-ink' : 'border-subtle hover:border-accent',
        className,
      )}
    >
      <motion.span
        initial={false}
        animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
        transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      >
        <Check strokeWidth={3} style={{ width: size * 0.55, height: size * 0.55 }} />
      </motion.span>
    </button>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-300',
        checked ? 'bg-success' : 'bg-fill-strong',
      )}
    >
      <motion.span
        className="size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)]"
        animate={{ x: checked ? 20 : 0 }}
        transition={{ type: 'spring', stiffness: 600, damping: 35 }}
      />
    </button>
  )
}

export function DateNav({ date, today, onChange }: { date: string; today: string; onChange: (d: string) => void }) {
  return (
    <div className="glass flex items-center gap-0.5 rounded-full p-1">
      <IconButton label="Previous day" onClick={() => onChange(shiftDate(date, -1))} className="size-8 text-accent">
        <ChevronLeft className="size-4" />
      </IconButton>
      <label className="relative min-w-[118px] cursor-pointer px-1 text-center text-[15px] font-semibold">
        <span>
          {relativeDay(date, today)}
          {date !== today && relativeDay(date, today) !== fmt(date, 'd MMM') && (
            <span className="ml-1.5 text-muted">{fmt(date, 'd MMM')}</span>
          )}
        </span>
        <input
          type="date"
          aria-label="Pick a date"
          value={date}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      <IconButton label="Next day" onClick={() => onChange(shiftDate(date, 1))} className="size-8 text-accent">
        <ChevronRight className="size-4" />
      </IconButton>
      {date !== today && (
        <button
          onClick={() => onChange(today)}
          className="h-8 rounded-full bg-accent-soft px-3 text-[13px] font-semibold text-accent"
        >
          Today
        </button>
      )}
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[13px] text-muted">{label}</p>
      <p className="mt-1 text-[24px] leading-tight font-bold tracking-[-0.02em]">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[12.5px] text-subtle">{hint}</p>}
    </div>
  )
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cn('mb-2 text-[13px] font-medium tracking-[0.01em] text-muted uppercase', className)}>{children}</h3>
}

/** Lightweight placeholder shown while a page chunk loads — matches the page header + card rhythm. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse">
      <div className="mb-7 sm:mb-9">
        <div className="h-9 w-48 rounded-xl bg-fill-strong sm:h-11" />
        <div className="mt-3 h-4 w-72 max-w-full rounded-lg bg-fill" />
      </div>
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="glass-card h-48 rounded-[28px]" />
        ))}
      </div>
    </div>
  )
}
