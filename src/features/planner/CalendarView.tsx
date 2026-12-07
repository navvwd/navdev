import { useMemo, useState } from 'react'
import { addMonths, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek, eachDayOfInterval } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useData } from '../../hooks/useData'
import { useUI } from '../../hooks/useUI'
import { cn } from '../../lib/cn'
import { fmt } from '../../lib/date'
import { salahCount, sortTasks } from '../../utils/stats'
import { Card, EmptyState } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { TaskItem } from '../../components/TaskItem'

export function CalendarView() {
  const { db, today } = useData()
  const { openTask } = useUI()
  const [month, setMonth] = useState(() => today.slice(0, 7) + '-01')
  const [selected, setSelected] = useState(today)

  const days = useMemo(() => {
    const m = parseISO(month)
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(m), { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(m), { weekStartsOn: 1 }),
    }).map((d) => format(d, 'yyyy-MM-dd'))
  }, [month])

  const byDay = useMemo(() => {
    const m = new Map<string, { total: number; done: number }>()
    for (const t of db.tasks) {
      if (!t.date) continue
      const v = m.get(t.date) ?? { total: 0, done: 0 }
      v.total++
      if (t.completed) v.done++
      m.set(t.date, v)
    }
    return m
  }, [db.tasks])

  const selTasks = sortTasks(db.tasks.filter((t) => t.date === selected))
  const shift = (n: number) => setMonth(format(addMonths(parseISO(month), n), 'yyyy-MM-dd'))

  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <Card
        title={fmt(month, 'MMMM yyyy')}
        action={
          <div className="flex items-center gap-1">
            <IconButton label="Previous month" onClick={() => shift(-1)} className="size-8">
              <ChevronLeft className="size-4" />
            </IconButton>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setMonth(today.slice(0, 7) + '-01')
                setSelected(today)
              }}
            >
              Today
            </Button>
            <IconButton label="Next month" onClick={() => shift(1)} className="size-8">
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        }
      >
        <div className="grid grid-cols-7 gap-1 text-center text-[11.5px] font-medium text-subtle">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="pb-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const info = byDay.get(d)
            const inMonth = d.slice(0, 7) === month.slice(0, 7)
            const isSel = d === selected
            const isToday = d === today
            const salah = salahCount(db.salah_records, d)
            return (
              <button
                key={d}
                onClick={() => setSelected(d)}
                aria-label={`${fmt(d, 'd MMMM')}${info ? `, ${info.done} of ${info.total} tasks done` : ''}`}
                aria-pressed={isSel}
                className={cn(
                  'flex aspect-square flex-col items-center justify-start rounded-xl pt-1.5 text-[13.5px] transition-colors sm:pt-2',
                  isSel ? 'bg-primary text-primary-ink' : 'hover:bg-fill',
                  !inMonth && !isSel && 'text-subtle/60',
                )}
              >
                <span className={cn('tabular', isToday && !isSel && 'font-semibold text-accent')}>{fmt(d, 'd')}</span>
                {info && (
                  <span className={cn('mt-auto mb-1.5 text-[10.5px] tabular sm:mb-2', isSel ? 'opacity-80' : 'text-muted')}>
                    {info.done}/{info.total}
                  </span>
                )}
                {!info && salah > 0 && <span className={cn('mt-auto mb-2 size-1 rounded-full', isSel ? 'bg-primary-ink' : 'bg-accent')} />}
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-[12px] text-subtle">Numbers show completed / planned tasks. A dot marks days with Salah logged.</p>
      </Card>

      <Card
        title={fmt(selected, 'EEEE, d MMMM')}
        subtitle={selTasks.length ? `${selTasks.filter((t) => t.completed).length} of ${selTasks.length} done` : undefined}
        action={
          <Button size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => openTask(null, { date: selected })}>
            Add
          </Button>
        }
      >
        {selTasks.length === 0 ? (
          <EmptyState compact title="No tasks on this day" />
        ) : (
          <ul className="-mx-2 flex flex-col">
            {selTasks.map((t) => (
              <TaskItem key={t.id} task={t} compact />
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
