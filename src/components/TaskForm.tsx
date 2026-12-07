import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { NewRow, Task } from '../types'
import { COMPANY_CATEGORIES, PILLARS, PRIORITIES } from '../lib/constants'
import { useData } from '../hooks/useData'
import { newTask, useTaskActions } from '../hooks/useDomain'
import { useToast } from '../hooks/useToast'
import { Button } from './ui/Button'
import { Input, Select, TextArea } from './ui/Field'
import { Modal } from './ui/Modal'

export interface TaskFormProps {
  open: boolean
  onClose: () => void
  task?: Task | null
  defaults?: Partial<NewRow<'tasks'>>
}

export function TaskForm({ open, onClose, task, defaults }: TaskFormProps) {
  const { insert, update, remove, today } = useData()
  const { setRank } = useTaskActions()
  const { toast } = useToast()
  const [form, setForm] = useState<NewRow<'tasks'>>(() => newTask({ title: '' }))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (task) {
      const { id: _i, created_at: _c, updated_at: _u, user_id: _uid, ...rest } = task
      setForm(rest)
    } else setForm(newTask({ title: '', date: today, ...defaults }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task])

  const set = <K extends keyof NewRow<'tasks'>>(k: K, v: NewRow<'tasks'>[K]) => setForm((f) => ({ ...f, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const title = form.title.trim()
    if (!title) return setError('Give the task a short title.')
    if (title.length > 200) return setError('Keep the title under 200 characters.')
    if (form.top_rank != null && !form.date) return setError('A top priority needs a date.')
    setSaving(true)
    const payload = {
      ...form,
      title,
      category: form.pillar === 'company' ? (form.category ?? 'client') : null,
      top_rank: null as number | null,
    }
    let saved: Task | null = null
    if (task) {
      if (await update('tasks', task.id, payload)) saved = { ...task, ...payload }
    } else saved = await insert('tasks', payload)
    if (saved && form.top_rank != null) await setRank(saved, form.top_rank, form.date ?? undefined)
    setSaving(false)
    if (saved) {
      toast(task ? 'Task updated' : 'Task added')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      footer={
        <>
          {task && (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              icon={<Trash2 className="size-4" />}
              onClick={() => {
                remove('tasks', task.id, { undo: true, label: 'Task' })
                onClose()
              }}
            >
              Delete
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="task-form" loading={saving}>
            {task ? 'Save' : 'Add task'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} className="grid grid-cols-2 gap-4" noValidate>
        <Input
          wrapClass="col-span-2"
          label="Title"
          placeholder="What needs to be done?"
          value={form.title}
          error={error}
          maxLength={200}
          onChange={(e) => {
            set('title', e.target.value)
            setError(null)
          }}
        />
        <Select
          label="Pillar"
          value={form.pillar}
          onChange={(e) => set('pillar', e.target.value as Task['pillar'])}
          options={PILLARS.map((p) => ({ value: p.id, label: p.label }))}
        />
        <Select
          label="Priority"
          value={form.priority}
          onChange={(e) => set('priority', e.target.value as Task['priority'])}
          options={PRIORITIES.map((p) => ({ value: p.id, label: p.label }))}
        />
        {form.pillar === 'company' && (
          <Select
            wrapClass="col-span-2"
            label="Company category"
            value={form.category ?? 'client'}
            onChange={(e) => set('category', e.target.value as Task['category'])}
            options={COMPANY_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
          />
        )}
        <Input
          label="Date"
          type="date"
          value={form.date ?? ''}
          onChange={(e) => set('date', e.target.value || null)}
          hint={form.date ? undefined : 'No date — stays in your inbox'}
        />
        <Input
          label="Due time"
          type="time"
          value={form.due_time ?? ''}
          onChange={(e) => set('due_time', e.target.value || null)}
        />
        <Select
          wrapClass="col-span-2"
          label="Top priority for that day"
          value={form.top_rank == null ? '' : String(form.top_rank)}
          onChange={(e) => set('top_rank', e.target.value ? Number(e.target.value) : null)}
          options={[
            { value: '', label: 'Not a top priority' },
            { value: '1', label: 'Priority #1' },
            { value: '2', label: 'Priority #2' },
            { value: '3', label: 'Priority #3' },
          ]}
          hint="Each day has three top-priority slots. Choosing a taken slot replaces it."
        />
        <TextArea
          wrapClass="col-span-2"
          label="Notes"
          rows={2}
          value={form.notes}
          onChange={(e) => set('notes', e.target.value)}
        />
      </form>
    </Modal>
  )
}
