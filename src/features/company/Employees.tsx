import { useEffect, useMemo, useState } from 'react'
import { format, parseISO, lastDayOfMonth } from 'date-fns'
import { Mail, Phone, Plus, Trash2, Users, Wallet } from 'lucide-react'
import type { Employee, EmployeePayment, NewRow } from '../../types'
import { useData } from '../../hooks/useData'
import { useToast } from '../../hooks/useToast'
import { fmt } from '../../lib/date'
import { money, payState } from '../../utils/stats'
import { Badge, Card, EmptyState, Toggle } from '../../components/ui/Misc'
import { Button, IconButton } from '../../components/ui/Button'
import { Input, TextArea } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { SearchInput } from '../../components/ui/SearchInput'
import { PayBadge } from './PayBadge'

const blank: NewRow<'employees'> = { name: '', role: '', email: '', phone: '', salary: 0, pay_day: 1, active: true, notes: '' }

function dueDateFor(period: string, payDay: number) {
  const last = Number(format(lastDayOfMonth(parseISO(period + '-01')), 'd'))
  return `${period}-${String(Math.min(payDay, last)).padStart(2, '0')}`
}

export function Employees({ initialQuery = '' }: { initialQuery?: string }) {
  const { db, today, profile, insert } = useData()
  const { toast } = useToast()
  const [q, setQ] = useState(initialQuery)
  const [form, setForm] = useState<{ open: boolean; emp: Employee | null }>({ open: false, emp: null })
  const [detail, setDetail] = useState<string | null>(null)
  const month = today.slice(0, 7)

  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return db.employees
      .filter((e) => !t || [e.name, e.role, e.email, e.phone].some((x) => x.toLowerCase().includes(t)))
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name))
  }, [db.employees, q])

  const missing = db.employees.filter((e) => e.active && !db.employee_payments.some((p) => p.employee_id === e.id && p.period === month))

  async function generatePayroll() {
    let n = 0
    for (const e of missing) {
      const ok = await insert('employee_payments', {
        employee_id: e.id,
        period: month,
        amount: e.salary,
        due_date: dueDateFor(month, e.pay_day),
        paid_on: null,
        note: '',
      })
      if (ok) n++
    }
    toast(`${n} salary record${n === 1 ? '' : 's'} created for ${fmt(month + '-01', 'MMMM')}`)
  }

  const statusFor = (e: Employee) => {
    const p = db.employee_payments.find((x) => x.employee_id === e.id && x.period === month)
    return p ? payState(p, today) : null
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={q} onChange={setQ} placeholder="Search team" className="flex-1" />
        <div className="flex gap-2">
          {missing.length > 0 && (
            <Button icon={<Wallet className="size-4" />} onClick={generatePayroll}>
              Create {fmt(month + '-01', 'MMM')} payroll ({missing.length})
            </Button>
          )}
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ open: true, emp: null })}>
            Add employee
          </Button>
        </div>
      </div>

      <Card className="p-2 sm:p-2">
        {list.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={q ? 'No matches' : 'No team members yet'}
            message={q ? undefined : 'Add employees to track salaries and payment history.'}
          />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((e) => {
              const st = statusFor(e)
              return (
                <li key={e.id}>
                  <button onClick={() => setDetail(e.id)} className="flex w-full items-center gap-4 rounded-xl px-3 py-3 text-left hover:bg-fill sm:px-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-fill-strong text-[14px] font-semibold text-muted">
                      {e.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">
                        {e.name} {!e.active && <Badge className="ml-1">Inactive</Badge>}
                      </span>
                      <span className="block truncate text-[13px] text-muted">{e.role || '—'}</span>
                    </span>
                    <span className="hidden text-right sm:block">
                      <span className="block text-[14px] tabular">{money(e.salary, profile.currency)}</span>
                      <span className="block text-[12px] text-subtle">Due day {e.pay_day}</span>
                    </span>
                    {st ? <PayBadge state={st} /> : e.active && <Badge>Not generated</Badge>}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <EmployeeForm open={form.open} emp={form.emp} onClose={() => setForm({ open: false, emp: null })} />
      <EmployeeDetail
        id={detail}
        onClose={() => setDetail(null)}
        onEdit={(emp) => {
          setDetail(null)
          setForm({ open: true, emp })
        }}
      />
    </div>
  )
}

function EmployeeForm({ open, emp, onClose }: { open: boolean; emp: Employee | null; onClose: () => void }) {
  const { insert, update } = useData()
  const { toast } = useToast()
  const [f, setF] = useState(blank)
  const [salary, setSalary] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (emp) {
      const { id: _a, created_at: _b, updated_at: _c, user_id: _d, ...rest } = emp
      setF(rest)
      setSalary(String(emp.salary))
    } else {
      setF(blank)
      setSalary('')
    }
  }, [open, emp])

  async function save() {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Name is required.'
    const s = Number(salary)
    if (salary === '' || !Number.isFinite(s) || s < 0) e.salary = 'Enter a valid salary.'
    if (f.pay_day < 1 || f.pay_day > 31) e.pay_day = 'Day must be 1–31.'
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Email looks invalid.'
    setErrors(e)
    if (Object.keys(e).length) return
    const row = { ...f, name: f.name.trim(), role: f.role.trim(), salary: s }
    const ok = emp ? await update('employees', emp.id, row) : await insert('employees', row)
    if (ok) {
      toast(emp ? 'Employee updated' : 'Employee added')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={emp ? 'Edit employee' : 'Add employee'}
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
        <Input label="Name" value={f.name} error={errors.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input label="Role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
        <Input label="Email" type="email" value={f.email} error={errors.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Input label="Phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <Input label="Monthly salary" type="number" min={0} inputMode="decimal" value={salary} error={errors.salary} onChange={(e) => setSalary(e.target.value)} />
        <Input
          label="Payment due day"
          type="number"
          min={1}
          max={31}
          value={f.pay_day}
          error={errors.pay_day}
          onChange={(e) => setF({ ...f, pay_day: Number(e.target.value) })}
          hint="Day of each month"
        />
        <TextArea wrapClass="col-span-2" label="Notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        <div className="col-span-2 flex items-center justify-between rounded-xl bg-fill px-4 py-3">
          <span className="text-[14.5px]">Active employee</span>
          <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active employee" />
        </div>
      </div>
    </Modal>
  )
}

function EmployeeDetail({ id, onClose, onEdit }: { id: string | null; onClose: () => void; onEdit: (e: Employee) => void }) {
  const { db, today, profile, insert, update, remove } = useData()
  const [confirm, setConfirm] = useState(false)
  const [adding, setAdding] = useState(false)
  const [pay, setPay] = useState({ period: today.slice(0, 7), amount: '', due: '' })
  const [err, setErr] = useState<string | null>(null)
  const emp = db.employees.find((e) => e.id === id) ?? null
  const payments = db.employee_payments.filter((p) => p.employee_id === id).sort((a, b) => b.period.localeCompare(a.period))

  useEffect(() => {
    if (emp) setPay({ period: today.slice(0, 7), amount: String(emp.salary), due: dueDateFor(today.slice(0, 7), emp.pay_day) })
    setAdding(false)
    setErr(null)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function addPayment() {
    const a = Number(pay.amount)
    if (!pay.period || !pay.due) return setErr('Period and due date are required.')
    if (!(a > 0)) return setErr('Amount must be greater than zero.')
    if (!emp) return
    if (await insert('employee_payments', { employee_id: emp.id, period: pay.period, amount: a, due_date: pay.due, paid_on: null, note: '' })) {
      setAdding(false)
      setErr(null)
    }
  }

  const togglePaid = (p: EmployeePayment) => update('employee_payments', p.id, { paid_on: p.paid_on ? null : today })

  return (
    <>
      <Modal
        open={!!emp}
        onClose={onClose}
        title={emp?.name ?? ''}
        description={emp?.role}
        size="lg"
        footer={
          emp && (
            <>
              <Button variant="ghost" className="mr-auto text-danger" icon={<Trash2 className="size-4" />} onClick={() => setConfirm(true)}>
                Delete
              </Button>
              <Button onClick={() => onEdit(emp)}>Edit details</Button>
            </>
          )
        }
      >
        {emp && (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-4 rounded-2xl bg-fill p-4 sm:grid-cols-4">
              <div>
                <p className="text-[12px] text-muted">Salary</p>
                <p className="text-[15px] font-medium">{money(emp.salary, profile.currency)}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted">Due day</p>
                <p className="text-[15px] font-medium">{emp.pay_day}</p>
              </div>
              <div className="col-span-2 min-w-0">
                {emp.email && (
                  <a href={`mailto:${emp.email}`} className="flex items-center gap-2 truncate text-[13.5px] text-accent hover:underline">
                    <Mail className="size-3.5 shrink-0" /> {emp.email}
                  </a>
                )}
                {emp.phone && (
                  <a href={`tel:${emp.phone}`} className="mt-1 flex items-center gap-2 text-[13.5px] text-accent hover:underline">
                    <Phone className="size-3.5 shrink-0" /> {emp.phone}
                  </a>
                )}
                {!emp.email && !emp.phone && <p className="text-[13px] text-subtle">No contact details</p>}
              </div>
            </div>
            {emp.notes && <p className="text-[14px] whitespace-pre-line text-muted">{emp.notes}</p>}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">Payment history</h3>
                <Button size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setAdding((a) => !a)}>
                  Add payment
                </Button>
              </div>
              {adding && (
                <div className="mb-3 grid grid-cols-2 gap-3 rounded-2xl bg-fill p-3 sm:grid-cols-4">
                  <Input label="Period" type="month" value={pay.period} onChange={(e) => setPay({ ...pay, period: e.target.value })} />
                  <Input label="Amount" type="number" min={0} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
                  <Input label="Due date" type="date" value={pay.due} onChange={(e) => setPay({ ...pay, due: e.target.value })} />
                  <div className="flex items-end">
                    <Button variant="primary" className="w-full" onClick={addPayment}>
                      Save
                    </Button>
                  </div>
                  {err && <p className="col-span-full text-[12.5px] text-danger">{err}</p>}
                </div>
              )}
              {payments.length === 0 ? (
                <p className="py-4 text-[14px] text-subtle">No payment records yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {payments.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                      <span className="w-24 text-[14px] font-medium">{fmt(p.period + '-01', 'MMM yyyy')}</span>
                      <span className="flex-1 text-[13px] text-muted">
                        {money(p.amount, profile.currency)} · due {fmt(p.due_date, 'd MMM')}
                        {p.paid_on && ` · paid ${fmt(p.paid_on, 'd MMM')}`}
                      </span>
                      <PayBadge state={payState(p, today)} />
                      <Button size="sm" variant={p.paid_on ? 'ghost' : 'primary'} onClick={() => togglePaid(p)}>
                        {p.paid_on ? 'Mark unpaid' : 'Mark paid'}
                      </Button>
                      <IconButton label="Delete payment" className="size-8 hover:text-danger" onClick={() => remove('employee_payments', p.id, { undo: true, label: 'Payment' })}>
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
        title="Delete employee?"
        message="Their payment history will also be removed. You can undo right after."
        onConfirm={() => {
          if (emp) remove('employees', emp.id, { undo: true, label: 'Employee' })
          onClose()
        }}
      />
    </>
  )
}
