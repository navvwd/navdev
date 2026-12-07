import { useMemo, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { CheckSquare, Plus } from 'lucide-react'
import type { CompanyCategory, Priority } from '../../types'
import { useData } from '../../hooks/useData'
import { useUI } from '../../hooks/useUI'
import { COMPANY_CATEGORIES, PRIORITY_ORDER } from '../../lib/constants'
import { Card, EmptyState, Segmented } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { SearchInput } from '../../components/ui/SearchInput'
import { TaskItem } from '../../components/TaskItem'

export function CompanyTasks() {
  const { db, today } = useData()
  const { openTask } = useUI()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<CompanyCategory | 'all'>('all')
  const [status, setStatus] = useState<'open' | 'done' | 'all'>('open')
  const [prio, setPrio] = useState<Priority | 'all'>('all')
  const [sort, setSort] = useState<'deadline' | 'priority' | 'recent'>('deadline')

  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    const xs = db.tasks.filter(
      (x) =>
        x.pillar === 'company' &&
        (cat === 'all' || x.category === cat) &&
        (prio === 'all' || x.priority === prio) &&
        (status === 'all' || (status === 'open' ? !x.completed : x.completed)) &&
        (!t || x.title.toLowerCase().includes(t) || x.notes.toLowerCase().includes(t)),
    )
    return xs.sort((a, b) => {
      if (sort === 'priority') return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
      if (sort === 'recent') return b.created_at.localeCompare(a.created_at)
      return (a.date ?? '9999').localeCompare(b.date ?? '9999') || (a.due_time ?? '99').localeCompare(b.due_time ?? '99')
    })
  }, [db.tasks, q, cat, prio, status, sort])

  const overdue = list.filter((t) => !t.completed && t.date && t.date < today).length

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput value={q} onChange={setQ} placeholder="Search company tasks" className="flex-1" />
        <div className="flex flex-wrap gap-2">
          <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value as CompanyCategory | 'all')} className="h-10 cursor-pointer rounded-full bg-fill-strong px-4 text-[14px] font-medium outline-none">
            <option value="all">All categories</option>
            {COMPANY_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select aria-label="Priority" value={prio} onChange={(e) => setPrio(e.target.value as Priority | 'all')} className="h-10 cursor-pointer rounded-full bg-fill-strong px-4 text-[14px] font-medium outline-none">
            <option value="all">Any priority</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-10 cursor-pointer rounded-full bg-fill-strong px-4 text-[14px] font-medium outline-none">
            <option value="deadline">By deadline</option>
            <option value="priority">By priority</option>
            <option value="recent">Recently added</option>
          </select>
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => openTask(null, { pillar: 'company', category: cat === 'all' ? 'client' : cat, date: today })}>
            Add task
          </Button>
        </div>
      </div>

      <Card
        title={`${list.length} task${list.length === 1 ? '' : 's'}`}
        subtitle={overdue ? `${overdue} past deadline` : undefined}
        action={
          <Segmented<typeof status>
            layoutId="ct-status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'done', label: 'Done' },
              { value: 'all', label: 'All' },
            ]}
          />
        }
      >
        {list.length === 0 ? (
          <EmptyState icon={<CheckSquare />} title="No tasks here" message="Adjust filters or add a company task." />
        ) : (
          <ul className="-mx-2 flex flex-col">
            <AnimatePresence initial={false}>
              {list.map((t) => (
                <TaskItem key={t.id} task={t} showDate showPillar={false} />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Card>
    </div>
  )
}
