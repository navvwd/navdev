import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import type { WeeklyReview } from '../../types'
import { useData } from '../../hooks/useData'
import { useToast } from '../../hooks/useToast'
import { fmt, shiftDate, weekDays, weekStart } from '../../lib/date'
import { habitConsistency, salahCount } from '../../utils/stats'
import { Card, Stat } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { TextArea } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'

type Fields = Pick<WeeklyReview, 'went_well' | 'not_well' | 'achievement' | 'distraction' | 'lessons' | 'next_priorities'>
const EMPTY: Fields = { went_well: '', not_well: '', achievement: '', distraction: '', lessons: '', next_priorities: '' }
const QUESTIONS: [keyof Fields, string][] = [
  ['went_well', 'What went well?'],
  ['not_well', 'What did not go well?'],
  ['achievement', 'Biggest achievement'],
  ['distraction', 'Biggest distraction'],
  ['lessons', 'Lessons learned'],
  ['next_priorities', 'Next week’s priorities'],
]

export function WeeklyReviewPanel({ initialWeek }: { initialWeek?: string | null }) {
  const { db, today, insert, update, remove } = useData()
  const { toast } = useToast()
  const [week, setWeek] = useState(() => (initialWeek ? weekStart(initialWeek) : weekStart(today)))
  const review = db.weekly_reviews.find((w) => w.week_start === week)
  const [f, setF] = useState<Fields>(EMPTY)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    setF(review ? { went_well: review.went_well, not_well: review.not_well, achievement: review.achievement, distraction: review.distraction, lessons: review.lessons, next_priorities: review.next_priorities } : EMPTY)
  }, [review?.id, week]) // eslint-disable-line react-hooks/exhaustive-deps

  const days = weekDays(week)
  const set = new Set(days)
  const tasks = db.tasks.filter((t) => t.date && set.has(t.date))
  const done = tasks.filter((t) => t.completed).length
  const habitStats = db.habits.filter((h) => !h.archived).map((h) => habitConsistency(h, db.habit_logs, days.filter((d) => d <= today)))
  const hDone = habitStats.reduce((a, s) => a + s.done, 0)
  const hExp = habitStats.reduce((a, s) => a + s.expected, 0)
  const salah = days.reduce((a, d) => a + salahCount(db.salah_records, d), 0)
  const learned = db.learning_entries.filter((l) => set.has(l.date)).length

  const dirty = QUESTIONS.some(([k]) => f[k] !== (review?.[k] ?? ''))
  const isEmpty = QUESTIONS.every(([k]) => !f[k].trim())

  async function save() {
    const clean = Object.fromEntries(QUESTIONS.map(([k]) => [k, f[k].trim()])) as Fields
    const ok = review ? await update('weekly_reviews', review.id, clean) : await insert('weekly_reviews', { week_start: week, ...clean })
    if (ok) toast('Weekly review saved')
  }

  const past = [...db.weekly_reviews].sort((a, b) => b.week_start.localeCompare(a.week_start)).slice(0, 12)

  return (
    <section id="weekly-review" className="mt-3 scroll-mt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-bold tracking-[-0.02em]">Weekly review</h2>
          <p className="mt-0.5 text-[14px] text-muted">
            {fmt(days[0], 'd MMM')} – {fmt(days[6], 'd MMM yyyy')}
          </p>
        </div>
        <div className="glass flex items-center gap-1 rounded-full p-1">
          <IconButton label="Previous week" className="size-8" onClick={() => setWeek(shiftDate(week, -7))}>
            <ChevronLeft className="size-4" />
          </IconButton>
          <Button size="sm" variant="ghost" onClick={() => setWeek(weekStart(today))} disabled={week === weekStart(today)}>
            This week
          </Button>
          <IconButton label="Next week" className="size-8" onClick={() => setWeek(shiftDate(week, 7))} disabled={week >= weekStart(today)}>
            <ChevronRight className="size-4" />
          </IconButton>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            {QUESTIONS.map(([k, label]) => (
              <TextArea key={k} label={label} rows={3} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            ))}
          </div>
          <div className="mt-4 flex items-center justify-end gap-2">
            {review && (
              <Button variant="ghost" className="mr-auto text-danger" icon={<Trash2 className="size-4" />} onClick={() => setConfirm(true)}>
                Delete
              </Button>
            )}
            <Button variant="primary" disabled={!dirty || (isEmpty && !review)} onClick={save}>
              {review ? (dirty ? 'Save changes' : 'Saved') : 'Save review'}
            </Button>
          </div>
        </Card>
        <div className="flex flex-col gap-5">
          <Card title="The week in numbers">
            <div className="grid grid-cols-2 gap-4">
              <Stat label="Tasks done" value={`${done}/${tasks.length}`} />
              <Stat label="Habits" value={hExp ? `${Math.round((hDone / hExp) * 100)}%` : '—'} />
              <Stat label="Learning" value={learned} />
              <Stat label="Salah" value={`${salah}/35`} />
            </div>
          </Card>
          {past.length > 0 && (
            <Card title="Past reviews">
              <ul className="-mx-2 flex flex-col">
                {past.map((w) => (
                  <li key={w.id}>
                    <button
                      onClick={() => setWeek(w.week_start)}
                      className={`w-full rounded-lg px-2 py-1.5 text-left text-[13.5px] hover:bg-fill ${w.week_start === week ? 'font-medium' : 'text-muted'}`}
                    >
                      Week of {fmt(w.week_start, 'd MMM yyyy')}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this weekly review?"
        message="Your answers for this week will be removed."
        onConfirm={() => review && remove('weekly_reviews', review.id, { undo: true, label: 'Review' })}
      />
    </section>
  )
}
