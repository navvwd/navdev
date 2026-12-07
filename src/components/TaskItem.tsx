import { useState } from 'react'
import { m as motion, useMotionValue, useTransform, animate, type PanInfo } from 'framer-motion'
import { Check, Clock, Trash2 } from 'lucide-react'
import type { Task } from '../types'
import { COMPANY_CATEGORY_LABEL, PILLAR_LABEL } from '../lib/constants'
import { cn } from '../lib/cn'
import { formatTime, relativeDay } from '../lib/date'
import { useTaskActions } from '../hooks/useDomain'
import { useUI } from '../hooks/useUI'
import { useData } from '../hooks/useData'
import { CheckCircle } from './ui/Misc'

const dot: Record<Task['priority'], string> = {
  high: 'bg-danger',
  medium: 'bg-warn',
  low: 'bg-subtle',
}

const SWIPE = 88
const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const tick = () => {
  try {
    navigator.vibrate?.(8)
  } catch {
    /* haptics unavailable */
  }
}

export function TaskItem({
  task,
  showDate,
  showPillar = true,
  compact,
}: {
  task: Task
  showDate?: boolean
  showPillar?: boolean
  compact?: boolean
}) {
  const { toggle } = useTaskActions()
  const { openTask } = useUI()
  const { today, remove } = useData()
  const [touch] = useState(isTouch)
  const overdue = !task.completed && task.date != null && task.date < today

  // iOS-style swipe actions (touch devices only)
  const x = useMotionValue(0)
  const doneOpacity = useTransform(x, [8, SWIPE], [0, 1])
  const deleteOpacity = useTransform(x, [-SWIPE, -8], [1, 0])
  const rowBg = useTransform(x, (v) => (Math.abs(v) > 1 ? 'var(--surface)' : 'rgba(0,0,0,0)'))

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const dx = info.offset.x
    if (dx > SWIPE) {
      tick()
      toggle(task)
    } else if (dx < -SWIPE) {
      tick()
      remove('tasks', task.id, { undo: true, label: 'Task' })
      return
    }
    animate(x, 0, { type: 'spring', stiffness: 600, damping: 40 })
  }

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="relative overflow-hidden rounded-[14px]"
    >
      {touch && (
        <>
          <motion.div style={{ opacity: doneOpacity }} className="absolute inset-0 flex items-center rounded-[14px] bg-success pl-5 text-white" aria-hidden>
            <Check className="size-5" strokeWidth={2.6} />
            <span className="ml-2 text-[15px] font-semibold">{task.completed ? 'Undo' : 'Done'}</span>
          </motion.div>
          <motion.div style={{ opacity: deleteOpacity }} className="absolute inset-0 flex items-center justify-end rounded-[14px] bg-danger pr-5 text-white" aria-hidden>
            <span className="mr-2 text-[15px] font-semibold">Delete</span>
            <Trash2 className="size-5" />
          </motion.div>
        </>
      )}
      <motion.div
        drag={touch ? 'x' : false}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.7}
        dragMomentum={false}
        onDragEnd={onDragEnd}
        style={{ x, background: rowBg }}
        className={cn(
          'group relative flex items-start gap-3 rounded-[14px] px-2 transition-colors hover:bg-fill',
          compact ? 'py-2' : 'py-2.5',
        )}
      >
        <CheckCircle
          checked={task.completed}
          onChange={() => {
            tick()
            toggle(task)
          }}
          label={task.completed ? `Mark “${task.title}” as not done` : `Complete “${task.title}”`}
          className="mt-[1px]"
        />
        <button onClick={() => openTask(task)} className="min-w-0 flex-1 text-left" aria-label={`Edit ${task.title}`}>
          <p
            className={cn(
              'text-[17px] leading-[22px] tracking-[-0.024em] transition-colors sm:text-[15px] sm:leading-snug sm:tracking-[-0.016em]',
              task.completed && 'text-subtle line-through decoration-subtle/60',
            )}
          >
            {task.top_rank != null && (
              <span className="mr-1.5 inline-flex size-[18px] -translate-y-px items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-ink">
                {task.top_rank}
              </span>
            )}
            {task.title}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-muted sm:text-[12.5px]">
            <span className="inline-flex items-center gap-1.5">
              <span className={cn('size-1.5 rounded-full', dot[task.priority])} />
              <span className="capitalize">{task.priority}</span>
            </span>
            {task.due_time && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {formatTime(task.due_time)}
              </span>
            )}
            {showDate && task.date && <span className={cn(overdue && 'text-danger')}>{relativeDay(task.date, today)}</span>}
            {showDate && !task.date && <span>Inbox</span>}
            {showPillar && <span>{PILLAR_LABEL[task.pillar]}</span>}
            {task.category && <span>{COMPANY_CATEGORY_LABEL[task.category]}</span>}
          </div>
        </button>
      </motion.div>
    </motion.li>
  )
}
