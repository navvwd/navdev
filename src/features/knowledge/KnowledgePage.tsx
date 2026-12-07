import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookOpen, ExternalLink, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import type { ImplStatus, KnowledgeCategory, LearningEntry, NewRow, SourceType } from '../../types'
import { useData } from '../../hooks/useData'
import { useToast } from '../../hooks/useToast'
import { IMPL_STATUS_LABEL, IMPL_STATUSES, KNOWLEDGE_CATEGORIES, SOURCE_TYPES } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { fmt, shiftDate, weekDays } from '../../lib/date'
import { Badge, Card, EmptyState, PageHeader, Segmented, Stat } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { Input, Select, TextArea } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { SearchInput } from '../../components/ui/SearchInput'

const catLabel = Object.fromEntries(KNOWLEDGE_CATEGORIES.map((c) => [c.id, c.label])) as Record<KnowledgeCategory, string>
const srcLabel = Object.fromEntries(SOURCE_TYPES.map((c) => [c.id, c.label])) as Record<SourceType, string>
const statusTone: Record<ImplStatus, 'neutral' | 'accent' | 'success' | 'warn'> = {
  to_try: 'neutral',
  in_progress: 'accent',
  implemented: 'success',
  reference: 'neutral',
}
const isHttp = (u: string) => /^https?:\/\/\S+$/i.test(u.trim())
const headline = (e: LearningEntry) => (e.title ?? '').trim() || e.topic
const PAGE = 30

type DateFilter = 'all' | 'week' | 'month' | '90' | 'custom'

export default function KnowledgePage() {
  const { db, today } = useData()
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const query = useDeferredValue(q) // search stays responsive while typing, filtering runs at lower priority
  const [cat, setCat] = useState<KnowledgeCategory | 'all'>('all')
  const [st, setSt] = useState<ImplStatus | 'all'>('all')
  const [when, setWhen] = useState<DateFilter>('all')
  const [range, setRange] = useState({ from: '', to: '' })
  const [sort, setSort] = useState<'new' | 'old'>('new')
  const [limit, setLimit] = useState(PAGE)
  const [form, setForm] = useState<{ open: boolean; entry: LearningEntry | null }>({ open: false, entry: null })
  const [viewing, setViewing] = useState<string | null>(null)
  const quickRef = useRef<HTMLTextAreaElement>(null)

  const entries = db.learning_entries
  const list = useMemo(() => {
    const t = query.trim().toLowerCase()
    const from =
      when === 'week' ? weekDays(today)[0] : when === 'month' ? today.slice(0, 8) + '01' : when === '90' ? shiftDate(today, -89) : when === 'custom' ? range.from : ''
    const to = when === 'custom' ? range.to : ''
    const xs = entries.filter(
      (e) =>
        (cat === 'all' || e.category === cat) &&
        (st === 'all' || e.status === st || (st === 'to_try' && e.status === 'reference')) &&
        (!from || e.date >= from) &&
        (!to || e.date <= to) &&
        (!t ||
          [e.topic, e.title, e.source, e.learned, e.takeaway, e.implementation, e.implementation_notes].some((x) => (x ?? '').toLowerCase().includes(t))),
    )
    return xs.sort((a, b) => {
      const c = a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at)
      return sort === 'old' ? c : -c
    })
  }, [entries, query, cat, st, when, range, sort, today])

  useEffect(() => setLimit(PAGE), [query, cat, st, when, range, sort])

  const week = new Set(weekDays(today))
  const thisWeek = entries.filter((e) => week.has(e.date)).length
  const inProgress = entries.filter((e) => e.status === 'in_progress').length
  const implemented = entries.filter((e) => e.status === 'implemented').length
  const viewed = entries.find((e) => e.id === viewing) ?? null
  const filtered = q || cat !== 'all' || st !== 'all' || when !== 'all'

  return (
    <>
      <PageHeader
        title="Knowledge"
        subtitle="What you learn — and what you actually put into practice."
        actions={
          entries.length > 0 && (
            <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ open: true, entry: null })}>
              New entry
            </Button>
          )
        }
      />

      {entries.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Sparkles />}
            title="Your knowledge library starts here."
            message="Capture an idea from a video, article, book or podcast — and track whether you put it into practice."
            action={
              <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ open: true, entry: null })}>
                Add your first insight
              </Button>
            }
          />
          <div className="mx-auto max-w-xl border-t border-line pt-5">
            <QuickAdd inputRef={quickRef} />
          </div>
        </Card>
      ) : (
        <>
          <div className="mb-5 grid gap-4 sm:gap-5 lg:grid-cols-[1fr_1.35fr]">
            <Card>
              <div className="grid grid-cols-2 gap-4 min-[420px]:grid-cols-4 lg:grid-cols-2">
                <Stat label="Entries" value={entries.length} />
                <Stat label="This week" value={thisWeek} />
                <Stat label="In progress" value={inProgress} />
                <Stat label="Implemented" value={implemented} />
              </div>
            </Card>
            <Card title="Daily learning" subtitle="Save something you learned — under a minute.">
              <QuickAdd inputRef={quickRef} compact />
            </Card>
          </div>

          <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-center">
            <SearchInput value={q} onChange={setQ} placeholder="Search your library" className="md:flex-1" />
            <div className="grid grid-cols-2 gap-2 min-[480px]:flex min-[480px]:flex-wrap">
              <FilterSelect label="Date" value={when} onChange={(v) => setWhen(v as DateFilter)} options={[
                { v: 'all', l: 'All time' },
                { v: 'week', l: 'This week' },
                { v: 'month', l: 'This month' },
                { v: '90', l: 'Last 90 days' },
                { v: 'custom', l: 'Custom range' },
              ]} />
              <FilterSelect label="Status" value={st} onChange={(v) => setSt(v as ImplStatus | 'all')} options={[{ v: 'all', l: 'Any status' }, ...IMPL_STATUSES.map((s) => ({ v: s.id, l: s.label }))]} />
              <FilterSelect label="Sort" value={sort} onChange={(v) => setSort(v as 'new' | 'old')} options={[
                { v: 'new', l: 'Newest first' },
                { v: 'old', l: 'Oldest first' },
              ]} />
            </div>
          </div>
          {when === 'custom' && (
            <div className="mb-3 grid grid-cols-2 gap-3 sm:max-w-md">
              <Input label="From" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
              <Input label="To" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            </div>
          )}
          <div className="scrollbar-none -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Category">
            {[{ id: 'all' as const, label: 'All' }, ...KNOWLEDGE_CATEGORIES].map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                aria-pressed={cat === c.id}
                className={cn(
                  'h-9 shrink-0 rounded-full px-3.5 text-[13.5px] font-medium whitespace-nowrap transition-colors',
                  cat === c.id ? 'bg-accent text-accent-ink' : 'bg-fill-strong text-ink hover:bg-line-strong',
                )}
              >
                {c.label}
              </button>
            ))}
          </div>

          {list.length === 0 ? (
            <Card>
              <EmptyState icon={<BookOpen />} title="No entries match" message="Try a different search, category or date range." />
            </Card>
          ) : (
            <>
              {filtered && <p className="mb-2 text-[13px] text-muted">{list.length === 1 ? '1 entry' : `${list.length} entries`}</p>}
              <ul className="grid gap-3">
                {list.slice(0, limit).map((e) => (
                  <li key={e.id}>
                    <button onClick={() => setViewing(e.id)} className="glass-card flex w-full min-w-0 flex-col gap-2 rounded-[22px] p-4 text-left transition-transform active:scale-[0.99] sm:p-5">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[12.5px] text-muted">
                        <span className="whitespace-nowrap">{fmt(e.date, 'd MMM yyyy')}</span>
                        <span aria-hidden>·</span>
                        <span>{srcLabel[e.source_type] ?? 'Other'}</span>
                        {e.source && (
                          <>
                            <span aria-hidden>·</span>
                            <span className="max-w-[180px] truncate">{e.source}</span>
                          </>
                        )}
                      </div>
                      <p className="text-[16px] leading-snug font-semibold tracking-tight break-words">{headline(e)}</p>
                      {(e.title ?? '').trim() && e.topic && <p className="-mt-1 text-[13px] text-muted">{e.topic}</p>}
                      {(e.takeaway || e.learned) && <p className="line-clamp-2 text-[14px] leading-relaxed text-muted">{e.takeaway || e.learned}</p>}
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <Badge>{catLabel[e.category] ?? 'Other'}</Badge>
                        <Badge tone={statusTone[e.status]}>{IMPL_STATUS_LABEL[e.status]}</Badge>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              {list.length > limit && (
                <div className="mt-4 flex justify-center">
                  <Button onClick={() => setLimit((l) => l + PAGE)}>Show more ({list.length - limit})</Button>
                </div>
              )}
            </>
          )}
        </>
      )}

      <EntryDetail entry={viewed} onClose={() => setViewing(null)} onEdit={(e) => setForm({ open: true, entry: e })} />
      <EntryForm open={form.open} entry={form.entry} onClose={() => setForm({ open: false, entry: null })} />
    </>
  )
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { v: string; l: string }[] }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 min-w-0 cursor-pointer rounded-full bg-fill-strong px-4 text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      {options.map((o) => (
        <option key={o.v} value={o.v}>
          {o.l}
        </option>
      ))}
    </select>
  )
}

/** Quick capture: topic + what you learned + category/source. Enter in the topic or ⌘/Ctrl+Enter saves. */
function QuickAdd({ inputRef, compact }: { inputRef: React.RefObject<HTMLTextAreaElement | null>; compact?: boolean }) {
  const { today, insert } = useData()
  const { toast } = useToast()
  const [topic, setTopic] = useState('')
  const [learned, setLearned] = useState('')
  const [category, setCategory] = useState<KnowledgeCategory>('business')
  const [source, setSource] = useState<SourceType>('youtube')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!topic.trim()) return setErr('Add a topic.')
    if (!learned.trim()) return setErr('Write what you learned.')
    setErr(null)
    setBusy(true)
    const ok = await insert('learning_entries', { ...blank(today), topic: topic.trim(), learned: learned.trim(), category, source_type: source })
    setBusy(false)
    if (ok) {
      setTopic('')
      setLearned('')
      toast('Saved to your library')
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      className="flex flex-col gap-3"
    >
      {!compact && <p className="t-headline">Quick add</p>}
      <Input label="Topic" placeholder="e.g. Pricing psychology" value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} />
      <TextArea
        ref={inputRef}
        label="What I learned"
        rows={2}
        placeholder="One idea worth keeping…"
        value={learned}
        error={err}
        onChange={(e) => setLearned(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            void save()
          }
        }}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as KnowledgeCategory)} options={KNOWLEDGE_CATEGORIES.map((s) => ({ value: s.id, label: s.label }))} />
        <Select label="Source" value={source} onChange={(e) => setSource(e.target.value as SourceType)} options={SOURCE_TYPES.map((s) => ({ value: s.id, label: s.label }))} />
        <Button type="submit" variant="primary" loading={busy} className="col-span-2 sm:col-span-1" icon={<Plus className="size-4" />}>
          Save
        </Button>
      </div>
    </form>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[12px] font-semibold tracking-wide text-subtle uppercase">{label}</p>
      <div className="text-[15px] leading-relaxed break-words whitespace-pre-line">{children}</div>
    </div>
  )
}

function EntryDetail({ entry, onClose, onEdit }: { entry: LearningEntry | null; onClose: () => void; onEdit: (e: LearningEntry) => void }) {
  const { update, remove } = useData()
  const [notes, setNotes] = useState('')
  const [deleting, setDeleting] = useState(false)
  useEffect(() => setNotes(entry?.implementation_notes ?? ''), [entry?.id, entry?.implementation_notes])
  const last = useRef<LearningEntry | null>(null)
  if (entry) last.current = entry
  const e = entry ?? last.current // keep content during the close animation

  return (
    <>
      <Modal open={!!entry} onClose={onClose} title={e ? headline(e) : ''} description={e ? `${fmt(e.date, 'd MMM yyyy')} · ${catLabel[e.category] ?? 'Other'}` : undefined} size="lg">
        {e && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2 text-[13.5px] text-muted">
              {(e.title ?? '').trim() && <Badge>{e.topic}</Badge>}
              <span>{srcLabel[e.source_type] ?? 'Other'}</span>
              {e.source && <span className="min-w-0 truncate">· {e.source}</span>}
              {isHttp(e.url) && (
                <a href={e.url.trim()} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 font-medium text-accent hover:bg-accent-soft">
                  <ExternalLink className="size-3.5" /> Open source
                </a>
              )}
            </div>
            {e.learned && <Section label="What I learned">{e.learned}</Section>}
            {e.takeaway && <Section label="Important takeaways">{e.takeaway}</Section>}
            {e.implementation && <Section label="Implementation ideas">{e.implementation}</Section>}

            <div className="rounded-2xl bg-fill p-4">
              <p className="mb-2 text-[12px] font-semibold tracking-wide text-subtle uppercase">Implementation</p>
              <Segmented<ImplStatus>
                layoutId="impl-status"
                value={e.status === 'reference' ? 'to_try' : e.status}
                onChange={(v) => update('learning_entries', e.id, { status: v })}
                options={IMPL_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
              />
              <TextArea
                wrapClass="mt-3"
                label="Implementation notes"
                rows={3}
                placeholder="What you tried, results, next step…"
                value={notes}
                onChange={(ev) => setNotes(ev.target.value)}
                onBlur={() => notes !== (e.implementation_notes ?? '') && update('learning_entries', e.id, { implementation_notes: notes.trim() })}
              />
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4">
              <Button variant="ghost" className="text-danger" icon={<Trash2 className="size-4" />} onClick={() => setDeleting(true)}>
                Delete
              </Button>
              <Button
                icon={<Pencil className="size-4" />}
                onClick={() => {
                  onClose()
                  onEdit(e)
                }}
              >
                Edit entry
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this entry?"
        message={`“${e ? headline(e) : ''}” will be removed from your library.`}
        onConfirm={() => {
          if (!e) return
          onClose()
          void remove('learning_entries', e.id, { undo: true, label: 'Entry' })
        }}
      />
    </>
  )
}

function blank(date: string): NewRow<'learning_entries'> {
  return {
    date,
    topic: '',
    title: '',
    source_type: 'youtube',
    source: '',
    url: '',
    category: 'business',
    learned: '',
    takeaway: '',
    implementation: '',
    implementation_notes: '',
    status: 'to_try',
  }
}

function EntryForm({ open, entry, onClose }: { open: boolean; entry: LearningEntry | null; onClose: () => void }) {
  const { today, insert, update } = useData()
  const { toast } = useToast()
  const [f, setF] = useState(() => blank(today))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (entry) {
      const { id: _a, created_at: _b, updated_at: _c, user_id: _d, ...rest } = entry
      setF({ ...blank(today), ...rest, title: rest.title ?? '', implementation_notes: rest.implementation_notes ?? '' })
    } else setF(blank(today))
  }, [open, entry, today])

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  async function save() {
    const e: Record<string, string> = {}
    if (!f.topic.trim()) e.topic = 'Topic is required.'
    if (!f.date) e.date = 'Date is required.'
    if (f.url.trim() && !isHttp(f.url)) e.url = 'Use a full link starting with http(s)://'
    if (!f.learned.trim() && !f.takeaway.trim()) e.learned = 'Write what you learned or a key takeaway.'
    setErrors(e)
    if (Object.keys(e).length) return
    const row = { ...f, topic: f.topic.trim(), title: f.title.trim(), url: f.url.trim(), source: f.source.trim() }
    setBusy(true)
    const ok = entry ? await update('learning_entries', entry.id, row) : await insert('learning_entries', row)
    setBusy(false)
    if (ok) {
      toast(entry ? 'Entry updated' : 'Added to your library')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={entry ? 'Edit entry' : 'New learning entry'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Topic" placeholder="Positioning" value={f.topic} maxLength={200} error={errors.topic} onChange={(e) => set('topic', e.target.value)} />
        <Input label="Title (optional)" placeholder="Name the exact customer and outcome" value={f.title} maxLength={200} onChange={(e) => set('title', e.target.value)} />
        <Select label="Source type" value={f.source_type} onChange={(e) => set('source_type', e.target.value as SourceType)} options={SOURCE_TYPES.map((s) => ({ value: s.id, label: s.label }))} />
        <Input label="Source" placeholder="Channel, author, publication" value={f.source} onChange={(e) => set('source', e.target.value)} />
        <Input wrapClass="sm:col-span-2" label="Source URL (optional)" type="url" inputMode="url" placeholder="https://" value={f.url} error={errors.url} onChange={(e) => set('url', e.target.value)} />
        <Select label="Category" value={f.category} onChange={(e) => set('category', e.target.value as KnowledgeCategory)} options={KNOWLEDGE_CATEGORIES.map((s) => ({ value: s.id, label: s.label }))} />
        <Input label="Date" type="date" value={f.date} error={errors.date} onChange={(e) => set('date', e.target.value)} />
        <TextArea wrapClass="sm:col-span-2" label="What I learned" rows={3} value={f.learned} error={errors.learned} onChange={(e) => set('learned', e.target.value)} />
        <TextArea wrapClass="sm:col-span-2" label="Important takeaways" rows={2} value={f.takeaway} onChange={(e) => set('takeaway', e.target.value)} />
        <TextArea wrapClass="sm:col-span-2" label="Implementation ideas" rows={2} value={f.implementation} onChange={(e) => set('implementation', e.target.value)} />
        <Select
          label="Implementation status"
          value={f.status === 'reference' ? 'to_try' : f.status}
          onChange={(e) => set('status', e.target.value as ImplStatus)}
          options={IMPL_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
        />
        <TextArea wrapClass="sm:col-span-2" label="Implementation notes" rows={2} value={f.implementation_notes} onChange={(e) => set('implementation_notes', e.target.value)} />
      </div>
    </Modal>
  )
}
