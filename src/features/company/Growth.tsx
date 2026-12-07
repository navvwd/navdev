import { useEffect, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import type { BusinessLog } from '../../types'
import { useData } from '../../hooks/useData'
import { useToast } from '../../hooks/useToast'
import { fmt, rangeDays, weekDays } from '../../lib/date'
import { money } from '../../utils/stats'
import { Card, DateNav, Stat } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, TextArea } from '../../components/ui/Field'

type Counter = 'leads' | 'calls' | 'qualified' | 'meetings' | 'proposals' | 'closed'
const COUNTERS: { k: Counter; label: string }[] = [
  { k: 'leads', label: 'Leads generated' },
  { k: 'calls', label: 'Calls made' },
  { k: 'qualified', label: 'Qualified leads' },
  { k: 'meetings', label: 'Meetings' },
  { k: 'proposals', label: 'Proposals sent' },
  { k: 'closed', label: 'Deals closed' },
]

export function Growth() {
  const { db, today, profile, insert, update } = useData()
  const { toast } = useToast()
  const [date, setDate] = useState(today)
  const log = db.business_logs.find((b) => b.date === date)
  const [revenue, setRevenue] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    setRevenue(log?.revenue ? String(log.revenue) : '')
    setNotes(log?.notes ?? '')
  }, [log?.id, log?.revenue, log?.notes, date])

  async function patch(p: Partial<BusinessLog>) {
    if (log) return update('business_logs', log.id, p)
    return !!(await insert('business_logs', {
      date,
      leads: 0,
      calls: 0,
      qualified: 0,
      meetings: 0,
      proposals: 0,
      closed: 0,
      revenue: 0,
      notes: '',
      ...p,
    }))
  }

  const bump = (k: Counter, d: number) => patch({ [k]: Math.max(0, (log?.[k] ?? 0) + d) })

  const sumOver = (days: string[]) => {
    const s = new Set(days)
    const xs = db.business_logs.filter((b) => s.has(b.date))
    const r = { leads: 0, calls: 0, qualified: 0, meetings: 0, proposals: 0, closed: 0, revenue: 0 }
    for (const b of xs) for (const k of Object.keys(r) as (keyof typeof r)[]) r[k] += b[k] || 0
    return r
  }
  const week = sumOver(weekDays(date))
  const month = sumOver(rangeDays(date, 30))
  const conv = month.leads ? Math.round((month.closed / month.leads) * 100) : 0

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <Card
        title="Daily activity"
        subtitle={fmt(date, 'EEEE, d MMMM')}
        action={<DateNav date={date} today={today} onChange={setDate} />}
        className="[&>header]:flex-col [&>header]:sm:flex-row"
      >
        <ul className="divide-y divide-line">
          {COUNTERS.map(({ k, label }) => (
            <li key={k} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-[14.5px]">{label}</span>
              <div className="flex items-center gap-1">
                <IconButton label={`Decrease ${label}`} onClick={() => bump(k, -1)} disabled={!log?.[k]} className="size-8 border border-line">
                  <Minus className="size-3.5" />
                </IconButton>
                <span className="w-10 text-center text-[16px] font-semibold tabular">{log?.[k] ?? 0}</span>
                <IconButton label={`Increase ${label}`} onClick={() => bump(k, 1)} className="size-8 border border-line">
                  <Plus className="size-3.5" />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr]">
          <Input label="Revenue generated" type="number" min={0} inputMode="decimal" value={revenue} onChange={(e) => setRevenue(e.target.value)} />
          <TextArea label="Notes" rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="mt-3 flex justify-end">
          <Button
            variant="primary"
            disabled={Number(revenue || 0) === (log?.revenue ?? 0) && notes === (log?.notes ?? '')}
            onClick={async () => {
              const r = Number(revenue || 0)
              if (!Number.isFinite(r) || r < 0) return toast('Revenue must be a positive number', 'error')
              if (await patch({ revenue: r, notes: notes.trim() })) toast('Saved')
            }}
          >
            Save revenue & notes
          </Button>
        </div>
      </Card>

      <div className="flex flex-col gap-5">
        <Card title="This week">
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Leads" value={week.leads} />
            <Stat label="Calls" value={week.calls} />
            <Stat label="Meetings" value={week.meetings} />
            <Stat label="Proposals" value={week.proposals} />
            <Stat label="Closed" value={week.closed} />
            <Stat label="Revenue" value={<span className="text-[17px]">{money(week.revenue, profile.currency)}</span>} />
          </div>
        </Card>
        <Card title="Last 30 days">
          <div className="grid grid-cols-2 gap-4">
            <Stat label="Lead → close" value={`${conv}%`} hint={`${month.closed} of ${month.leads} leads`} />
            <Stat label="Revenue" value={<span className="text-[17px]">{money(month.revenue, profile.currency)}</span>} />
            <Stat label="Qualified rate" value={`${month.leads ? Math.round((month.qualified / month.leads) * 100) : 0}%`} />
            <Stat label="Calls / day" value={(month.calls / 30).toFixed(1)} />
          </div>
        </Card>
      </div>
    </div>
  )
}
