import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useData } from '../../hooks/useData'
import { PILLARS } from '../../lib/constants'
import { fmt, rangeDays, weekStart } from '../../lib/date'
import { habitConsistency, salahCount } from '../../utils/stats'
import { Card, PageHeader, Segmented, Stat } from '../../components/ui/Misc'
import { ProgressBar } from '../../components/ui/Progress'
import { WeeklyReviewPanel } from './WeeklyReview'

type Range = 7 | 30 | 90

function useColors() {
  const { profile } = useData()
  // Re-read CSS tokens whenever the theme changes so charts match light/dark.
  return useMemo(() => {
    const s = getComputedStyle(document.documentElement)
    const v = (n: string) => s.getPropertyValue(n).trim()
    return { primary: v('--primary'), accent: v('--accent'), muted: v('--subtle'), line: v('--line'), fill: v('--fill-strong'), surface: v('--surface'), ink: v('--ink') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.theme, document.documentElement.className])
}

function ChartTooltip({ c }: { c: ReturnType<typeof useColors> }) {
  return (
    <Tooltip
      cursor={{ fill: c.fill }}
      contentStyle={{ background: c.surface, border: 'none', borderRadius: 14, fontSize: 12.5, color: c.ink, boxShadow: '0 8px 24px rgba(0,0,0,.08)' }}
      labelStyle={{ color: c.muted, marginBottom: 4 }}
    />
  )
}

export default function InsightsPage() {
  const { db, today } = useData()
  const [params] = useSearchParams()
  const [range, setRange] = useState<Range>(30)
  const c = useColors()
  const days = useMemo(() => rangeDays(today, range), [today, range])
  const daySet = useMemo(() => new Set(days), [days])
  const tick = (d: string) => (range === 7 ? fmt(d, 'EEE') : fmt(d, 'd MMM'))

  const taskDaily = days.map((d) => {
    const ts = db.tasks.filter((t) => t.date === d)
    const done = ts.filter((t) => t.completed).length
    return { d: tick(d), Done: done, Open: ts.length - done }
  })
  const tasksIn = db.tasks.filter((t) => t.date && daySet.has(t.date))
  const doneIn = tasksIn.filter((t) => t.completed).length

  const weeks = useMemo(() => {
    const m = new Map<string, { total: number; done: number; learn: number }>()
    for (const d of days) m.set(weekStart(d), { total: 0, done: 0, learn: 0 })
    for (const t of tasksIn) {
      const w = m.get(weekStart(t.date!))!
      w.total++
      if (t.completed) w.done++
    }
    for (const l of db.learning_entries) if (daySet.has(l.date)) m.get(weekStart(l.date))!.learn++
    return [...m.entries()].map(([k, v]) => ({ w: fmt(k, 'd MMM'), Rate: v.total ? Math.round((v.done / v.total) * 100) : 0, Entries: v.learn, total: v.total }))
  }, [days, tasksIn, db.learning_entries, daySet])

  const commercial = PILLARS.filter((p) => p.id !== 'deen').map((p) => {
    const ts = tasksIn.filter((t) => t.pillar === p.id)
    return { ...p, total: ts.length, done: ts.filter((t) => t.completed).length }
  })

  const habits = db.habits.filter((h) => !h.archived).map((h) => ({ h, ...habitConsistency(h, db.habit_logs, days) }))

  const bd = days.map((d) => {
    const b = db.business_logs.find((x) => x.date === d)
    return { d: tick(d), Calls: b?.calls ?? 0, Leads: b?.leads ?? 0, Meetings: b?.meetings ?? 0 }
  })
  const bdTotals = bd.reduce((a, b) => ({ calls: a.calls + b.Calls, leads: a.leads + b.Leads, meetings: a.meetings + b.Meetings }), { calls: 0, leads: 0, meetings: 0 })
  const focusMin = db.focus_sessions.filter((f) => daySet.has(f.date)).reduce((a, f) => a + f.minutes, 0)

  const salahDaily = days.map((d) => ({ d: tick(d), Prayers: salahCount(db.salah_records, d) }))
  const salahTotal = salahDaily.reduce((a, s) => a + s.Prayers, 0)
  const quranPages = db.quran_records.filter((q) => daySet.has(q.date)).reduce((a, q) => a + q.pages, 0)
  const quranDays = new Set(db.quran_records.filter((q) => daySet.has(q.date) && (q.pages || q.minutes)).map((q) => q.date)).size

  const axis = { tick: { fill: c.muted, fontSize: 11 }, axisLine: false, tickLine: false } as const

  return (
    <>
      <PageHeader
        title="Insights"
        subtitle="Honest numbers, no scores. Patterns to reflect on — not judge yourself by."
        actions={
          <Segmented<`${Range}`>
            layoutId="insights-range"
            value={`${range}`}
            onChange={(v) => setRange(Number(v) as Range)}
            options={[
              { value: '7', label: '7 days' },
              { value: '30', label: '30 days' },
              { value: '90', label: '90 days' },
            ]}
          />
        }
      />

      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          <Card>
            <Stat label="Tasks completed" value={`${doneIn}/${tasksIn.length}`} hint={tasksIn.length ? `${Math.round((doneIn / tasksIn.length) * 100)}% of planned` : 'Nothing planned'} />
          </Card>
          <Card>
            <Stat label="Focus time" value={`${Math.round(focusMin / 6) / 10}h`} hint={`${db.focus_sessions.filter((f) => daySet.has(f.date)).length} sessions`} />
          </Card>
          <Card>
            <Stat label="Learning entries" value={db.learning_entries.filter((l) => daySet.has(l.date)).length} />
          </Card>
          <Card>
            <Stat label="Sales calls" value={bdTotals.calls} hint={`${bdTotals.leads} leads · ${bdTotals.meetings} meetings`} />
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <Card title="Daily task completion">
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={taskDaily} margin={{ left: -24, right: 4, top: 4 }}>
                  <CartesianGrid vertical={false} stroke={c.line} />
                  <XAxis dataKey="d" {...axis} interval="preserveStartEnd" minTickGap={16} />
                  <YAxis {...axis} allowDecimals={false} />
                  <ChartTooltip c={c} />
                  <Bar dataKey="Done" stackId="a" fill={c.primary} radius={[0, 0, 3, 3]} maxBarSize={22} />
                  <Bar dataKey="Open" stackId="a" fill={c.accent} fillOpacity={0.16} radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Weekly completion rate">
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={weeks} margin={{ left: -24, right: 8, top: 4 }}>
                  <CartesianGrid vertical={false} stroke={c.line} />
                  <XAxis dataKey="w" {...axis} />
                  <YAxis {...axis} domain={[0, 100]} unit="%" />
                  <ChartTooltip c={c} />
                  <Line type="monotone" dataKey="Rate" stroke={c.primary} strokeWidth={2} dot={{ r: 3, fill: c.primary }} unit="%" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Pillar progress" subtitle="Task completion in Company, Growth and Personal">
            <div className="flex flex-col gap-4">
              {commercial.map((p) => (
                <div key={p.id}>
                  <div className="mb-1.5 flex justify-between text-[13.5px]">
                    <span>{p.label}</span>
                    <span className="tabular text-muted">
                      {p.done}/{p.total}
                    </span>
                  </div>
                  <ProgressBar value={p.total ? (p.done / p.total) * 100 : 0} />
                </div>
              ))}
            </div>
          </Card>
          <Card title="Habit consistency" subtitle="Share of expected days completed">
            {habits.length === 0 ? (
              <p className="text-[14px] text-subtle">No active habits.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {habits.map(({ h, done, expected }) => (
                  <div key={h.id}>
                    <div className="mb-1.5 flex justify-between text-[13.5px]">
                      <span className="truncate">{h.name}</span>
                      <span className="tabular text-muted">
                        {done}/{expected}
                      </span>
                    </div>
                    <ProgressBar value={expected ? (done / expected) * 100 : 0} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Business development" subtitle="Calls, leads and meetings logged">
            <div className="h-52">
              <ResponsiveContainer>
                <LineChart data={bd} margin={{ left: -24, right: 8, top: 4 }}>
                  <CartesianGrid vertical={false} stroke={c.line} />
                  <XAxis dataKey="d" {...axis} interval="preserveStartEnd" minTickGap={16} />
                  <YAxis {...axis} allowDecimals={false} />
                  <ChartTooltip c={c} />
                  <Line type="monotone" dataKey="Calls" stroke={c.primary} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="Leads" stroke={c.accent} strokeOpacity={0.45} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="Meetings" stroke={c.muted} strokeWidth={2} strokeDasharray="4 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Learning activity" subtitle="Entries logged per week">
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={weeks} margin={{ left: -24, right: 4, top: 4 }}>
                  <CartesianGrid vertical={false} stroke={c.line} />
                  <XAxis dataKey="w" {...axis} />
                  <YAxis {...axis} allowDecimals={false} />
                  <ChartTooltip c={c} />
                  <Bar dataKey="Entries" fill={c.primary} radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <section className="mt-3">
          <h2 className="text-[22px] font-bold tracking-[-0.02em]">Deen</h2>
          <p className="mt-0.5 mb-4 text-[14px] text-muted">Shown separately — spiritual practice is not a productivity metric.</p>
          <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
            <Card title="Salah consistency" subtitle="Prayers marked per day (of 5)">
              <div className="h-48">
                <ResponsiveContainer>
                  <BarChart data={salahDaily} margin={{ left: -28, right: 4, top: 4 }}>
                    <CartesianGrid vertical={false} stroke={c.line} />
                    <XAxis dataKey="d" {...axis} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis {...axis} domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} />
                    <ChartTooltip c={c} />
                    <Bar dataKey="Prayers" fill={c.accent} radius={[3, 3, 0, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <div className="grid grid-cols-2 gap-5">
                <Stat label="Prayers marked" value={`${salahTotal}`} hint={`of ${range * 5}`} />
                <Stat label="Consistency" value={`${Math.round((salahTotal / (range * 5)) * 100)}%`} />
                <Stat label="Quran pages" value={quranPages} />
                <Stat label="Days with reading" value={`${quranDays}/${range}`} />
              </div>
            </Card>
          </div>
        </section>

        <WeeklyReviewPanel initialWeek={params.get('week')} />
      </div>
    </>
  )
}
