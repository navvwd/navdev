import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, ExternalLink, Lightbulb, Pencil, Plus, Trash2 } from 'lucide-react'
import type { ImplStatus, KnowledgeCategory, LearningEntry, NewRow, SourceType } from '../../types'
import { useData } from '../../hooks/useData'
import { useToast } from '../../hooks/useToast'
import { IMPL_STATUSES, INSIGHTS, KNOWLEDGE_CATEGORIES, SOURCE_TYPES } from '../../lib/constants'
import { dayOfYear, fmt, weekDays } from '../../lib/date'
import { Badge, Card, EmptyState, PageHeader, Stat } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, Select, TextArea } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { SearchInput } from '../../components/ui/SearchInput'

const catLabel = Object.fromEntries(KNOWLEDGE_CATEGORIES.map((c) => [c.id, c.label])) as Record<KnowledgeCategory, string>
const srcLabel = Object.fromEntries(SOURCE_TYPES.map((c) => [c.id, c.label])) as Record<SourceType, string>
const statusLabel = Object.fromEntries(IMPL_STATUSES.map((c) => [c.id, c.label])) as Record<ImplStatus, string>
const statusTone: Record<ImplStatus, 'neutral' | 'accent' | 'success' | 'warn'> = {
  to_try: 'warn',
  in_progress: 'accent',
  implemented: 'success',
  reference: 'neutral',
}

export default function KnowledgePage() {
  const { db, today, update } = useData()
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [cat, setCat] = useState<KnowledgeCategory | 'all'>('all')
  const [src, setSrc] = useState<SourceType | 'all'>('all')
  const [st, setSt] = useState<ImplStatus | 'all'>('all')
  const [sort, setSort] = useState<'new' | 'old' | 'topic'>('new')
  const [form, setForm] = useState<{ open: boolean; entry: LearningEntry | null }>({ open: false, entry: null })
  const [deleting, setDeleting] = useState<LearningEntry | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const { remove } = useData()

  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    const xs = db.learning_entries.filter(
      (e) =>
        (cat === 'all' || e.category === cat) &&
        (src === 'all' || e.source_type === src) &&
        (st === 'all' || e.status === st) &&
        (!t || [e.topic, e.source, e.learned, e.takeaway, e.implementation].some((x) => x.toLowerCase().includes(t))),
    )
    return xs.sort((a, b) =>
      sort === 'topic' ? a.topic.localeCompare(b.topic) : sort === 'old' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at),
    )
  }, [db.learning_entries, q, cat, src, st, sort])

  const week = new Set(weekDays(today))
  const thisWeek = db.learning_entries.filter((e) => week.has(e.date)).length
  const implemented = db.learning_entries.filter((e) => e.status === 'implemented').length
  const toTry = db.learning_entries.filter((e) => e.status === 'to_try' || e.status === 'in_progress').length

  return (
    <>
      <PageHeader
        title="Knowledge"
        subtitle="A journal of what you learn — and what you actually put into practice."
        actions={
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ open: true, entry: null })}>
            Log learning
          </Button>
        }
      />

      <div className="mb-5 grid gap-5 lg:grid-cols-[1fr_1.35fr]">
        <Card>
          <div className="grid grid-cols-3 gap-4">
            <Stat label="This week" value={thisWeek} />
            <Stat label="To implement" value={toTry} />
            <Stat label="Implemented" value={implemented} />
          </div>
        </Card>
        <DailyDiscovery />
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput value={q} onChange={setQ} placeholder="Search your library" className="flex-1" />
        <div className="flex flex-wrap gap-2">
          {[
            { v: cat, set: (x: string) => setCat(x as KnowledgeCategory | 'all'), all: 'All categories', opts: KNOWLEDGE_CATEGORIES, label: 'Category' },
            { v: src, set: (x: string) => setSrc(x as SourceType | 'all'), all: 'All sources', opts: SOURCE_TYPES, label: 'Source' },
            { v: st, set: (x: string) => setSt(x as ImplStatus | 'all'), all: 'Any status', opts: IMPL_STATUSES, label: 'Status' },
          ].map((f) => (
            <select key={f.label} aria-label={f.label} value={f.v} onChange={(e) => f.set(e.target.value)} className="h-10 cursor-pointer rounded-full bg-fill-strong px-4 text-[14px] font-medium outline-none">
              <option value="all">{f.all}</option>
              {f.opts.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          ))}
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-10 cursor-pointer rounded-full bg-fill-strong px-4 text-[14px] font-medium outline-none">
            <option value="new">Newest</option>
            <option value="old">Oldest</option>
            <option value="topic">Topic A–Z</option>
          </select>
        </div>
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookOpen />}
            title={db.learning_entries.length ? 'No entries match' : 'Your library is empty'}
            message={db.learning_entries.length ? 'Try a different search or filter.' : 'Log something you learned today — a video, an article, a chapter.'}
          />
        </Card>
      ) : (
        <ul className="grid gap-3">
          <AnimatePresence initial={false}>
            {list.map((e) => {
              const open = expanded === e.id
              return (
                <motion.li
                  key={e.id}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="glass-card rounded-[24px]"
                >
                  <button onClick={() => setExpanded(open ? null : e.id)} className="flex w-full items-start gap-4 p-4 text-left sm:p-5" aria-expanded={open}>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                        <span>{fmt(e.date, 'd MMM yyyy')}</span>
                        <span>·</span>
                        <span>{srcLabel[e.source_type]}</span>
                        {e.source && (
                          <>
                            <span>·</span>
                            <span className="max-w-[200px] truncate">{e.source}</span>
                          </>
                        )}
                      </div>
                      <p className="text-[16px] font-medium tracking-tight">{e.topic}</p>
                      {e.takeaway && <p className={open ? 'mt-1 text-[14px] text-muted' : 'mt-1 line-clamp-1 text-[14px] text-muted'}>{e.takeaway}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Badge>{catLabel[e.category]}</Badge>
                      <Badge tone={statusTone[e.status]}>{statusLabel[e.status]}</Badge>
                    </div>
                  </button>
                  <motion.div initial={false} animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }} className="overflow-hidden">
                    <div className="flex flex-col gap-4 border-t border-line px-4 py-4 sm:px-5">
                      {e.learned && (
                        <div>
                          <p className="mb-1 text-[12px] font-semibold tracking-wide text-subtle uppercase">What I learned</p>
                          <p className="text-[14.5px] leading-relaxed whitespace-pre-line">{e.learned}</p>
                        </div>
                      )}
                      {e.implementation && (
                        <div>
                          <p className="mb-1 text-[12px] font-semibold tracking-wide text-subtle uppercase">How I can implement it</p>
                          <p className="text-[14.5px] leading-relaxed whitespace-pre-line">{e.implementation}</p>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Implementation status"
                          value={e.status}
                          onChange={(ev) => update('learning_entries', e.id, { status: ev.target.value as ImplStatus })}
                          className="h-8 cursor-pointer rounded-lg bg-fill-strong px-2 text-[13px] outline-none"
                        >
                          {IMPL_STATUSES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        {e.url && (
                          <a href={e.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-accent hover:bg-accent-soft">
                            <ExternalLink className="size-3.5" /> Open source
                          </a>
                        )}
                        <span className="flex-1" />
                        <IconButton label="Edit entry" onClick={() => setForm({ open: true, entry: e })}>
                          <Pencil className="size-4" />
                        </IconButton>
                        <IconButton label="Delete entry" className="hover:text-danger" onClick={() => setDeleting(e)}>
                          <Trash2 className="size-4" />
                        </IconButton>
                      </div>
                    </div>
                  </motion.div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}

      <EntryForm open={form.open} entry={form.entry} onClose={() => setForm({ open: false, entry: null })} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this entry?"
        message={`“${deleting?.topic ?? ''}” will be removed from your library.`}
        onConfirm={() => deleting && remove('learning_entries', deleting.id, { undo: true, label: 'Entry' })}
      />
    </>
  )
}

function DailyDiscovery() {
  const { today } = useData()
  const d = dayOfYear(today)
  const pick = (tag: 'Marketing' | 'Business' | 'Technology') => {
    const xs = INSIGHTS.filter((i) => i.tag === tag)
    return xs[d % xs.length]
  }
  const items = [pick('Marketing'), pick('Technology'), pick('Business')]
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Lightbulb className="size-4 text-muted" /> Daily discovery
        </span>
      }
      action={<Badge tone="warn">Sample content</Badge>}
    >
      <ul className="flex flex-col gap-2.5">
        {items.map((i) => (
          <li key={i.tag} className="text-[13.5px] leading-relaxed">
            <span className="mr-1.5 font-semibold">{i.tag}.</span>
            <span className="text-muted">{i.text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] text-subtle">
        Evergreen principles, not live news. No external news source is connected yet.
      </p>
    </Card>
  )
}

function blank(date: string): NewRow<'learning_entries'> {
  return { date, topic: '', source_type: 'youtube', source: '', url: '', category: 'marketing', learned: '', takeaway: '', implementation: '', status: 'to_try' }
}

function EntryForm({ open, entry, onClose }: { open: boolean; entry: LearningEntry | null; onClose: () => void }) {
  const { today, insert, update } = useData()
  const { toast } = useToast()
  const [f, setF] = useState(() => blank(today))
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (entry) {
      const { id: _a, created_at: _b, updated_at: _c, user_id: _d, ...rest } = entry
      setF(rest)
    } else setF(blank(today))
  }, [open, entry, today])

  async function save() {
    const e: Record<string, string> = {}
    if (!f.topic.trim()) e.topic = 'Topic is required.'
    if (!f.date) e.date = 'Date is required.'
    if (f.url && !/^https?:\/\/\S+$/i.test(f.url.trim())) e.url = 'Use a full link starting with http(s)://'
    if (!f.learned.trim() && !f.takeaway.trim()) e.takeaway = 'Write at least a key takeaway.'
    setErrors(e)
    if (Object.keys(e).length) return
    const row = { ...f, topic: f.topic.trim(), url: f.url.trim(), source: f.source.trim() }
    const ok = entry ? await update('learning_entries', entry.id, row) : await insert('learning_entries', row)
    if (ok) {
      toast(entry ? 'Entry updated' : 'Added to your library')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={entry ? 'Edit entry' : 'Log learning'}
      size="lg"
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
      <div className="grid gap-4 sm:grid-cols-2">
        <Input wrapClass="sm:col-span-2" label="Topic" placeholder="Positioning for service businesses" value={f.topic} error={errors.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} />
        <Select label="Source type" value={f.source_type} onChange={(e) => setF({ ...f, source_type: e.target.value as SourceType })} options={SOURCE_TYPES.map((s) => ({ value: s.id, label: s.label }))} />
        <Input label="Source" placeholder="Channel, author, publication" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} />
        <Input wrapClass="sm:col-span-2" label="URL (optional)" type="url" placeholder="https://" value={f.url} error={errors.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
        <Select label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as KnowledgeCategory })} options={KNOWLEDGE_CATEGORIES.map((s) => ({ value: s.id, label: s.label }))} />
        <Input label="Date" type="date" value={f.date} error={errors.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        <TextArea wrapClass="sm:col-span-2" label="What I learned" rows={3} value={f.learned} onChange={(e) => setF({ ...f, learned: e.target.value })} />
        <TextArea wrapClass="sm:col-span-2" label="Key takeaway" rows={2} value={f.takeaway} error={errors.takeaway} onChange={(e) => setF({ ...f, takeaway: e.target.value })} />
        <TextArea wrapClass="sm:col-span-2" label="How I can implement it" rows={2} value={f.implementation} onChange={(e) => setF({ ...f, implementation: e.target.value })} />
        <Select label="Implementation status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ImplStatus })} options={IMPL_STATUSES.map((s) => ({ value: s.id, label: s.label }))} />
      </div>
    </Modal>
  )
}
