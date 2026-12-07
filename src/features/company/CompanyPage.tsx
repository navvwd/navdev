import { useSearchParams } from 'react-router-dom'
import { m as motion } from 'framer-motion'
import { useData } from '../../hooks/useData'
import { COMPANY_CATEGORIES } from '../../lib/constants'
import { rangeDays, relativeDay } from '../../lib/date'
import { cn } from '../../lib/cn'
import { money, payState } from '../../utils/stats'
import { Card, PageHeader, Segmented, Stat } from '../../components/ui/Misc'
import { ProgressBar } from '../../components/ui/Progress'
import { Employees } from './Employees'
import { Clients } from './Clients'
import { Growth } from './Growth'
import { CompanyTasks } from './CompanyTasks'

type Tab = 'overview' | 'tasks' | 'clients' | 'team' | 'growth'

export default function CompanyPage() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'overview'
  const q = params.get('q') ?? ''

  return (
    <>
      <PageHeader
        title="Company"
        subtitle="Operations, people, clients and growth — in one calm place."
        actions={
          <Segmented<Tab>
            layoutId="company-tab"
            value={tab}
            onChange={(v) => setParams(v === 'overview' ? {} : { tab: v }, { replace: true })}
            options={[
              { value: 'overview', label: 'Overview' },
              { value: 'tasks', label: 'Tasks' },
              { value: 'clients', label: 'Clients' },
              { value: 'team', label: 'Team' },
              { value: 'growth', label: 'Growth' },
            ]}
          />
        }
      />
      {tab === 'overview' && <CompanyOverview />}
      {tab === 'tasks' && <CompanyTasks />}
      {tab === 'clients' && <Clients initialQuery={q} />}
      {tab === 'team' && <Employees initialQuery={q} />}
      {tab === 'growth' && <Growth />}
    </>
  )
}

function CompanyOverview() {
  const { db, today, profile } = useData()
  const cur = profile.currency
  const month = today.slice(0, 7)

  const active = db.clients.filter((c) => c.status === 'active')
  const mrr = active.reduce((a, c) => a + (c.mrr || 0), 0)
  const pipeline = db.clients.filter((c) => c.status === 'prospect').reduce((a, c) => a + (c.project_value || 0), 0)

  const recv = db.client_payments.filter((p) => !p.paid_on)
  const recvOverdue = recv.filter((p) => payState(p, today) === 'overdue')
  const collectedMonth = db.client_payments.filter((p) => p.paid_on?.startsWith(month)).reduce((a, p) => a + p.amount, 0)

  const payroll = db.employee_payments.filter((p) => p.period === month)
  const payrollPaid = payroll.filter((p) => p.paid_on).reduce((a, p) => a + p.amount, 0)
  const payrollTotal = payroll.reduce((a, p) => a + p.amount, 0)

  const last30 = new Set(rangeDays(today, 30))
  const bd = db.business_logs.filter((b) => last30.has(b.date))
  const sum = (k: 'leads' | 'calls' | 'qualified' | 'meetings' | 'proposals' | 'closed' | 'revenue') => bd.reduce((a, b) => a + (b[k] || 0), 0)
  const funnel = [
    { label: 'Leads', v: sum('leads') },
    { label: 'Qualified', v: sum('qualified') },
    { label: 'Meetings', v: sum('meetings') },
    { label: 'Proposals', v: sum('proposals') },
    { label: 'Closed', v: sum('closed') },
  ]
  const fMax = Math.max(1, ...funnel.map((f) => f.v))

  const tasks30 = db.tasks.filter((t) => t.pillar === 'company' && t.date && last30.has(t.date))
  const byCat = COMPANY_CATEGORIES.map((c) => {
    const ts = tasks30.filter((t) => t.category === c.id)
    return { ...c, total: ts.length, done: ts.filter((t) => t.completed).length }
  }).filter((c) => c.total > 0)

  const followUps = db.clients
    .filter((c) => c.next_follow_up && c.next_follow_up <= today && c.status !== 'completed')
    .sort((a, b) => (a.next_follow_up ?? '').localeCompare(b.next_follow_up ?? ''))

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        <Card>
          <Stat label="Recurring / month" value={money(mrr, cur)} hint={`${active.length} active clients`} />
        </Card>
        <Card>
          <Stat label="Receivables" value={money(recv.reduce((a, p) => a + p.amount, 0), cur)} hint={recvOverdue.length ? `${recvOverdue.length} overdue` : 'None overdue'} />
        </Card>
        <Card>
          <Stat label="Collected this month" value={money(collectedMonth, cur)} />
        </Card>
        <Card>
          <Stat label="Payroll this month" value={money(payrollPaid, cur)} hint={payrollTotal ? `of ${money(payrollTotal, cur)} paid` : 'Not generated yet'} />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Pipeline · last 30 days" subtitle={`${money(sum('revenue'), cur)} revenue logged · ${sum('calls')} calls · ${money(pipeline, cur)} in prospects`}>
          <div className="flex flex-col gap-2.5">
            {funnel.map((f, i) => (
              <div key={f.label} className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-[13px] text-muted">{f.label}</span>
                <div className="h-7 flex-1 overflow-hidden rounded-lg bg-fill">
                  {f.v > 0 && (
                    <motion.div
                      className="flex h-full items-center rounded-lg bg-primary px-2 text-[12px] font-medium text-primary-ink"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(8, (f.v / fMax) * 100)}%` }}
                      transition={{ duration: 0.6, delay: i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
                    >
                      {f.v}
                    </motion.div>
                  )}
                </div>
              </div>
            ))}
          </div>
          {funnel[0].v === 0 && <p className="mt-3 text-[13px] text-subtle">Log daily activity in the Growth tab to see your funnel.</p>}
        </Card>

        <Card title="Task completion by area" subtitle="Company tasks · last 30 days">
          {byCat.length === 0 ? (
            <p className="text-[14px] text-subtle">No company tasks in the last 30 days.</p>
          ) : (
            <div className="flex flex-col gap-3.5">
              {byCat.map((c) => (
                <div key={c.id}>
                  <div className="mb-1 flex justify-between text-[13px]">
                    <span className="text-muted">{c.label}</span>
                    <span className="tabular text-subtle">
                      {c.done}/{c.total}
                    </span>
                  </div>
                  <ProgressBar value={(c.done / c.total) * 100} height={5} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Follow-ups due" subtitle="Clients whose next follow-up is today or earlier">
        {followUps.length === 0 ? (
          <p className="text-[14px] text-subtle">You’re up to date.</p>
        ) : (
          <ul className="divide-y divide-line">
            {followUps.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-[14.5px]">
                <span className="min-w-0 truncate">
                  {c.name}
                  {c.company && <span className="text-muted"> · {c.company}</span>}
                </span>
                <span className={cn('shrink-0 text-[13px] whitespace-nowrap', c.next_follow_up! < today ? 'text-danger' : 'text-muted')}>
                  {relativeDay(c.next_follow_up!, today)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
