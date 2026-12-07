import { useEffect, useState } from 'react'
import { m as motion } from 'framer-motion'
import { Check, CheckCircle2, Moon, Plus } from 'lucide-react'
import type { CompanyCategory, Task } from '../../types'
import { useData } from '../../hooks/useData'
import { usePlan, useReview, useTaskActions, newTask } from '../../hooks/useDomain'
import { useToast } from '../../hooks/useToast'
import { COMPANY_CATEGORIES, COMPANY_CATEGORY_LABEL } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { fmt, shiftDate } from '../../lib/date'
import { sortTasks } from '../../utils/stats'
import { CheckCircle, EmptyState } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { TextArea } from '../../components/ui/Field'
import { ProgressBar } from '../../components/ui/Progress'
import { TaskItem } from '../../components/TaskItem'

const STEPS = [
  { id: 'done', label: 'Completed today' },
  { id: 'open', label: 'Unfinished tasks' },
  { id: 'top3', label: 'Tomorrow’s top three' },
  { id: 'company', label: 'Company tasks' },
  { id: 'intentions', label: 'Objectives & intentions' },
  { id: 'reflect', label: 'Reflection' },
] as const
type StepId = (typeof STEPS)[number]['id']

export function NightReview() {
  const { db, today, hour, update, insert } = useData()
  const { toast } = useToast()
  // After midnight (before 4 AM) the review still belongs to the day that just ended.
  const reviewDate = hour < 4 ? shiftDate(today, -1) : today
  const tomorrow = shiftDate(reviewDate, 1)
  const { review, save: saveReview } = useReview(reviewDate)
  const { plan, save: savePlan } = usePlan(tomorrow)
  const { setRank } = useTaskActions()

  const steps = new Set(review?.steps_done ?? [])
  const toggleStep = (id: StepId, on?: boolean) => {
    const next = new Set(steps)
    if (on ?? !next.has(id)) next.add(id)
    else next.delete(id)
    saveReview({ steps_done: [...next] })
  }
  const progress = (steps.size / STEPS.length) * 100

  const dayTasks = db.tasks.filter((t) => t.date === reviewDate)
  const done = sortTasks(dayTasks.filter((t) => t.completed))
  const open = sortTasks(db.tasks.filter((t) => t.date && t.date <= reviewDate && !t.completed))
  const tomorrowTasks = db.tasks.filter((t) => t.date === tomorrow)
  const tomorrowTops = tomorrowTasks.filter((t) => t.top_rank != null)
  const companyTomorrow = sortTasks(tomorrowTasks.filter((t) => t.pillar === 'company'))

  const finish = async () => {
    const t = new Date().toISOString()
    await saveReview({ completed_at: t, steps_done: STEPS.map((s) => s.id) })
    await savePlan({ planned_at: t })
    toast('Night review complete. Rest well.')
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
      {/* Progress rail */}
      <aside className="lg:sticky lg:top-8 lg:self-start">
        <div className="glass-card rounded-[28px] p-5">
          <div className="mb-1 flex items-center gap-2 text-[13px] text-muted">
            <Moon className="size-4" />
            {fmt(reviewDate, 'EEE d MMM')} → {fmt(tomorrow, 'EEE d MMM')}
          </div>
          <p className="mb-3 text-[15px] font-semibold">
            {review?.completed_at ? 'Review complete' : `${steps.size} of ${STEPS.length} steps`}
          </p>
          <ProgressBar value={progress} tone={review?.completed_at ? 'success' : 'ink'} />
          <ol className="mt-4 hidden flex-col gap-1 lg:flex">
            {STEPS.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#step-${s.id}`}
                  className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[13.5px] text-muted hover:bg-fill hover:text-ink"
                >
                  <span
                    className={cn(
                      'flex size-5 items-center justify-center rounded-full text-[11px] font-semibold transition-colors',
                      steps.has(s.id) ? 'bg-primary text-primary-ink' : 'bg-fill-strong text-muted',
                    )}
                  >
                    {steps.has(s.id) ? <Check className="size-3" strokeWidth={3} /> : i + 1}
                  </span>
                  {s.label}
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[12.5px] leading-relaxed text-subtle">Best between 10:00 and 10:30 PM. Thirty calm minutes.</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-5">
        <Step id="done" n={1} title="What you completed" done={steps.has('done')} onDone={toggleStep}>
          {done.length === 0 ? (
            <EmptyState compact title="No completed tasks recorded" message="That happens. Tomorrow is a fresh page." />
          ) : (
            <ul className="-mx-2 flex flex-col">
              {done.map((t) => (
                <TaskItem key={t.id} task={t} compact />
              ))}
            </ul>
          )}
        </Step>

        <Step
          id="open"
          n={2}
          title="Unfinished tasks"
          subtitle="Decide each one manually. Note why important ones slipped."
          done={steps.has('open')}
          onDone={toggleStep}
        >
          {open.length === 0 ? (
            <EmptyState compact icon={<CheckCircle2 />} title="Nothing left open" />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {open.map((t) => (
                <OpenTaskRow key={t.id} task={t} tomorrow={tomorrow} />
              ))}
            </ul>
          )}
        </Step>

        <Step
          id="top3"
          n={3}
          title="Tomorrow’s top three"
          subtitle={fmt(tomorrow, 'EEEE, d MMMM')}
          done={steps.has('top3')}
          onDone={toggleStep}
        >
          <div className="flex flex-col gap-2.5">
            {[1, 2, 3].map((r) => (
              <TopSlot
                key={r}
                rank={r}
                date={tomorrow}
                current={tomorrowTops.find((t) => t.top_rank === r)}
                candidates={sortTasks(
                  db.tasks.filter(
                    (t) => !t.completed && t.top_rank == null && (t.date === tomorrow || t.date === null || (t.date ?? '') <= reviewDate),
                  ),
                )}
                onPick={(t) => setRank(t, r, tomorrow)}
                onCreate={async (title) => {
                  const created = await insert('tasks', newTask({ title, date: tomorrow, priority: 'high', pillar: 'company' }))
                  if (created) await update('tasks', created.id, { top_rank: r })
                }}
                onClear={(t) => setRank(t, null)}
              />
            ))}
          </div>
        </Step>

        <Step id="company" n={4} title="Company tasks for tomorrow" done={steps.has('company')} onDone={toggleStep}>
          <QuickCompanyAdd date={tomorrow} />
          {companyTomorrow.length > 0 && (
            <ul className="-mx-2 mt-3 flex flex-col">
              {companyTomorrow.map((t) => (
                <TaskItem key={t.id} task={t} compact showPillar={false} />
              ))}
            </ul>
          )}
        </Step>

        <Step
          id="intentions"
          n={5}
          title="Objectives & intentions"
          subtitle="Short and specific is best."
          done={steps.has('intentions')}
          onDone={toggleStep}
        >
          <PlanFields date={tomorrow} key={plan?.id ?? 'new'} />
        </Step>

        <Step id="reflect" n={6} title="Reflection" done={steps.has('reflect')} onDone={toggleStep}>
          <ReflectionFields date={reviewDate} key={review?.id ?? 'new'} />
        </Step>

        <div className="flex flex-col items-center gap-2 py-4">
          <Button variant="primary" size="lg" icon={<Moon className="size-4" />} onClick={finish}>
            {review?.completed_at ? 'Update & finish review' : 'Finish night review'}
          </Button>
          {review?.completed_at && (
            <p className="text-[13px] text-muted">Completed at {new Date(review.completed_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</p>
          )}
        </div>
      </div>
    </div>
  )
}

function Step({
  id,
  n,
  title,
  subtitle,
  done,
  onDone,
  children,
}: {
  id: StepId
  n: number
  title: string
  subtitle?: string
  done: boolean
  onDone: (id: StepId, on?: boolean) => void
  children: React.ReactNode
}) {
  return (
    <motion.section
      id={`step-${id}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: n * 0.03 }}
      className="scroll-mt-20 glass-card rounded-[28px] p-5 sm:p-6"
    >
      <header className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 text-[13px] font-semibold text-subtle tabular">{String(n).padStart(2, '0')}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold tracking-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
        </div>
        <button
          onClick={() => onDone(id)}
          className={cn(
            'flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors',
            done ? 'bg-success-soft text-success' : 'bg-fill-strong text-muted hover:text-ink',
          )}
          aria-pressed={done}
        >
          <Check className="size-3.5" strokeWidth={2.5} />
          {done ? 'Done' : 'Mark done'}
        </button>
      </header>
      {children}
    </motion.section>
  )
}

function OpenTaskRow({ task, tomorrow }: { task: Task; tomorrow: string }) {
  const { update } = useData()
  const { toast } = useToast()
  const [reason, setReason] = useState(task.miss_reason)
  const important = task.priority === 'high' || task.top_rank != null
  useEffect(() => setReason(task.miss_reason), [task.miss_reason])

  const move = async (date: string | null, label: string) => {
    if (await update('tasks', task.id, { date, top_rank: null })) toast(label)
  }

  return (
    <li className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <CheckCircle checked={false} label={`Complete ${task.title}`} onChange={() => update('tasks', task.id, { completed: true, completed_at: new Date().toISOString() })} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug">{task.title}</p>
          <p className="text-[12.5px] text-muted">
            {task.date ? fmt(task.date, 'EEE d MMM') : 'Inbox'} · <span className="capitalize">{task.priority}</span>
            {task.top_rank != null && ' · Top priority'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-[34px]">
        <Button size="sm" onClick={() => move(tomorrow, 'Moved to tomorrow')}>
          Tomorrow
        </Button>
        <label className="relative">
          <span className="inline-flex h-8 cursor-pointer items-center rounded-[10px] border border-line-strong px-3 text-[13px] font-medium hover:bg-fill">
            Pick date…
          </span>
          <input
            type="date"
            aria-label="Reschedule to date"
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => e.target.value && move(e.target.value, `Rescheduled to ${fmt(e.target.value, 'd MMM')}`)}
          />
        </label>
        <Button size="sm" variant="ghost" onClick={() => move(null, 'Moved to inbox')}>
          Inbox
        </Button>
      </div>
      {important && (
        <div className="pl-[34px]">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => reason !== task.miss_reason && update('tasks', task.id, { miss_reason: reason.trim() })}
            placeholder="Why didn’t this happen? (optional, honest)"
            aria-label={`Reason ${task.title} was not completed`}
            className="h-9 w-full rounded-[10px] bg-fill-strong px-3 text-[13.5px] outline-none placeholder:text-subtle focus:border-accent"
          />
        </div>
      )}
    </li>
  )
}

function TopSlot({
  rank,
  current,
  candidates,
  onPick,
  onCreate,
  onClear,
}: {
  rank: number
  date: string
  current?: Task
  candidates: Task[]
  onPick: (t: Task) => void
  onCreate: (title: string) => void
  onClear: (t: Task) => void
}) {
  const [title, setTitle] = useState('')
  if (current)
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-accent-soft px-3 py-2.5">
        <span className="flex size-[22px] items-center justify-center rounded-md bg-primary text-[12px] font-semibold text-primary-ink">{rank}</span>
        <span className="min-w-0 flex-1 truncate text-[15px]">{current.title}</span>
        <Button size="sm" variant="ghost" onClick={() => onClear(current)}>
          Change
        </Button>
      </div>
    )
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-2.5 sm:flex-row sm:items-center">
      <span className="flex size-[22px] shrink-0 items-center justify-center rounded-md bg-fill-strong text-[12px] font-semibold text-muted">{rank}</span>
      <form
        className="flex min-w-0 flex-1 gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim()) {
            onCreate(title.trim())
            setTitle('')
          }
        }}
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New priority…"
          aria-label={`Priority ${rank} title`}
          className="h-9 min-w-0 flex-1 bg-transparent px-1 text-[15px] outline-none placeholder:text-subtle"
        />
        <Button size="sm" type="submit" variant="primary" disabled={!title.trim()}>
          Set
        </Button>
      </form>
      {candidates.length > 0 && (
        <select
          aria-label={`Choose an existing task for priority ${rank}`}
          value=""
          onChange={(e) => {
            const t = candidates.find((c) => c.id === e.target.value)
            if (t) onPick(t)
          }}
          className="h-9 max-w-full cursor-pointer rounded-lg bg-fill-strong px-2 text-[13px] text-muted outline-none sm:max-w-[200px]"
        >
          <option value="">or pick existing…</option>
          {candidates.slice(0, 40).map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

function QuickCompanyAdd({ date }: { date: string }) {
  const { insert } = useData()
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<CompanyCategory>('client')
  const [priority, setPriority] = useState<Task['priority']>('medium')
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!title.trim()) return
        if (await insert('tasks', newTask({ title: title.trim(), date, pillar: 'company', category, priority }))) setTitle('')
      }}
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a company task…"
        aria-label="Company task title"
        className="h-10 min-w-0 flex-1 rounded-xl border border-transparent bg-fill-strong px-3 text-[14.5px] outline-none placeholder:text-subtle focus:border-accent"
      />
      <div className="flex gap-2">
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as CompanyCategory)}
          className="h-10 min-w-0 flex-1 cursor-pointer rounded-xl border border-transparent bg-fill-strong px-2 text-[13.5px] outline-none"
        >
          {COMPANY_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {COMPANY_CATEGORY_LABEL[c.id]}
            </option>
          ))}
        </select>
        <select
          aria-label="Priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value as Task['priority'])}
          className="h-10 cursor-pointer rounded-xl border border-transparent bg-fill-strong px-2 text-[13.5px] outline-none"
        >
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <Button type="submit" variant="primary" icon={<Plus className="size-4" />} disabled={!title.trim()}>
          Add
        </Button>
      </div>
    </form>
  )
}

function PlanFields({ date }: { date: string }) {
  const { plan, save } = usePlan(date)
  const { toast } = useToast()
  const [f, setF] = useState({
    focus: plan?.focus ?? '',
    spiritual_intention: plan?.spiritual_intention ?? '',
    quran_objective: plan?.quran_objective ?? '',
    company_objective: plan?.company_objective ?? '',
    learning_objective: plan?.learning_objective ?? '',
    habits_note: plan?.habits_note ?? '',
    notes: plan?.notes ?? '',
  })
  const dirty = Object.entries(f).some(([k, v]) => v !== ((plan as unknown as Record<string, string>)?.[k] ?? ''))
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }))
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextArea wrapClass="sm:col-span-2" rows={1} label="Focus statement for tomorrow" value={f.focus} onChange={set('focus')} placeholder="One sentence that sets the tone" />
      <TextArea rows={2} label="Spiritual intention" value={f.spiritual_intention} onChange={set('spiritual_intention')} placeholder="Pray Fajr on time, more dhikr…" />
      <TextArea rows={2} label="Quran objective" value={f.quran_objective} onChange={set('quran_objective')} placeholder="5 pages after Fajr" />
      <TextArea rows={2} label="Company objective" value={f.company_objective} onChange={set('company_objective')} placeholder="Send proposal to …" />
      <TextArea rows={2} label="Learning objective" value={f.learning_objective} onChange={set('learning_objective')} placeholder="Finish chapter 4 of …" />
      <TextArea rows={2} label="Personal habits" value={f.habits_note} onChange={set('habits_note')} placeholder="Workout 6:30, skincare, sleep by 11" />
      <TextArea rows={2} label="Notes for tomorrow" value={f.notes} onChange={set('notes')} />
      <div className="flex justify-end sm:col-span-2">
        <Button
          variant={dirty ? 'primary' : 'secondary'}
          disabled={!dirty}
          onClick={async () => {
            if (await save(f)) toast('Tomorrow’s objectives saved')
          }}
        >
          {dirty ? 'Save objectives' : 'Saved'}
        </Button>
      </div>
    </div>
  )
}

function ReflectionFields({ date }: { date: string }) {
  const { review, save } = useReview(date)
  const { toast } = useToast()
  const [wentWell, setWentWell] = useState(review?.went_well ?? '')
  const [improve, setImprove] = useState(review?.to_improve ?? '')
  const dirty = wentWell !== (review?.went_well ?? '') || improve !== (review?.to_improve ?? '')
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextArea label="What went well?" value={wentWell} onChange={(e) => setWentWell(e.target.value)} />
      <TextArea label="What will you do differently?" value={improve} onChange={(e) => setImprove(e.target.value)} />
      <div className="flex justify-end sm:col-span-2">
        <Button
          variant={dirty ? 'primary' : 'secondary'}
          disabled={!dirty}
          onClick={async () => {
            if (await save({ went_well: wentWell.trim(), to_improve: improve.trim() })) toast('Reflection saved')
          }}
        >
          {dirty ? 'Save reflection' : 'Saved'}
        </Button>
      </div>
    </div>
  )
}
