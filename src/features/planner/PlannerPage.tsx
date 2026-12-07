import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { CalendarClock, Inbox, Plus, Trash2, X } from 'lucide-react'
import type { Pillar, ScheduleItem } from '../../types'
import { useData } from '../../hooks/useData'
import { useUI } from '../../hooks/useUI'
import { usePlan, useTaskActions } from '../../hooks/useDomain'
import { PILLARS } from '../../lib/constants'
import { formatTime, relativeDay } from '../../lib/date'
import { uid } from '../../lib/id'
import { sortTasks } from '../../utils/stats'
import { Card, DateNav, EmptyState, PageHeader, Segmented, SectionLabel } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { TaskItem } from '../../components/TaskItem'
import { NightReview } from './NightReview'
import { MorningBriefing } from './MorningBriefing'
import { CalendarView } from './CalendarView'

type View = 'today' | 'night' | 'morning' | 'calendar'

export default function PlannerPage() {
  const [params, setParams] = useSearchParams()
  const view = (params.get('view') as View) || 'today'
  const setView = (v: View) => setParams(v === 'today' ? {} : { view: v }, { replace: true })

  return (
    <>
      <PageHeader
        title="Daily Planner"
        subtitle="Plan at night. Begin with intention. Review honestly."
        actions={
          <Segmented<View>
            layoutId="planner-view"
            value={view}
            onChange={setView}
            options={[
              { value: 'today', label: 'Day' },
              { value: 'night', label: 'Night' },
              { value: 'morning', label: 'Morning' },
              { value: 'calendar', label: 'Calendar' },
            ]}
          />
        }
      />
      {view === 'today' && <DayView />}
      {view === 'night' && <NightReview />}
      {view === 'morning' && <MorningBriefing />}
      {view === 'calendar' && <CalendarView />}
    </>
  )
}

function DayView() {
  const { db, today } = useData()
  const { openTask } = useUI()
  const { setRank } = useTaskActions()
  const [date, setDate] = useState(today)
  const [pillar, setPillar] = useState<Pillar | 'all'>('all')
  const [sort, setSort] = useState<'smart' | 'time' | 'priority'>('smart')

  const dayTasks = useMemo(() => {
    let ts = db.tasks.filter((t) => t.date === date && t.top_rank == null)
    if (pillar !== 'all') ts = ts.filter((t) => t.pillar === pillar)
    const sorted = sortTasks(ts)
    if (sort === 'time') sorted.sort((a, b) => (a.due_time ?? '99').localeCompare(b.due_time ?? '99'))
    if (sort === 'priority') {
      const o = { high: 0, medium: 1, low: 2 }
      sorted.sort((a, b) => o[a.priority] - o[b.priority])
    }
    return sorted
  }, [db.tasks, date, pillar, sort])

  const tops = db.tasks.filter((t) => t.date === date && t.top_rank != null).sort((a, b) => a.top_rank! - b.top_rank!)
  const carried = date === today ? sortTasks(db.tasks.filter((t) => t.date && t.date < today && !t.completed)) : []
  const inbox = sortTasks(db.tasks.filter((t) => !t.date && !t.completed))

  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <DateNav date={date} today={today} onChange={setDate} />
          <Button variant="primary" size="sm" icon={<Plus className="size-4" />} onClick={() => openTask(null, { date })}>
            Add task
          </Button>
        </div>

        <Card title="Top three" subtitle="The few things that matter most.">
          <ol className="-mx-2 flex flex-col gap-1">
            {[1, 2, 3].map((r) => {
              const t = tops.find((x) => x.top_rank === r)
              return t ? (
                <TaskItem key={r} task={t} />
              ) : (
                <li key={r} className="mx-2">
                  <button
                    onClick={() => openTask(null, { date, top_rank: r, priority: 'high' })}
                    className="flex w-full items-center gap-3 rounded-xl border border-dashed border-line-strong px-3 py-2.5 text-left text-[14px] text-subtle transition-colors hover:bg-fill hover:text-muted"
                  >
                    <span className="flex size-[22px] items-center justify-center rounded-full border border-dashed border-line-strong text-[11px]">
                      {r}
                    </span>
                    Set priority #{r}
                  </button>
                </li>
              )
            })}
          </ol>
        </Card>

        <Card
          title="Tasks"
          subtitle={`${dayTasks.filter((t) => t.completed).length} of ${dayTasks.length} done`}
          action={
            <select
              aria-label="Sort tasks"
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="h-8 cursor-pointer rounded-full bg-fill-strong px-3 text-[13px] font-medium outline-none"
            >
              <option value="smart">Smart order</option>
              <option value="time">By time</option>
              <option value="priority">By priority</option>
            </select>
          }
        >
          <Segmented<Pillar | 'all'>
            layoutId="day-pillar"
            className="mb-3"
            value={pillar}
            onChange={setPillar}
            options={[{ value: 'all', label: 'All' }, ...PILLARS.map((p) => ({ value: p.id, label: p.short }))]}
          />
          {dayTasks.length === 0 ? (
            <EmptyState compact title="Nothing else planned" message="Add a task, or keep the day light." />
          ) : (
            <ul className="-mx-2 flex flex-col">
              <AnimatePresence initial={false}>
                {dayTasks.map((t) => (
                  <TaskItem key={t.id} task={t} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Card>

        {carried.length > 0 && (
          <Card
            title="Unfinished from earlier days"
            subtitle="Nothing moves automatically — decide what each deserves."
          >
            <div className="-mx-2 flex flex-col">
              {carried.map((t) => (
                <div key={t.id} className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
                  <ul className="min-w-0 flex-1">
                    <TaskItem task={t} showDate />
                  </ul>
                  <Button size="sm" variant="ghost" className="-mt-1.5 mb-1.5 ml-[38px] self-start sm:m-0 sm:self-auto" onClick={() => setRank(t, null, today)}>
                    Move to today
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <SchedulePanel date={date} />
        <ObjectivesPanel date={date} />
        <Card title="Inbox" subtitle="Tasks without a date">
          {inbox.length === 0 ? (
            <EmptyState compact icon={<Inbox />} title="Inbox is clear" />
          ) : (
            <ul className="-mx-2 flex flex-col">
              {inbox.slice(0, 8).map((t) => (
                <TaskItem key={t.id} task={t} compact />
              ))}
            </ul>
          )}
          <Button size="sm" variant="ghost" className="mt-2 -ml-2" icon={<Plus className="size-4" />} onClick={() => openTask(null, { date: null })}>
            Add to inbox
          </Button>
        </Card>
      </div>
    </div>
  )
}

export function SchedulePanel({ date, editable = true }: { date: string; editable?: boolean }) {
  const { plan, save } = usePlan(date)
  const { today } = useData()
  const [time, setTime] = useState('09:00')
  const [label, setLabel] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const items = [...(plan?.schedule ?? [])].sort((a, b) => a.time.localeCompare(b.time))

  function add(e: React.FormEvent) {
    e.preventDefault()
    if (!label.trim()) return setErr('Describe the block.')
    if (!time) return setErr('Pick a time.')
    setErr(null)
    const next: ScheduleItem[] = [...(plan?.schedule ?? []), { id: uid(), time, label: label.trim() }]
    save({ schedule: next })
    setLabel('')
  }

  return (
    <Card title="Schedule" subtitle={relativeDay(date, today)}>
      {items.length === 0 ? (
        <p className="py-2 text-[14px] text-subtle">No time blocks planned.</p>
      ) : (
        <ul className="relative flex flex-col gap-0.5 before:absolute before:top-2 before:bottom-2 before:left-[52px] before:w-px before:bg-line">
          {items.map((s) => (
            <li key={s.id} className="group relative flex items-center gap-4 py-1.5">
              <span className="tabular w-[44px] shrink-0 text-right text-[12.5px] text-muted">{formatTime(s.time).replace(' ', ' ')}</span>
              <span className="relative z-10 size-2 shrink-0 rounded-full bg-primary ring-4 ring-surface" />
              <span className="min-w-0 flex-1 truncate text-[14.5px]">{s.label}</span>
              {editable && (
                <IconButton
                  label={`Remove ${s.label}`}
                  className="size-7 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                  onClick={() => save({ schedule: (plan?.schedule ?? []).filter((x) => x.id !== s.id) })}
                >
                  <X className="size-3.5" />
                </IconButton>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <form onSubmit={add} className="mt-3 flex gap-2">
          <input
            type="time"
            aria-label="Block time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="h-9 w-[132px] shrink-0 rounded-lg sm:w-[112px] border border-transparent bg-fill-strong px-2 text-[13.5px] outline-none focus:border-accent"
          />
          <input
            aria-label="Block description"
            placeholder="Deep work, client call…"
            value={label}
            onChange={(e) => {
              setLabel(e.target.value)
              setErr(null)
            }}
            className="h-9 min-w-0 flex-1 rounded-lg border border-transparent bg-fill-strong px-3 text-[13.5px] outline-none placeholder:text-subtle focus:border-accent"
          />
          <IconButton label="Add block" type="submit" className="size-9 bg-fill-strong text-ink">
            <CalendarClock className="size-4" />
          </IconButton>
        </form>
      )}
      {err && <p className="mt-1.5 text-[12.5px] text-danger">{err}</p>}
    </Card>
  )
}

function ObjectivesPanel({ date }: { date: string }) {
  const { plan, save } = usePlan(date)
  const rows: [string, string | undefined][] = [
    ['Focus', plan?.focus],
    ['Spiritual intention', plan?.spiritual_intention],
    ['Quran', plan?.quran_objective],
    ['Company', plan?.company_objective],
    ['Learning', plan?.learning_objective],
    ['Habits', plan?.habits_note],
    ['Notes', plan?.notes],
  ]
  const filled = rows.filter(([, v]) => v && v.trim())
  return (
    <Card
      title="Objectives"
      action={
        plan && filled.length > 0 ? (
          <IconButton
            label="Clear objectives"
            className="size-7"
            onClick={() =>
              save({ focus: '', spiritual_intention: '', quran_objective: '', company_objective: '', learning_objective: '', habits_note: '', notes: '' })
            }
          >
            <Trash2 className="size-3.5" />
          </IconButton>
        ) : undefined
      }
    >
      {filled.length === 0 ? (
        <p className="text-[14px] text-subtle">Set objectives during night review.</p>
      ) : (
        <dl className="flex flex-col gap-3">
          {filled.map(([k, v]) => (
            <div key={k}>
              <SectionLabel className="mb-0.5">{k}</SectionLabel>
              <dd className="text-[14.5px] leading-relaxed whitespace-pre-line">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  )
}
