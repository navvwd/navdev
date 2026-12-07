import { useEffect, useMemo, useState } from 'react'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { Archive, ArchiveRestore, ChevronLeft, ChevronRight, Minus, Pencil, Plus, Repeat, Trash2 } from 'lucide-react'
import type { Habit, HabitFrequency, NewRow } from '../../types'
import { useData } from '../../hooks/useData'
import { useHabitLog } from '../../hooks/useDomain'
import { useToast } from '../../hooks/useToast'
import { HABIT_CATEGORIES } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { fmt, rangeDays, shiftDate, weekDays } from '../../lib/date'
import { currentStreak, habitConsistency, habitDoneOn, habitDueOn, habitLog } from '../../utils/stats'
import { Badge, Card, CheckCircle, DateNav, EmptyState, PageHeader, Toggle } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { ProgressBar } from '../../components/ui/Progress'

const FREQ_LABEL: Record<HabitFrequency, string> = { daily: 'Every day', weekdays: 'Weekdays', weekly: 'Times per week' }

export default function HabitsPage() {
  const { db, today } = useData()
  const [date, setDate] = useState(today)
  const [form, setForm] = useState<{ open: boolean; habit: Habit | null }>({ open: false, habit: null })
  const [showArchived, setShowArchived] = useState(false)

  const active = db.habits.filter((h) => !h.archived).sort((a, b) => a.sort - b.sort)
  const archived = db.habits.filter((h) => h.archived)

  return (
    <>
      <PageHeader
        title="Habits"
        subtitle="Consistency over intensity. Missed days don’t erase your history."
        actions={
          <>
            <DateNav date={date} today={today} onChange={setDate} />
            <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ open: true, habit: null })}>
              New habit
            </Button>
          </>
        }
      />

      {active.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Repeat />}
            title="No habits yet"
            message="Start with one or two — grooming, a workout, reading, water, sleep."
            action={
              <Button variant="primary" onClick={() => setForm({ open: true, habit: null })}>
                Create a habit
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          <Card title={fmt(date, 'EEEE, d MMMM')} subtitle={`${active.filter((h) => habitDoneOn(h, db.habit_logs, date)).length} of ${active.filter((h) => habitDueOn(h, db.habit_logs, date)).length} due habits done`}>
            <ul className="flex flex-col divide-y divide-line">
              {active.map((h) => (
                <HabitRow key={h.id} habit={h} date={date} onEdit={() => setForm({ open: true, habit: h })} />
              ))}
            </ul>
          </Card>
          <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
            <WeekGrid habits={active} date={date} />
            <MonthCalendar habits={active} />
          </div>
        </div>
      )}

      {archived.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowArchived((s) => !s)} className="text-[13.5px] font-medium text-muted hover:text-ink">
            {showArchived ? 'Hide' : 'Show'} archived ({archived.length})
          </button>
          {showArchived && (
            <Card className="mt-3">
              <ul className="divide-y divide-line">
                {archived.map((h) => (
                  <ArchivedRow key={h.id} habit={h} />
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      <HabitForm open={form.open} habit={form.habit} onClose={() => setForm({ open: false, habit: null })} />
    </>
  )
}

function HabitRow({ habit, date, onEdit }: { habit: Habit; date: string; onEdit: () => void }) {
  const { db, today } = useData()
  const log = useHabitLog()
  const value = habitLog(db.habit_logs, habit.id, date)?.value ?? 0
  const done = habitDoneOn(habit, db.habit_logs, date)
  const due = habitDueOn(habit, db.habit_logs, date)
  const last30 = habitConsistency(habit, db.habit_logs, rangeDays(today, 30))
  const streak = currentStreak(habit, db.habit_logs, today, shiftDate)
  const countable = habit.target > 1
  const week = weekDays(date)
  const weekDone = week.filter((d) => habitDoneOn(habit, db.habit_logs, d)).length

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      {countable ? (
        <div className="flex items-center gap-1">
          <IconButton label={`Decrease ${habit.name}`} className="size-8 border border-line" disabled={value <= 0} onClick={() => log(habit, date, value - 1)}>
            <Minus className="size-3.5" />
          </IconButton>
          <span className={cn('w-14 text-center text-[14px] font-semibold tabular', done && 'text-success')}>
            {value}/{habit.target}
          </span>
          <IconButton label={`Increase ${habit.name}`} className="size-8 border border-line" onClick={() => log(habit, date, value + 1)}>
            <Plus className="size-3.5" />
          </IconButton>
        </div>
      ) : (
        <CheckCircle size={26} checked={done} label={`${habit.name} ${done ? 'done' : 'not done'}`} onChange={() => log(habit, date, done ? 0 : 1)} />
      )}
      <div className="min-w-0 flex-1">
        <p className={cn('text-[15.5px] font-medium', !due && !done && 'text-muted')}>{habit.name}</p>
        <p className="text-[12.5px] text-muted">
          {habit.category} · {habit.frequency === 'weekly' ? `${weekDone}/${habit.weekly_target} this week` : FREQ_LABEL[habit.frequency]}
          {countable && habit.unit ? ` · ${habit.unit}` : ''}
          {!due && !done && ' · not due'}
        </p>
      </div>
      <div className="flex items-center gap-4">
        <div className="hidden w-28 sm:block">
          <div className="mb-1 flex justify-between text-[11.5px] text-subtle">
            <span>30 days</span>
            <span className="tabular">{last30.expected ? Math.round((last30.done / last30.expected) * 100) : 0}%</span>
          </div>
          <ProgressBar value={last30.expected ? (last30.done / last30.expected) * 100 : 0} height={4} />
        </div>
        {streak > 1 && <Badge>{streak}-day run</Badge>}
        <IconButton label={`Edit ${habit.name}`} onClick={onEdit}>
          <Pencil className="size-4" />
        </IconButton>
      </div>
    </li>
  )
}

function WeekGrid({ habits, date }: { habits: Habit[]; date: string }) {
  const { db, today } = useData()
  const log = useHabitLog()
  const days = weekDays(date)
  return (
    <Card title="Week overview" subtitle={`${fmt(days[0], 'd MMM')} – ${fmt(days[6], 'd MMM')}`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[380px]">
          <thead>
            <tr className="text-[11.5px] text-subtle">
              <th />
              {days.map((d) => (
                <th key={d} className={cn('pb-2 text-center font-medium', d === today && 'text-accent')}>
                  {fmt(d, 'EEEEE')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((h) => (
              <tr key={h.id}>
                <td className="max-w-[140px] truncate py-1 pr-3 text-[13px] text-muted">{h.name}</td>
                {days.map((d) => {
                  const done = habitDoneOn(h, db.habit_logs, d)
                  const due = h.frequency === 'weekdays' ? Number(fmt(d, 'i')) <= 5 : true
                  const future = d > today
                  return (
                    <td key={d} className="py-1 text-center">
                      <button
                        disabled={future}
                        onClick={() => log(h, d, done ? 0 : Math.max(1, h.target))}
                        aria-label={`${h.name} ${fmt(d, 'EEEE')}: ${done ? 'done' : 'not done'}`}
                        className={cn(
                          'mx-auto block size-6 rounded-lg transition-all active:scale-90 disabled:cursor-not-allowed',
                          done ? 'bg-primary' : due ? 'bg-fill-strong hover:bg-line-strong' : 'bg-fill opacity-50',
                          future && 'opacity-30',
                        )}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function MonthCalendar({ habits }: { habits: Habit[] }) {
  const { db, today } = useData()
  const [month, setMonth] = useState(today.slice(0, 7) + '-01')
  const [habitId, setHabitId] = useState<string>('all')
  const days = useMemo(() => {
    const m = parseISO(month)
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(m), { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(m), { weekStartsOn: 1 }),
    }).map((d) => format(d, 'yyyy-MM-dd'))
  }, [month])
  const selected = habitId === 'all' ? habits : habits.filter((h) => h.id === habitId)

  const ratio = (d: string) => {
    const due = selected.filter((h) => habitDueOn(h, db.habit_logs, d) || habitDoneOn(h, db.habit_logs, d))
    if (!due.length) return null
    return due.filter((h) => habitDoneOn(h, db.habit_logs, d)).length / due.length
  }

  return (
    <Card
      title={fmt(month, 'MMMM yyyy')}
      action={
        <div className="flex items-center gap-1">
          <IconButton label="Previous month" className="size-8" onClick={() => setMonth(format(addMonths(parseISO(month), -1), 'yyyy-MM-dd'))}>
            <ChevronLeft className="size-4" />
          </IconButton>
          <IconButton label="Next month" className="size-8" onClick={() => setMonth(format(addMonths(parseISO(month), 1), 'yyyy-MM-dd'))}>
            <ChevronRight className="size-4" />
          </IconButton>
        </div>
      }
    >
      <select aria-label="Habit" value={habitId} onChange={(e) => setHabitId(e.target.value)} className="mb-3 h-8 w-full cursor-pointer rounded-lg bg-fill px-2 text-[13px] outline-none">
        <option value="all">All habits</option>
        {habits.map((h) => (
          <option key={h.id} value={h.id}>
            {h.name}
          </option>
        ))}
      </select>
      <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] text-subtle">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i} className="pb-1">
            {d}
          </span>
        ))}
        {days.map((d) => {
          const r = d > today ? null : ratio(d)
          const inMonth = d.slice(0, 7) === month.slice(0, 7)
          return (
            <div
              key={d}
              title={r == null ? fmt(d, 'd MMM') : `${fmt(d, 'd MMM')}: ${Math.round(r * 100)}%`}
              className={cn('flex aspect-square items-center justify-center rounded-md text-[11px] tabular', !inMonth && 'opacity-30', d === today && 'ring-1 ring-accent')}
              style={{
                background: r == null ? 'var(--fill)' : `color-mix(in srgb, var(--primary) ${Math.round(12 + r * 88)}%, transparent)`,
                color: r != null && r > 0.55 ? 'var(--primary-ink)' : undefined,
              }}
            >
              {fmt(d, 'd')}
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-subtle">
        Less
        {[0.12, 0.4, 0.7, 1].map((v) => (
          <span key={v} className="size-3 rounded-sm" style={{ background: `color-mix(in srgb, var(--primary) ${v * 100}%, transparent)` }} />
        ))}
        More
      </div>
    </Card>
  )
}

function ArchivedRow({ habit }: { habit: Habit }) {
  const { update, remove } = useData()
  const [confirm, setConfirm] = useState(false)
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="flex-1 text-[14.5px] text-muted">{habit.name}</span>
      <Button size="sm" variant="ghost" icon={<ArchiveRestore className="size-4" />} onClick={() => update('habits', habit.id, { archived: false })}>
        Restore
      </Button>
      <IconButton label="Delete permanently" className="hover:text-danger" onClick={() => setConfirm(true)}>
        <Trash2 className="size-4" />
      </IconButton>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete habit permanently?"
        message="All of its history will be deleted. Archiving keeps history instead."
        onConfirm={() => remove('habits', habit.id, { undo: true, label: 'Habit' })}
      />
    </li>
  )
}

const blank = (sort: number): NewRow<'habits'> => ({ name: '', category: 'Health', frequency: 'daily', weekly_target: 3, target: 1, unit: '', archived: false, sort })

function HabitForm({ open, habit, onClose }: { open: boolean; habit: Habit | null; onClose: () => void }) {
  const { db, insert, update } = useData()
  const { toast } = useToast()
  const [f, setF] = useState(() => blank(0))
  const [err, setErr] = useState<Record<string, string>>({})
  const [counted, setCounted] = useState(false)

  useEffect(() => {
    if (!open) return
    setErr({})
    if (habit) {
      const { id: _a, created_at: _b, updated_at: _c, user_id: _d, ...rest } = habit
      setF(rest)
      setCounted(habit.target > 1)
    } else {
      setF(blank(db.habits.length))
      setCounted(false)
    }
  }, [open, habit, db.habits.length])

  async function save() {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Name is required.'
    if (counted && !(f.target >= 2 && f.target <= 1000)) e.target = 'Target must be 2–1000.'
    if (f.frequency === 'weekly' && !(f.weekly_target >= 1 && f.weekly_target <= 7)) e.weekly = 'Choose 1–7 times.'
    setErr(e)
    if (Object.keys(e).length) return
    const row = { ...f, name: f.name.trim(), target: counted ? Math.round(f.target) : 1, unit: counted ? f.unit.trim() : '' }
    const ok = habit ? await update('habits', habit.id, row) : await insert('habits', row)
    if (ok) {
      toast(habit ? 'Habit updated' : 'Habit created')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={habit ? 'Edit habit' : 'New habit'}
      footer={
        <>
          {habit && (
            <Button
              variant="ghost"
              className="mr-auto"
              icon={<Archive className="size-4" />}
              onClick={async () => {
                if (await update('habits', habit.id, { archived: true })) {
                  toast('Habit archived — history kept')
                  onClose()
                }
              }}
            >
              Archive
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Input wrapClass="col-span-2" label="Name" placeholder="Skincare routine" value={f.name} error={err.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Select label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={HABIT_CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <Select
          label="Frequency"
          value={f.frequency}
          onChange={(e) => setF({ ...f, frequency: e.target.value as HabitFrequency })}
          options={(Object.keys(FREQ_LABEL) as HabitFrequency[]).map((k) => ({ value: k, label: FREQ_LABEL[k] }))}
        />
        {f.frequency === 'weekly' && (
          <Input wrapClass="col-span-2" label="Times per week" type="number" min={1} max={7} value={f.weekly_target} error={err.weekly} onChange={(e) => setF({ ...f, weekly_target: Number(e.target.value) })} />
        )}
        <div className="col-span-2 flex items-center justify-between rounded-xl bg-fill px-4 py-3">
          <span>
            <span className="block text-[14.5px]">Count toward a target</span>
            <span className="block text-[12.5px] text-muted">e.g. 8 glasses of water, 30 pages</span>
          </span>
          <Toggle checked={counted} onChange={(v) => {
            setCounted(v)
            if (v && f.target < 2) setF({ ...f, target: 8 })
          }} label="Count toward a target" />
        </div>
        {counted && (
          <>
            <Input label="Daily target" type="number" min={2} value={f.target} error={err.target} onChange={(e) => setF({ ...f, target: Number(e.target.value) })} />
            <Input label="Unit" placeholder="glasses" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} />
          </>
        )}
      </div>
    </Modal>
  )
}
