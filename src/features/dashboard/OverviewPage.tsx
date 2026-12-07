import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { ArrowRight, BookOpen, Moon, Plus, Sun, Target, Timer } from 'lucide-react'
import { useData } from '../../hooks/useData'
import { useUI } from '../../hooks/useUI'
import { useSalah } from '../../hooks/useDomain'
import { PILLARS, PRAYERS, QUOTES } from '../../lib/constants'
import { dayOfYear, fmt, greeting, nowHM } from '../../lib/date'
import { cn } from '../../lib/cn'
import {
  habitsDueToday,
  money,
  overallProgress,
  pct,
  payState,
  pillarProgress,
  salahFor,
  sortTasks,
  tasksOn,
  topPriorities,
} from '../../utils/stats'
import { Card, Badge, EmptyState } from '../../components/ui/Misc'
import { ActivityRings, AnimatedNumber, ProgressBar, RING_OPACITY } from '../../components/ui/Progress'
import { Button } from '../../components/ui/Button'
import { TaskItem } from '../../components/TaskItem'

export function OverviewPage() {
  const { db, today, hour, profile, tz } = useData()
  const { openTask, setFocusOpen } = useUI()
  const setSalah = useSalah()

  const plan = db.daily_plans.find((p) => p.date === today)
  const tops = topPriorities(db, today)
  const todays = sortTasks(tasksOn(db, today))
  const others = todays.filter((t) => t.top_rank == null)
  const pillars = pillarProgress(db, today)
  const overall = overallProgress(pillars)
  const salah = salahFor(db.salah_records, today)
  const quran = db.quran_records.filter((q) => q.date === today)
  const quranPages = quran.reduce((a, q) => a + q.pages, 0)
  const quranMin = quran.reduce((a, q) => a + q.minutes, 0)
  const habits = habitsDueToday(db, today)
  const learnedToday = db.learning_entries.filter((l) => l.date === today).length
  const focusMin = db.focus_sessions.filter((f) => f.date === today).reduce((a, f) => a + f.minutes, 0)

  const activeClients = db.clients.filter((c) => c.status === 'active').length
  const empPending = db.employee_payments.filter((p) => payState(p, today) !== 'paid')
  const empOverdue = empPending.filter((p) => payState(p, today) === 'overdue').length
  const cliPending = db.client_payments.filter((p) => payState(p, today) !== 'paid')
  const cliPendingAmt = cliPending.reduce((a, p) => a + p.amount, 0)
  const bizTasks = todays.filter((t) => t.pillar === 'company')

  const narrow = useNarrow()
  const doy = dayOfYear(today)
  const quote = QUOTES[doy % QUOTES.length]
  // Real entries only: the most recent thing you saved to your library.
  const latestLearning = db.learning_entries.reduce<(typeof db.learning_entries)[number] | null>(
    (best, e) => (!best || e.date > best.date || (e.date === best.date && e.created_at > best.created_at) ? e : best),
    null,
  )

  const name = profile.display_name.trim()
  const focus = plan?.focus?.trim() || profile.focus_statement

  const isNight = hour >= 21 || hour < 2
  const isMorning = hour >= 5 && hour < 12 && !plan?.started_at

  return (
    <div className="flex flex-col gap-5">
      <header className="mb-3 sm:mb-5">
        <p className="text-[13px] font-semibold tracking-wide text-muted uppercase">{fmt(today, 'EEEE, d MMMM')}</p>
        <h1 className="large-title mt-0.5 sm:text-[40px] sm:leading-[46px]">
          {greeting(hour)}
          {name ? `, ${name}` : ''}.
        </h1>
        {focus && <p className="mt-2 max-w-2xl text-[16px] text-muted sm:text-[17px]">{focus}</p>}
      </header>

      {(isNight || isMorning) && (
        <Link
          to={isNight ? '/planner?view=night' : '/planner?view=morning'}
          className="group flex items-center gap-4 rounded-[26px] bg-accent p-4 text-accent-ink shadow-soft transition-[filter] hover:brightness-110 sm:p-5"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-white/20">
            {isNight ? <Moon className="size-5" /> : <Sun className="size-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold">{isNight ? 'Night planning' : 'Morning briefing'}</span>
            <span className="block text-[14px] opacity-85">
              {isNight ? 'Review today and set tomorrow’s top three.' : 'Look over your plan and start your day.'}
            </span>
          </span>
          <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <Card
          title="Today’s priorities"
          subtitle={tops.length ? `${tops.filter((t) => t.completed).length} of ${tops.length} complete` : undefined}
          action={
            <Button size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => openTask(null, { date: today, top_rank: Math.min(3, tops.length + 1) })}>
              Add
            </Button>
          }
        >
          {tops.length === 0 ? (
            <EmptyState
              compact
              icon={<Target />}
              title="No top priorities set"
              message="Choose up to three things that would make today a success."
              action={
                <Link to="/planner?view=night" className="text-sm font-medium text-accent hover:underline">
                  Plan priorities
                </Link>
              }
            />
          ) : (
            <ul className="-mx-2 flex flex-col">
              <AnimatePresence initial={false}>
                {tops.map((t) => (
                  <TaskItem key={t.id} task={t} />
                ))}
              </AnimatePresence>
            </ul>
          )}
          {others.length > 0 && (
            <Link to="/planner" className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-medium text-muted hover:text-ink">
              {others.filter((t) => !t.completed).length} more open task{others.filter((t) => !t.completed).length === 1 ? '' : 's'} today
              <ArrowRight className="size-3.5" />
            </Link>
          )}
        </Card>

        <Card title="Daily progress" subtitle={`${overall.done} of ${overall.total} planned items`}>
          <div className="flex items-center gap-4 min-[375px]:gap-6">
            <ActivityRings values={PILLARS.map((p) => pct(pillars[p.id]))} size={narrow ? 112 : 140} stroke={narrow ? 10 : 12}>
              <AnimatedNumber value={pct(overall)} suffix="%" className="text-[22px] font-bold tracking-tight" />
            </ActivityRings>
            <ul className="flex min-w-0 flex-1 flex-col gap-3">
              {PILLARS.map((p, i) => (
                <li key={p.id} className="flex items-center gap-2.5">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: `color-mix(in srgb, var(--accent) ${RING_OPACITY[i] * 100}%, transparent)` }}
                  />
                  <span className="min-w-0 flex-1 truncate text-[14px]">{p.short}</span>
                  <span className="tabular text-[14px] font-semibold">
                    {pillars[p.id].done}
                    <span className="font-normal text-muted">/{pillars[p.id].total}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <Card
          title="Deen"
          action={
            <Link to="/deen" className="text-[15px] text-accent hover:opacity-70">
              Open
            </Link>
          }
        >
          <div className="flex justify-between gap-1">
            {PRAYERS.map((p) => {
              const done = !!salah[p.id]?.completed
              return (
                <button
                  key={p.id}
                  onClick={() =>
                    setSalah(today, p.id, {
                      completed: !done,
                      time: !done ? nowHM(tz).hm : null,
                    })
                  }
                  className="group flex flex-1 flex-col items-center gap-1.5"
                  aria-pressed={done}
                  aria-label={`${p.label} ${done ? 'completed' : 'not completed'}`}
                >
                  <span
                    className={cn(
                      'flex size-9 items-center justify-center rounded-full border-[1.5px] text-[11px] font-semibold transition-all duration-200 group-active:scale-90',
                      done ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong text-muted group-hover:border-muted',
                    )}
                  >
                    {p.label[0]}
                  </span>
                  <span className="text-[11.5px] text-muted">{p.label}</span>
                </button>
              )
            })}
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-[13.5px]">
            <span className="text-muted">Quran today</span>
            <span className="font-medium">
              {quranPages || quranMin ? `${quranPages} pages · ${quranMin} min` : plan?.quran_objective ? 'Not yet' : '—'}
            </span>
          </div>
          {plan?.quran_objective && <p className="mt-1 text-[12.5px] text-subtle">Objective: {plan.quran_objective}</p>}
        </Card>

        <Card
          title="Company"
          action={
            <Link to="/company" className="text-[15px] text-accent hover:opacity-70">
              Open
            </Link>
          }
        >
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
            <div>
              <dt className="text-[12.5px] text-muted">Active clients</dt>
              <dd className="mt-0.5 text-[22px] font-semibold tracking-tight">
                <AnimatedNumber value={activeClients} />
              </dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-muted">Business tasks</dt>
              <dd className="mt-0.5 text-[22px] font-semibold tracking-tight">
                <AnimatedNumber value={bizTasks.filter((t) => t.completed).length} />
                <span className="text-[15px] text-subtle">/{bizTasks.length}</span>
              </dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-muted">Salaries pending</dt>
              <dd className="mt-0.5 flex items-center gap-2 text-[22px] font-semibold tracking-tight">
                <AnimatedNumber value={empPending.length} />
                {empOverdue > 0 && <Badge tone="danger">{empOverdue} overdue</Badge>}
              </dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-muted">Receivables</dt>
              <dd className="mt-0.5 truncate text-[17px] font-semibold tracking-tight" title={money(cliPendingAmt, profile.currency)}>
                {money(cliPendingAmt, profile.currency)}
              </dd>
            </div>
          </dl>
        </Card>

        <Card
          title="Personal"
          action={
            <Link to="/habits" className="text-[15px] text-accent hover:opacity-70">
              Open
            </Link>
          }
        >
          <div className="flex flex-col gap-4">
            <div>
              <div className="mb-1.5 flex justify-between text-[13.5px]">
                <span className="text-muted">Habits</span>
                <span className="tabular font-medium">
                  {habits.filter((h) => h.done).length}/{habits.length}
                </span>
              </div>
              <ProgressBar value={habits.length ? (habits.filter((h) => h.done).length / habits.length) * 100 : 0} height={5} />
            </div>
            <Link to="/knowledge" className="flex items-center justify-between text-[13.5px] hover:opacity-80">
              <span className="flex items-center gap-2 text-muted">
                <BookOpen className="size-4" /> Learning logged
              </span>
              <span className="font-medium">{learnedToday || '—'}</span>
            </Link>
            <button onClick={() => setFocusOpen(true)} className="flex items-center justify-between text-[13.5px] hover:opacity-80">
              <span className="flex items-center gap-2 text-muted">
                <Timer className="size-4" /> Focus time
              </span>
              <span className="font-medium">{focusMin ? `${focusMin} min` : 'Start'}</span>
            </button>
          </div>
        </Card>
      </div>

      <section className="glass grid gap-5 rounded-[26px] p-5 sm:grid-cols-[1.3fr_1fr] sm:p-6">
        <figure>
          <blockquote className="text-[19px] leading-snug font-semibold tracking-[-0.02em]">“{quote.text}”</blockquote>
          <figcaption className="mt-1.5 text-[13px] text-muted">— {quote.author}</figcaption>
        </figure>
        <div className="min-w-0 sm:border-l sm:border-line sm:pl-5">
          <p className="text-[12px] font-semibold tracking-wide text-accent uppercase">From your library</p>
          {latestLearning ? (
            <Link to="/knowledge" className="mt-1.5 block hover:opacity-80">
              <p className="text-[14.5px] font-semibold break-words">{(latestLearning.title ?? '').trim() || latestLearning.topic}</p>
              <p className="mt-0.5 line-clamp-3 text-[14px] leading-relaxed text-muted">{latestLearning.takeaway || latestLearning.learned}</p>
            </Link>
          ) : (
            <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
              Nothing saved yet.{' '}
              <Link to="/knowledge" className="font-medium text-accent">
                Add your first insight
              </Link>
            </p>
          )}
        </div>
      </section>
    </div>
  )
}

/** True on very small phones (< 360px wide). */
function useNarrow() {
  const q = '(max-width: 359px)'
  const [narrow, setNarrow] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const mq = matchMedia(q)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow
}
