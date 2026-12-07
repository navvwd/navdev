import { useEffect, useMemo, useState } from 'react'
import { Briefcase, Mail, Phone, Plus, Trash2 } from 'lucide-react'
import type { Client, ClientPayment, ClientStatus, NewRow } from '../../types'
import { useData } from '../../hooks/useData'
import { useToast } from '../../hooks/useToast'
import { CLIENT_STATUSES } from '../../lib/constants'
import { fmt, relativeDay } from '../../lib/date'
import { cn } from '../../lib/cn'
import { money, payState, type PayState } from '../../utils/stats'
import { Badge, Card, EmptyState } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, Select, TextArea } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { SearchInput } from '../../components/ui/SearchInput'
import { PayBadge } from './PayBadge'

const blank: NewRow<'clients'> = {
  name: '',
  company: '',
  email: '',
  phone: '',
  services: '',
  project_value: 0,
  mrr: 0,
  status: 'active',
  next_follow_up: null,
  notes: '',
}

const statusTone: Record<ClientStatus, 'success' | 'accent' | 'neutral' | 'warn'> = {
  active: 'success',
  prospect: 'accent',
  paused: 'warn',
  completed: 'neutral',
}

export function clientPayState(payments: ClientPayment[], today: string): PayState | 'none' {
  if (!payments.length) return 'none'
  const states = payments.map((p) => payState(p, today))
  if (states.includes('overdue')) return 'overdue'
  if (states.includes('pending')) return 'pending'
  return 'paid'
}

export function Clients({ initialQuery = '' }: { initialQuery?: string }) {
  const { db, today, profile } = useData()
  const [q, setQ] = useState(initialQuery)
  const [status, setStatus] = useState<ClientStatus | 'all'>('all')
  const [sort, setSort] = useState<'name' | 'value' | 'follow' | 'mrr'>('name')
  const [form, setForm] = useState<{ open: boolean; client: Client | null }>({ open: false, client: null })
  const [detail, setDetail] = useState<string | null>(null)

  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    const xs = db.clients.filter(
      (c) =>
        (status === 'all' || c.status === status) &&
        (!t || [c.name, c.company, c.services, c.email].some((x) => x.toLowerCase().includes(t))),
    )
    return xs.sort((a, b) => {
      if (sort === 'value') return b.project_value - a.project_value
      if (sort === 'mrr') return b.mrr - a.mrr
      if (sort === 'follow') return (a.next_follow_up ?? '9999').localeCompare(b.next_follow_up ?? '9999')
      return a.name.localeCompare(b.name)
    })
  }, [db.clients, q, status, sort])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput value={q} onChange={setQ} placeholder="Search clients" className="flex-1" />
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value as ClientStatus | 'all')}
            className="h-10 cursor-pointer rounded-full bg-fill-strong px-4 text-[14px] font-medium outline-none"
          >
            <option value="all">All statuses</option>
            {CLIENT_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort clients"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="h-10 cursor-pointer rounded-full bg-fill-strong px-4 text-[14px] font-medium outline-none"
          >
            <option value="name">Name</option>
            <option value="value">Project value</option>
            <option value="mrr">MRR</option>
            <option value="follow">Next follow-up</option>
          </select>
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ open: true, client: null })}>
            Add client
          </Button>
        </div>
      </div>

      <Card className="p-2 sm:p-2">
        {list.length === 0 ? (
          <EmptyState
            icon={<Briefcase />}
            title={q || status !== 'all' ? 'No matches' : 'No clients yet'}
            message={q || status !== 'all' ? undefined : 'Add your first client to track value, payments and follow-ups.'}
          />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((c) => {
              const pays = db.client_payments.filter((p) => p.client_id === c.id)
              return (
                <li key={c.id}>
                  <button onClick={() => setDetail(c.id)} className="flex w-full items-center gap-4 rounded-xl px-3 py-3 text-left hover:bg-fill sm:px-4">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-medium">{c.name}</span>
                        <Badge tone={statusTone[c.status]}>{CLIENT_STATUSES.find((s) => s.id === c.status)?.label}</Badge>
                      </span>
                      <span className="block truncate text-[13px] text-muted">
                        {[c.company, c.services].filter(Boolean).join(' · ') || '—'}
                      </span>
                    </span>
                    <span className="hidden text-right md:block">
                      <span className="block text-[14px] tabular">{money(c.project_value, profile.currency)}</span>
                      <span className="block text-[12px] text-subtle">{c.mrr ? `${money(c.mrr, profile.currency)}/mo` : 'One-off'}</span>
                    </span>
                    <span className="hidden w-24 text-right text-[12.5px] sm:block">
                      {c.next_follow_up ? (
                        <span className={cn(c.next_follow_up < today ? 'text-danger' : 'text-muted')}>{relativeDay(c.next_follow_up, today)}</span>
                      ) : (
                        <span className="text-subtle">No follow-up</span>
                      )}
                    </span>
                    <PayBadge state={clientPayState(pays, today)} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <ClientForm open={form.open} client={form.client} onClose={() => setForm({ open: false, client: null })} />
      <ClientDetail
        id={detail}
        onClose={() => setDetail(null)}
        onEdit={(c) => {
          setDetail(null)
          setForm({ open: true, client: c })
        }}
      />
    </div>
  )
}

function ClientForm({ open, client, onClose }: { open: boolean; client: Client | null; onClose: () => void }) {
  const { insert, update } = useData()
  const { toast } = useToast()
  const [f, setF] = useState(blank)
  const [value, setValue] = useState('')
  const [mrr, setMrr] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (client) {
      const { id: _a, created_at: _b, updated_at: _c, user_id: _d, ...rest } = client
      setF(rest)
      setValue(String(client.project_value || ''))
      setMrr(String(client.mrr || ''))
    } else {
      setF(blank)
      setValue('')
      setMrr('')
    }
  }, [open, client])

  async function save() {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Client name is required.'
    const v = Number(value || 0)
    const m = Number(mrr || 0)
    if (!Number.isFinite(v) || v < 0) e.value = 'Enter a valid amount.'
    if (!Number.isFinite(m) || m < 0) e.mrr = 'Enter a valid amount.'
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Email looks invalid.'
    setErrors(e)
    if (Object.keys(e).length) return
    const row = { ...f, name: f.name.trim(), company: f.company.trim(), project_value: v, mrr: m }
    const ok = client ? await update('clients', client.id, row) : await insert('clients', row)
    if (ok) {
      toast(client ? 'Client updated' : 'Client added')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={client ? 'Edit client' : 'Add client'}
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
      <div className="grid grid-cols-2 gap-4">
        <Input label="Client name" value={f.name} error={errors.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input label="Company" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />
        <Input label="Email" type="email" value={f.email} error={errors.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Input label="Phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <Input wrapClass="col-span-2" label="Services provided" placeholder="Website, SEO, retainer…" value={f.services} onChange={(e) => setF({ ...f, services: e.target.value })} />
        <Input label="Project value" type="number" min={0} inputMode="decimal" value={value} error={errors.value} onChange={(e) => setValue(e.target.value)} />
        <Input label="Monthly recurring" type="number" min={0} inputMode="decimal" value={mrr} error={errors.mrr} onChange={(e) => setMrr(e.target.value)} hint="Leave empty if not recurring" />
        <Select
          label="Status"
          value={f.status}
          onChange={(e) => setF({ ...f, status: e.target.value as ClientStatus })}
          options={CLIENT_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
        />
        <Input label="Next follow-up" type="date" value={f.next_follow_up ?? ''} onChange={(e) => setF({ ...f, next_follow_up: e.target.value || null })} />
        <TextArea wrapClass="col-span-2" label="Notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </div>
    </Modal>
  )
}

function ClientDetail({ id, onClose, onEdit }: { id: string | null; onClose: () => void; onEdit: (c: Client) => void }) {
  const { db, today, profile, insert, update, remove } = useData()
  const [confirm, setConfirm] = useState(false)
  const [adding, setAdding] = useState(false)
  const [pay, setPay] = useState({ amount: '', due: today, note: '' })
  const [err, setErr] = useState<string | null>(null)
  const client = db.clients.find((c) => c.id === id) ?? null
  const payments = db.client_payments.filter((p) => p.client_id === id).sort((a, b) => b.due_date.localeCompare(a.due_date))
  const collected = payments.filter((p) => p.paid_on).reduce((a, p) => a + p.amount, 0)
  const outstanding = payments.filter((p) => !p.paid_on).reduce((a, p) => a + p.amount, 0)

  useEffect(() => {
    setAdding(false)
    setErr(null)
    if (client) setPay({ amount: client.mrr ? String(client.mrr) : '', due: today, note: '' })
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function addPayment() {
    const a = Number(pay.amount)
    if (!(a > 0)) return setErr('Amount must be greater than zero.')
    if (!pay.due) return setErr('Due date is required.')
    if (!client) return
    if (await insert('client_payments', { client_id: client.id, amount: a, due_date: pay.due, paid_on: null, note: pay.note.trim() })) {
      setAdding(false)
      setErr(null)
    }
  }

  return (
    <>
      <Modal
        open={!!client}
        onClose={onClose}
        title={client?.name ?? ''}
        description={[client?.company, client?.services].filter(Boolean).join(' · ')}
        size="lg"
        footer={
          client && (
            <>
              <Button variant="ghost" className="mr-auto text-danger" icon={<Trash2 className="size-4" />} onClick={() => setConfirm(true)}>
                Delete
              </Button>
              <Button onClick={() => onEdit(client)}>Edit details</Button>
            </>
          )
        }
      >
        {client && (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-4 rounded-2xl bg-fill p-4 sm:grid-cols-4">
              <div>
                <p className="text-[12px] text-muted">Project value</p>
                <p className="text-[15px] font-medium">{money(client.project_value, profile.currency)}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted">MRR</p>
                <p className="text-[15px] font-medium">{client.mrr ? money(client.mrr, profile.currency) : '—'}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted">Collected</p>
                <p className="text-[15px] font-medium">{money(collected, profile.currency)}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted">Outstanding</p>
                <p className="text-[15px] font-medium">{money(outstanding, profile.currency)}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px]">
              {client.email && (
                <a href={`mailto:${client.email}`} className="flex items-center gap-2 text-accent hover:underline">
                  <Mail className="size-3.5" /> {client.email}
                </a>
              )}
              {client.phone && (
                <a href={`tel:${client.phone}`} className="flex items-center gap-2 text-accent hover:underline">
                  <Phone className="size-3.5" /> {client.phone}
                </a>
              )}
              <span className="text-muted">
                Next follow-up: {client.next_follow_up ? fmt(client.next_follow_up, 'd MMM yyyy') : 'not set'}
              </span>
              {client.next_follow_up && (
                <button className="text-[13px] font-medium text-accent hover:underline" onClick={() => update('clients', client.id, { next_follow_up: null })}>
                  Mark followed up
                </button>
              )}
            </div>
            {client.notes && <p className="text-[14px] whitespace-pre-line text-muted">{client.notes}</p>}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">Payments</h3>
                <Button size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setAdding((a) => !a)}>
                  Add invoice
                </Button>
              </div>
              {adding && (
                <div className="mb-3 grid grid-cols-2 gap-3 rounded-2xl bg-fill p-3 sm:grid-cols-4">
                  <Input label="Amount" type="number" min={0} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
                  <Input label="Due date" type="date" value={pay.due} onChange={(e) => setPay({ ...pay, due: e.target.value })} />
                  <Input label="Note" placeholder="Invoice #" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
                  <div className="flex items-end">
                    <Button variant="primary" className="w-full" onClick={addPayment}>
                      Save
                    </Button>
                  </div>
                  {err && <p className="col-span-full text-[12.5px] text-danger">{err}</p>}
                </div>
              )}
              {payments.length === 0 ? (
                <p className="py-4 text-[14px] text-subtle">No invoices recorded.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {payments.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                      <span className="w-28 text-[14px] font-medium tabular">{money(p.amount, profile.currency)}</span>
                      <span className="min-w-0 flex-1 truncate text-[13px] text-muted">
                        due {fmt(p.due_date, 'd MMM yyyy')}
                        {p.paid_on && ` · paid ${fmt(p.paid_on, 'd MMM')}`}
                        {p.note && ` · ${p.note}`}
                      </span>
                      <PayBadge state={payState(p, today)} />
                      <Button size="sm" variant={p.paid_on ? 'ghost' : 'primary'} onClick={() => update('client_payments', p.id, { paid_on: p.paid_on ? null : today })}>
                        {p.paid_on ? 'Mark unpaid' : 'Mark paid'}
                      </Button>
                      <IconButton label="Delete invoice" className="size-8 hover:text-danger" onClick={() => remove('client_payments', p.id, { undo: true, label: 'Invoice' })}>
                        <Trash2 className="size-3.5" />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete client?"
        message="Their payment records will also be removed. You can undo right after."
        onConfirm={() => {
          if (client) remove('clients', client.id, { undo: true, label: 'Client' })
          onClose()
        }}
      />
    </>
  )
}
