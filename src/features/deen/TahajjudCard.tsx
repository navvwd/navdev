import { useEffect, useMemo, useState } from 'react'
import { Moon, Pencil, Trash2 } from 'lucide-react'
import type { TahajjudRecord } from '../../types'
import { useData } from '../../hooks/useData'
import { useTahajjud } from '../../hooks/useDomain'
import { cn } from '../../lib/cn'
import { fmt, formatTime, nowHM, rangeDays, weekDays } from '../../lib/date'
import { Badge, Card, CheckCircle, EmptyState, Stat } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, TextArea } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { ProgressBar } from '../../components/ui/Progress'

/**
 * Tahajjud — voluntary night prayer. Tracked in its own table and shown separately; it never
 * counts toward (or against) the five obligatory prayers, and a day without an entry is simply
 * "no entry", not a missed prayer.
 */
export function TahajjudCard({ date }: { date: string }) {
  const { db, tz, missing, remove } = useData()
  const save = useTahajjud()
  const [editing, setEditing] = useState<TahajjudRecord | 'new' | null>(null)
  const [deleting, setDeleting] = useState<TahajjudRecord | null>(null)
  const unavailable = missing.includes('tahajjud_records')

  const byDate = useMemo(() => new Map(db.tahajjud_records.filter((t) => t.completed).map((t) => [t.date, t])), [db.tahajjud_records])
  const rec = db.tahajjud_records.find((t) => t.date === date)
  const done = !!rec?.completed

  const week = weekDays(date)
  const weekCount = week.filter((d) => byDate.has(d)).length
  const monthPrefix = date.slice(0, 7)
  const monthDays = Number(fmt(date, 'd')) // days elapsed in this month up to the selected date
  const monthCount = [...byDate.keys()].filter((d) => d.startsWith(monthPrefix) && d <= date).length
  const last30 = rangeDays(date, 30).filter((d) => byDate.has(d)).length
  const history = useMemo(
    () => [...db.tahajjud_records].filter((t) => t.completed).sort((a, b) => b.date.localeCompare(a.date)),
    [db.tahajjud_records],
  )

  return (
    <>
      <Card
        title={
          <span className="flex items-center gap-2">
            <Moon className="size-4 text-muted" /> Tahajjud
          </span>
        }
        subtitle="Voluntary night prayer · tracked separately from the five daily prayers"
        action={<Badge tone="accent">Voluntary</Badge>}
      >
        {unavailable ? (
          <p className="rounded-xl bg-fill p-3.5 text-[13.5px] text-muted">Tahajjud tracking needs a one-time database update before it can save entries.</p>
        ) : (
          <>
            <div className="flex items-center gap-3.5">
              <CheckCircle
                size={26}
                checked={done}
                label={`Tahajjud ${fmt(date, 'd MMM')} ${done ? 'prayed' : 'not recorded'}`}
                onChange={() => save(date, { completed: !done, time: done ? rec?.time ?? null : rec?.time || nowHM(tz).hm })}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-medium">{fmt(date, 'EEEE, d MMM')}</p>
                <p className="truncate text-[12.5px] text-muted">
                  {done ? (rec?.time ? `Prayed at ${formatTime(rec.time)}` : 'Prayed') : 'No entry'}
                  {done && rec?.notes ? ` · ${rec.notes}` : ''}
                </p>
              </div>
              <IconButton label="Edit Tahajjud details" onClick={() => setEditing(rec ?? 'new')}>
                <Pencil className="size-4" />
              </IconButton>
            </div>

            <div className="mt-5 flex items-end justify-between gap-1.5" aria-label="This week">
              {week.map((d) => (
                <div key={d} className="flex flex-1 flex-col items-center gap-1.5">
                  <span
                    className={cn('block size-3.5 rounded-full transition-colors', byDate.has(d) ? 'bg-accent' : 'bg-fill-strong')}
                    aria-label={`${fmt(d, 'EEEE')}: ${byDate.has(d) ? 'prayed' : 'no entry'}`}
                  />
                  <span className={cn('text-[11px]', d === date ? 'font-semibold' : 'text-subtle')}>{fmt(d, 'EEEEE')}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
              <Stat label="This week" value={<>{weekCount}<span className="text-[15px] font-semibold text-subtle">/7</span></>} />
              <Stat label={fmt(date, 'MMMM')} value={<>{monthCount}<span className="text-[15px] font-semibold text-subtle">/{monthDays}</span></>} />
              <Stat label="Last 30 days" value={`${Math.round((last30 / 30) * 100)}%`} />
            </div>
            <div className="mt-3">
              <div className="mb-1.5 flex justify-between text-[12px] text-muted">
                <span>Voluntary consistency this month</span>
                <span className="tabular">{monthDays ? Math.round((monthCount / monthDays) * 100) : 0}%</span>
              </div>
              <ProgressBar value={monthDays ? (monthCount / monthDays) * 100 : 0} tone="accent" />
            </div>
          </>
        )}
      </Card>

      {!unavailable && (
        <Card title="Tahajjud history" subtitle={history.length ? `${history.length} ${history.length === 1 ? 'night' : 'nights'} recorded` : undefined}>
          {history.length === 0 ? (
            <EmptyState compact icon={<Moon />} title="No Tahajjud recorded yet" message="Mark a night above whenever you pray it." />
          ) : (
            <ul className="-mx-2 flex max-h-[300px] flex-col overflow-y-auto">
              {history.slice(0, 120).map((t) => (
                <li key={t.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-fill">
                  <span className="w-[72px] shrink-0 text-[12.5px] text-muted">{fmt(t.date, 'd MMM yy')}</span>
                  <span className="min-w-0 flex-1">
                    <span className="text-[14px]">{t.time ? formatTime(t.time) : 'Time not set'}</span>
                    {t.notes && <span className="block truncate text-[12.5px] text-subtle">{t.notes}</span>}
                  </span>
                  <IconButton label="Edit entry" className="size-9" onClick={() => setEditing(t)}>
                    <Pencil className="size-3.5" />
                  </IconButton>
                  <IconButton label="Delete entry" className="size-9 hover:text-danger" onClick={() => setDeleting(t)}>
                    <Trash2 className="size-3.5" />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <TahajjudEdit date={date} record={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this Tahajjud entry?"
        message="The entry will be removed from your history."
        onConfirm={() => deleting && remove('tahajjud_records', deleting.id, { undo: true, label: 'Entry' })}
      />
    </>
  )
}

function TahajjudEdit({ date, record, onClose }: { date: string; record: TahajjudRecord | 'new' | null; onClose: () => void }) {
  const { db, update, insert, tz } = useData()
  const [f, setF] = useState({ date, time: '', notes: '' })
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (!record) return
    setErr(null)
    setF(record === 'new' ? { date, time: nowHM(tz).hm, notes: '' } : { date: record.date, time: record.time ?? '', notes: record.notes })
  }, [record, date, tz])

  const save = async () => {
    if (!f.date) return setErr('Date is required.')
    const clash = db.tahajjud_records.find((t) => t.date === f.date && (record === 'new' || t.id !== record?.id))
    const row = { date: f.date, completed: true, time: f.time || null, notes: f.notes.trim() }
    let ok: boolean
    if (record && record !== 'new' && !clash) ok = await update('tahajjud_records', record.id, row)
    else if (clash) ok = await update('tahajjud_records', clash.id, row)
    else ok = !!(await insert('tahajjud_records', row))
    if (ok) onClose()
  }

  return (
    <Modal
      open={!!record}
      onClose={onClose}
      title="Tahajjud"
      description="Voluntary — not part of the five daily prayers."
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
        <Input label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        <Input label="Time" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
        <TextArea wrapClass="col-span-2" label="Notes (optional)" rows={3} placeholder="Rakaat, du’a, reflections…" value={f.notes} error={err} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </div>
    </Modal>
  )
}
