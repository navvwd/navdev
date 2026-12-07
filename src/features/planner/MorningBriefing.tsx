import { useNavigate } from 'react-router-dom'
import { m as motion } from 'framer-motion'
import { ArrowRight, Sun } from 'lucide-react'
import { useData } from '../../hooks/useData'
import { usePlan, useSalah, useHabitLog } from '../../hooks/useDomain'
import { useToast } from '../../hooks/useToast'
import { PRAYERS, QUOTES } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { dayOfYear, fmt, nowHM } from '../../lib/date'
import { habitsDueToday, salahFor, sortTasks, topPriorities } from '../../utils/stats'
import { CheckCircle, EmptyState, SectionLabel } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { TaskItem } from '../../components/TaskItem'
import { SchedulePanel } from './PlannerPage'

const fade = (i: number) => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4, delay: 0.05 * i, ease: [0.2, 0.8, 0.2, 1] as const },
})

export function MorningBriefing() {
  const { db, today, tz, profile } = useData()
  const { plan, save } = usePlan(today)
  const setSalah = useSalah()
  const logHabit = useHabitLog()
  const { toast } = useToast()
  const nav = useNavigate()

  const tops = topPriorities(db, today)
  const pending = sortTasks(
    db.tasks.filter((t) => !t.completed && t.top_rank == null && t.date != null && t.date <= today),
  )
  const salah = salahFor(db.salah_records, today)
  const habits = habitsDueToday(db, today)
  const companyTasks = pending.filter((t) => t.pillar === 'company')
  const quote = QUOTES[(dayOfYear(today) + 7) % QUOTES.length]

  const start = async () => {
    if (await save({ started_at: new Date().toISOString() })) {
      toast('Bismillah — have a focused day.')
      nav('/')
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <motion.header {...fade(0)} className="pt-2 text-center">
        <Sun className="mx-auto mb-3 size-6 text-muted" />
        <p className="text-[13px] font-medium tracking-wide text-muted uppercase">{fmt(today, 'EEEE')}</p>
        <h2 className="mt-1 text-[34px] leading-tight font-semibold tracking-[-0.025em] sm:text-[42px]">{fmt(today, 'd MMMM yyyy')}</h2>
        {(plan?.focus || profile.focus_statement) && (
          <p className="mx-auto mt-3 max-w-xl text-[17px] text-muted">{plan?.focus || profile.focus_statement}</p>
        )}
      </motion.header>

      <motion.section {...fade(1)} className="glass-card rounded-[28px] p-6">
        <SectionLabel>Top three</SectionLabel>
        {tops.length === 0 ? (
          <EmptyState compact title="No priorities set last night" message="Pick them now from the Day view or Night review." />
        ) : (
          <ul className="-mx-2 flex flex-col">
            {tops.map((t) => (
              <TaskItem key={t.id} task={t} />
            ))}
          </ul>
        )}
      </motion.section>

      <div className="grid gap-6 md:grid-cols-2">
        <motion.div {...fade(2)}>
          <SchedulePanel date={today} />
        </motion.div>

        <motion.section {...fade(3)} className="glass-card rounded-[28px] p-5 sm:p-6">
          <SectionLabel>Salah</SectionLabel>
          <ul className="flex flex-col">
            {PRAYERS.map((p) => {
              const r = salah[p.id]
              return (
                <li key={p.id} className="flex items-center gap-3 py-1.5">
                  <CheckCircle
                    checked={!!r?.completed}
                    label={`${p.label} prayed`}
                    onChange={() => setSalah(today, p.id, { completed: !r?.completed, time: r?.completed ? null : nowHM(tz).hm })}
                  />
                  <span className="flex-1 text-[15px]">{p.label}</span>
                  <span className="text-[13px] text-subtle" lang="ar" dir="rtl">
                    {p.arabic}
                  </span>
                </li>
              )
            })}
          </ul>
          <div className="mt-3 border-t border-line pt-3">
            <SectionLabel className="mb-1">Quran objective</SectionLabel>
            <p className="text-[14.5px]">{plan?.quran_objective || <span className="text-subtle">Not set</span>}</p>
            {plan?.spiritual_intention && (
              <>
                <SectionLabel className="mt-3 mb-1">Intention</SectionLabel>
                <p className="text-[14.5px]">{plan.spiritual_intention}</p>
              </>
            )}
          </div>
        </motion.section>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <motion.section {...fade(4)} className="glass-card rounded-[28px] p-5 sm:p-6">
          <SectionLabel>Company</SectionLabel>
          {plan?.company_objective && <p className="mb-2 text-[14.5px]">{plan.company_objective}</p>}
          {companyTasks.length ? (
            <ul className="-mx-2 flex flex-col">
              {companyTasks.slice(0, 5).map((t) => (
                <TaskItem key={t.id} task={t} compact showPillar={false} showDate />
              ))}
            </ul>
          ) : (
            !plan?.company_objective && <p className="text-[14px] text-subtle">No company tasks scheduled.</p>
          )}
          <SectionLabel className="mt-4 mb-1">Learning objective</SectionLabel>
          <p className="text-[14.5px]">{plan?.learning_objective || <span className="text-subtle">Not set</span>}</p>
        </motion.section>

        <motion.section {...fade(5)} className="glass-card rounded-[28px] p-5 sm:p-6">
          <SectionLabel>Habits</SectionLabel>
          {plan?.habits_note && <p className="mb-2 text-[14px] text-muted">{plan.habits_note}</p>}
          {habits.length === 0 ? (
            <p className="text-[14px] text-subtle">No habits due today.</p>
          ) : (
            <ul className="flex flex-col">
              {habits.map(({ habit, done }) => (
                <li key={habit.id} className="flex items-center gap-3 py-1.5">
                  <CheckCircle
                    checked={done}
                    label={habit.name}
                    onChange={() => logHabit(habit, today, done ? 0 : Math.max(1, habit.target))}
                  />
                  <span className={cn('text-[15px]', done && 'text-subtle line-through')}>{habit.name}</span>
                </li>
              ))}
            </ul>
          )}
        </motion.section>
      </div>

      {pending.filter((t) => t.pillar !== 'company').length > 0 && (
        <motion.section {...fade(6)} className="glass-card rounded-[28px] p-5 sm:p-6">
          <SectionLabel>Other pending tasks</SectionLabel>
          <ul className="-mx-2 flex flex-col">
            {pending
              .filter((t) => t.pillar !== 'company')
              .slice(0, 8)
              .map((t) => (
                <TaskItem key={t.id} task={t} compact showDate />
              ))}
          </ul>
        </motion.section>
      )}

      <motion.figure {...fade(7)} className="px-4 py-2 text-center">
        <blockquote className="text-[17px] leading-relaxed font-medium tracking-tight">“{quote.text}”</blockquote>
        <figcaption className="mt-1.5 text-[13px] text-muted">— {quote.author}</figcaption>
      </motion.figure>

      <motion.div {...fade(8)} className="flex flex-col items-center gap-2 pb-4">
        <Button variant="primary" size="lg" className="min-w-[220px]" onClick={start} icon={<ArrowRight className="size-4" />}>
          {plan?.started_at ? 'Back to my day' : 'Start my day'}
        </Button>
        {plan?.started_at && (
          <p className="text-[13px] text-muted">
            Started at {new Date(plan.started_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: tz })}
          </p>
        )}
      </motion.div>
    </div>
  )
}
