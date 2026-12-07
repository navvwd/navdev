import { useNavigate } from 'react-router-dom'
import { Bell, BookOpen, Briefcase, CalendarClock, CheckCheck, Moon, Wallet } from 'lucide-react'
import type { AppNotification, NotificationKind } from '../types'
import { useNotificationCenter } from '../hooks/useNotifications'
import { cn } from '../lib/cn'
import { formatDistanceToNowStrict } from 'date-fns'
import { Modal } from './ui/Modal'
import { Button, IconButton } from './ui/Button'
import { EmptyState } from './ui/Misc'

const ICON: Record<NotificationKind, typeof Bell> = {
  planning: CalendarClock,
  salah: Moon,
  tahajjud: Moon,
  task: CheckCheck,
  followup: Briefcase,
  payment: Wallet,
  system: Bell,
}

export function NotificationBell({ onOpen, className }: { onOpen: () => void; className?: string }) {
  const { unread } = useNotificationCenter()
  return (
    <IconButton label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onClick={onOpen} className={cn('relative', className)}>
      <Bell className="size-[18px]" />
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-danger px-1 text-[10.5px] leading-none font-bold text-white tabular">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </IconButton>
  )
}

export function NotificationCenter({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, unread, markRead, markAllRead } = useNotificationCenter()
  const nav = useNavigate()

  const openItem = (n: AppNotification) => {
    void markRead(n)
    if (n.link) {
      onClose()
      nav(n.link)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Notifications" description={unread ? `${unread} unread` : 'All caught up'} size="sm">
      {items.length === 0 ? (
        <EmptyState compact icon={<BookOpen />} title="No notifications yet" message="Reminders you’ve set up in Settings will appear here." />
      ) : (
        <>
          {unread > 0 && (
            <div className="mb-2 flex justify-end">
              <Button size="sm" variant="ghost" icon={<CheckCheck className="size-4" />} onClick={markAllRead}>
                Mark all read
              </Button>
            </div>
          )}
          <ul className="-mx-2 flex flex-col">
            {items.map((n) => {
              const Icon = ICON[n.kind] ?? Bell
              return (
                <li key={n.id}>
                  <button onClick={() => openItem(n)} className="flex w-full items-start gap-3 rounded-2xl px-2 py-3 text-left hover:bg-fill active:bg-fill">
                    <span className={cn('mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full', n.read_at ? 'bg-fill-strong text-muted' : 'bg-accent-soft text-accent')}>
                      <Icon className="size-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className={cn('min-w-0 flex-1 truncate text-[15px]', n.read_at ? 'font-medium text-muted' : 'font-semibold')}>{n.title}</span>
                        <span className="shrink-0 text-[12px] text-subtle">{ago(n.created_at)}</span>
                      </span>
                      {n.body && <span className="mt-0.5 line-clamp-2 block text-[13.5px] text-muted">{n.body}</span>}
                    </span>
                    {!n.read_at && <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Modal>
  )
}

function ago(iso: string) {
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: true })
  } catch {
    return ''
  }
}
