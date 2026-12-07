import { useEffect, useState } from 'react'
import { m as motion } from 'framer-motion'
import { BookOpen, Pencil, Trash2 } from 'lucide-react'
import type { PrayerName, QuranRecord } from '../../types'
import { useData } from '../../hooks/useData'
import { usePlan, useSalah } from '../../hooks/useDomain'
import { useToast } from '../../hooks/useToast'
import { PRAYERS } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { fmt, formatTime, nowHM, rangeDays, weekDays } from '../../lib/date'
import { salahCount, salahFor } from '../../utils/stats'
import { Card, CheckCircle, DateNav, EmptyState, PageHeader, Stat } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, TextArea } from '../../components/ui/Field'
import { Modal, ConfirmDialog } from '../../components/ui/Modal'
import { AnimatedNumber } from '../../components/ui/Progress'
import { TahajjudCard } from './TahajjudCard'

export default function DeenPage() {
  const { today } = useData()
  const [date, setDate] = useState(today)
  return (
    <>
      <PageHeader
        title="Deen"
        subtitle="A private record of your prayer and recitation — for reflection, not competition."
        actions={<DateNav date={date} today={today} onChange={setDate} />}
      />
      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <SalahDay date={date} />
          <SalahWeek date={date} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <TahajjudCard date={date} />
          <QuranCard date={date} />
        </div>
      </div>
    </>
  )
}

function SalahDay({ date }: { date: string }) {
  const { db } = useData()
  const rec = salahFor(db.salah_records, date)
  const count = salahCount(db.salah_records, date)
  return (
    <Card title="Salah" subtitle={`${fmt(date, 'EEEE, d MMM')} · ${count} of 5`}>
      <ul className="flex flex-col divide-y divide-line">
        {PRAYERS.map((p) => (
          <PrayerRow key={p.id + date} date={date} prayer={p.id} label={p.label} arabic={p.arabic} record={rec[p.id]} />
        ))}
      </ul>
    </Card>
  )
}

function PrayerRow({
  date,
  prayer,
  label,
  arabic,
  record,
}: {
  date: string
  prayer: PrayerName
  label: string
  arabic: string
  record?: { completed: boolean; time: string | null; notes: string }
}) {
  const setSalah = useSalah()
  const { tz } = useData()
  const [open, setOpen] = useState(false)
  const [notes, setNotes] = useState(record?.notes ?? '')
  useEffect(() => setNotes(record?.notes ?? ''), [record?.notes])
  const done = !!record?.completed

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3.5">
        <CheckCircle
          size={26}
          checked={done}
          label={`${label} ${done ? 'completed' : 'not completed'}`}
          onChange={() => setSalah(date, prayer, { completed: !done, time: done ? null : record?.time || nowHM(tz).hm })}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-medium">{label}</p>
          <p className="text-[12.5px] text-muted">
            {done ? (record?.time ? `Prayed at ${formatTime(record.time)}` : 'Prayed') : 'Not marked'}
            {record?.notes && !open ? ` · ${record.notes}` : ''}
          </p>
        </div>
        <span className="hidden text-[15px] text-subtle sm:block" lang="ar" dir="rtl">
          {arabic}
        </span>
        <IconButton label={`Edit ${label} details`} onClick={() => setOpen((o) => !o)} className={cn(open && 'bg-fill text-ink')}>
          <Pencil className="size-4" />
        </IconButton>
      </div>
      <motion.div initial={false} animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }} className="overflow-hidden">
        <div className="flex flex-col gap-2 pt-3 pl-[40px] sm:flex-row">
          <input
            type="time"
            aria-label={`${label} time`}
            value={record?.time ?? ''}
            onChange={(e) => setSalah(date, prayer, { time: e.target.value || null, completed: e.target.value ? true : done })}
            className="h-9 rounded-lg border border-transparent bg-fill-strong px-2 text-[13.5px] outline-none focus:border-accent sm:w-[120px]"
          />
          <input
            aria-label={`${label} notes`}
            placeholder="Notes — in congregation, made up later…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes !== (record?.notes ?? '') && setSalah(date, prayer, { notes: notes.trim() })}
            className="h-9 min-w-0 flex-1 rounded-lg border border-transparent bg-fill-strong px-3 text-[13.5px] outline-none placeholder:text-subtle focus:border-accent"
          />
        </div>
      </motion.div>
    </li>
  )
}

function SalahWeek({ date }: { date: string }) {
  const { db } = useData()
  const days = weekDays(date)
  const total = days.reduce((a, d) => a + salahCount(db.salah_records, d), 0)
  const last30 = rangeDays(date, 30)
  const total30 = last30.reduce((a, d) => a + salahCount(db.salah_records, d), 0)
  return (
    <Card title="Salah this week" subtitle={`${fmt(days[0], 'd MMM')} – ${fmt(days[6], 'd MMM')}`}>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-center">
          <thead>
            <tr className="text-[11.5px] text-subtle">
              <th className="w-[58px] sm:w-16" />
              {days.map((d) => (
                <th key={d} className={cn('pb-2 font-medium', d === date && 'text-ink')}>
                  {fmt(d, 'EEEEE')}
                  <span className="block text-[10.5px] font-normal">{fmt(d, 'd')}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PRAYERS.map((p) => (
              <tr key={p.id}>
                <td className="py-1 text-left text-[12.5px] text-muted">{p.label}</td>
                {days.map((d) => {
                  const done = db.salah_records.some((s) => s.date === d && s.prayer === p.id && s.completed)
                  return (
                    <td key={d} className="py-1">
                      <span
                        className={cn('mx-auto block size-3.5 rounded-full transition-colors', done ? 'bg-accent' : 'bg-fill-strong')}
                        aria-label={`${p.label} ${fmt(d, 'EEEE')}: ${done ? 'prayed' : 'not marked'}`}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
        <Stat label="This week" value={<><AnimatedNumber value={total} /> <span className="text-[15px] text-subtle">/ 35</span></>} hint="Obligatory prayers" />
        <Stat label="Last 30 days" value={<><AnimatedNumber value={Math.round((total30 / 150) * 100)} suffix="%" /></>} hint={`${total30} of 150 marked`} />
      </div>
    </Card>
  )
}

function QuranCard({ date }: { date: string }) {
  const { db, insert, remove } = useData()
  const { plan } = usePlan(date)
  const { toast } = useToast()
  const [pages, setPages] = useState('')
  const [minutes, setMinutes] = useState('')
  const [notes, setNotes] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [editing, setEditing] = useState<QuranRecord | null>(null)
  const [deleting, setDeleting] = useState<QuranRecord | null>(null)

  const todays = db.quran_records.filter((q) => q.date === date)
  const tPages = todays.reduce((a, q) => a + q.pages, 0)
  const tMin = todays.reduce((a, q) => a + q.minutes, 0)
  const week = weekDays(date)
  const weekPages = week.map((d) => db.quran_records.filter((q) => q.date === d).reduce((a, q) => a + q.pages, 0))
  const maxPages = Math.max(5, ...weekPages)
  const daysRead = week.filter((d) => db.quran_records.some((q) => q.date === d && (q.pages > 0 || q.minutes > 0))).length
  const history = [...db.quran_records].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
  const allPages = db.quran_records.reduce((a, q) => a + q.pages, 0)

  async function log(e: React.FormEvent) {
    e.preventDefault()
    const p = Number(pages || 0)
    const m = Number(minutes || 0)
    if (p < 0 || m < 0 || !Number.isFinite(p) || !Number.isFinite(m)) return setErr('Use positive numbers.')
    if (p === 0 && m === 0) return setErr('Enter pages or minutes.')
    if (p > 604 || m > 1440) return setErr('That number looks too large.')
    setErr(null)
    if (await insert('quran_records', { date, pages: Math.round(p), minutes: Math.round(m), notes: notes.trim() })) {
      setPages('')
      setMinutes('')
      setNotes('')
      toast('Reading logged')
    }
  }

  return (
    <>
      <Card title="Quran" subtitle={plan?.quran_objective ? `Objective: ${plan.quran_objective}` : fmt(date, 'EEEE, d MMM')}>
        <div className="mb-5 grid grid-cols-3 gap-3">
          <Stat label="Pages" value={<AnimatedNumber value={tPages} />} />
          <Stat label="Minutes" value={<AnimatedNumber value={tMin} />} />
          <Stat label="Status" value={<span className="text-[17px]">{tPages || tMin ? 'Read' : '—'}</span>} />
        </div>
        <form onSubmit={log} className="flex flex-col gap-3 rounded-2xl bg-fill p-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Pages" type="number" min={0} inputMode="numeric" value={pages} onChange={(e) => setPages(e.target.value)} />
            <Input label="Minutes" type="number" min={0} inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </div>
          <Input label="Reading notes" placeholder="Surah, reflections…" value={notes} onChange={(e) => setNotes(e.target.value)} error={err} />
          <Button type="submit" variant="primary" icon={<BookOpen className="size-4" />}>
            Log reading
          </Button>
        </form>
      </Card>

      <Card title="Weekly reading" subtitle={`Read on ${daysRead} of 7 days · ${weekPages.reduce((a, b) => a + b, 0)} pages`}>
        <div className="flex h-28 items-end gap-2">
          {week.map((d, i) => (
            <div key={d} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-[10.5px] text-subtle tabular">{weekPages[i] || ''}</span>
              <motion.div
                className={cn('w-full max-w-7 rounded-md', weekPages[i] ? 'bg-accent' : 'bg-fill-strong')}
                initial={false}
                animate={{ height: Math.max(4, (weekPages[i] / maxPages) * 72) }}
                transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
              />
              <span className={cn('text-[11px]', d === date ? 'font-semibold' : 'text-subtle')}>{fmt(d, 'EEEEE')}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="History" subtitle={`${allPages} pages recorded in total`}>
        {history.length === 0 ? (
          <EmptyState compact icon={<BookOpen />} title="No reading logged yet" />
        ) : (
          <ul className="-mx-2 flex max-h-[360px] flex-col overflow-y-auto">
            {history.slice(0, 100).map((q) => (
              <li key={q.id} className="group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-fill">
                <span className="w-16 shrink-0 text-[12.5px] text-muted">{fmt(q.date, 'd MMM')}</span>
                <span className="min-w-0 flex-1">
                  <span className="text-[14px]">
                    {q.pages} pages · {q.minutes} min
                  </span>
                  {q.notes && <span className="block truncate text-[12.5px] text-subtle">{q.notes}</span>}
                </span>
                <IconButton label="Edit entry" className="size-8" onClick={() => setEditing(q)}>
                  <Pencil className="size-3.5" />
                </IconButton>
                <IconButton label="Delete entry" className="size-8 hover:text-danger" onClick={() => setDeleting(q)}>
                  <Trash2 className="size-3.5" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <QuranEdit record={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete reading entry?"
        message="This entry will be removed from your history."
        onConfirm={() => deleting && remove('quran_records', deleting.id, { undo: true, label: 'Entry' })}
      />
    </>
  )
}

function QuranEdit({ record, onClose }: { record: QuranRecord | null; onClose: () => void }) {
  const { update } = useData()
  const [f, setF] = useState({ date: '', pages: '0', minutes: '0', notes: '' })
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (record) setF({ date: record.date, pages: String(record.pages), minutes: String(record.minutes), notes: record.notes })
    setErr(null)
  }, [record])
  const save = async () => {
    const p = Number(f.pages)
    const m = Number(f.minutes)
    if (!f.date) return setErr('Date is required.')
    if (!(p >= 0 && m >= 0)) return setErr('Use positive numbers.')
    if (record && (await update('quran_records', record.id, { date: f.date, pages: Math.round(p), minutes: Math.round(m), notes: f.notes.trim() }))) onClose()
  }
  return (
    <Modal
      open={!!record}
      onClose={onClose}
      title="Edit reading"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Input wrapClass="col-span-2" label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        <Input label="Pages" type="number" min={0} value={f.pages} onChange={(e) => setF({ ...f, pages: e.target.value })} />
        <Input label="Minutes" type="number" min={0} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} />
        <TextArea wrapClass="col-span-2" label="Notes" value={f.notes} error={err} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </div>
    </Modal>
  )
}
