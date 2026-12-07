import { useEffect, useRef, useState } from 'react'
import { Bell, Cloud, Download, HardDrive, Keyboard, LogOut, Upload } from 'lucide-react'
import type { DB, NotifyPrefs, Profile, ThemePref } from '../types'
import { TABLES } from '../types'
import { useData } from '../hooks/useData'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { useUI } from '../hooks/useUI'
import { useNotifySettings, usePermission } from '../hooks/useNotifications'
import { isIOS, isStandalone, showSystemNotification } from '../lib/notify'
import { PRAYERS } from '../lib/constants'
import { clearLocalDB, hasLocalData, readLocalDB } from '../services/localAdapter'
import { TIMEZONES } from '../lib/date'
import { Badge, Card, PageHeader, Segmented, Toggle } from '../components/ui/Misc'
import { Button } from '../components/ui/Button'
import { Input, Select } from '../components/ui/Field'
import { ConfirmDialog } from '../components/ui/Modal'

const CURRENCIES = ['INR', 'USD', 'AED', 'SAR', 'GBP', 'EUR', 'PKR', 'BDT', 'MYR', 'SGD']

export default function SettingsPage() {
  const { profile, update } = useData()
  const { setShortcutsOpen } = useUI()
  const patch = (p: Partial<Profile>) => update('profiles', profile.id, p)

  return (
    <>
      <PageHeader title="Settings" />
      <div className="flex max-w-3xl flex-col gap-4 sm:gap-5">
        <ProfileCard />

        <Card title="Appearance & region">
          <div className="flex flex-col gap-5">
            <Row label="Theme">
              <Segmented<ThemePref>
                layoutId="theme"
                value={profile.theme}
                onChange={(v) => patch({ theme: v })}
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                  { value: 'system', label: 'System' },
                ]}
              />
            </Row>
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Time zone"
                value={profile.timezone}
                onChange={(e) => patch({ timezone: e.target.value })}
                options={Array.from(new Set([profile.timezone, ...TIMEZONES])).map((t) => ({ value: t, label: t.replace('_', ' ') }))}
                hint="Used for “today”, reminders and prayer times."
              />
              <Select label="Currency" value={profile.currency} onChange={(e) => patch({ currency: e.target.value })} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
            </div>
          </div>
        </Card>

        <NotificationsCard />
        <DataCard />

        <Card title="Keyboard shortcuts">
          <Button icon={<Keyboard className="size-4" />} onClick={() => setShortcutsOpen(true)}>
            View shortcuts
          </Button>
        </Card>
      </div>
    </>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-[140px]">
        <p className="text-[14.5px]">{label}</p>
        {hint && <p className="text-[12.5px] text-muted">{hint}</p>}
      </div>
      <div className="ml-auto flex shrink-0 items-center">{children}</div>
    </div>
  )
}

function ProfileCard() {
  const { profile, update } = useData()
  const { toast } = useToast()
  const [name, setName] = useState(profile.display_name)
  const [focus, setFocus] = useState(profile.focus_statement)
  useEffect(() => {
    setName(profile.display_name)
    setFocus(profile.focus_statement)
  }, [profile.display_name, profile.focus_statement])
  const dirty = name !== profile.display_name || focus !== profile.focus_statement
  return (
    <Card title="Profile">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Your name" placeholder="Used in greetings" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <Input label="Default focus statement" value={focus} maxLength={160} onChange={(e) => setFocus(e.target.value)} hint="Shown on Overview when no daily focus is set." />
      </div>
      <div className="mt-4 flex justify-end">
        <Button
          variant="primary"
          disabled={!dirty}
          onClick={async () => {
            if (await update('profiles', profile.id, { display_name: name.trim(), focus_statement: focus.trim() })) toast('Profile saved')
          }}
        >
          Save profile
        </Button>
      </div>
    </Card>
  )
}

const LEADS = [10, 15, 30, 60]

function NotificationsCard() {
  const { profile, update, insert, missing } = useData()
  const { perm, request } = usePermission()
  const { enabled, prefs, save, available } = useNotifySettings()
  const { toast } = useToast()
  const patchProfile = (p: Partial<Profile>) => update('profiles', profile.id, p)
  const setPrefs = (p: Partial<NotifyPrefs>) => save({ prefs: p })
  const iosNeedsInstall = isIOS() && !isStandalone()

  async function test() {
    const key = `test:${Date.now()}`
    if (!missing.includes('notifications'))
      await insert('notifications', { dedupe_key: key, kind: 'system', title: 'Test notification', body: 'NAVDEV notifications are working.', link: '/settings', read_at: null }, { silent: true })
    const shown = await showSystemNotification('Test notification', 'NAVDEV notifications are working.', { tag: key, url: '/settings' })
    toast(shown ? 'Test notification sent' : 'Added to your in-app notifications. Allow browser notifications to also get system alerts.', shown ? 'success' : 'info')
  }

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Bell className="size-4 text-muted" /> Notifications
        </span>
      }
      action={
        perm === 'granted' ? (
          <Badge tone="success">Allowed</Badge>
        ) : perm === 'denied' ? (
          <Badge tone="danger">Blocked</Badge>
        ) : perm === 'unsupported' ? (
          <Badge>Not supported</Badge>
        ) : (
          <Badge tone="warn">Not allowed yet</Badge>
        )
      }
    >
      <div className="flex flex-col gap-5">
        {!available && (
          <p className="rounded-xl bg-warn-soft p-3.5 text-[13.5px] text-warn">Notification preferences need a one-time database update. Planning reminders below still work.</p>
        )}
        <Row label="Enable notifications" hint="Master switch for every reminder below">
          <Toggle checked={enabled} onChange={(v) => save({ enabled: v })} label="Enable notifications" />
        </Row>

        {perm === 'default' && (
          <div className="flex flex-col gap-3 rounded-2xl bg-fill p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13.5px] text-muted">Allow system notifications so reminders reach you outside the app. In-app notifications work either way.</p>
            <Button
              size="sm"
              variant="primary"
              className="shrink-0"
              onClick={async () => {
                const p = await request()
                toast(p === 'granted' ? 'Notifications allowed' : 'Notifications were not allowed — in-app notifications still work', p === 'granted' ? 'success' : 'info')
              }}
            >
              Allow notifications
            </Button>
          </div>
        )}
        {perm === 'denied' && (
          <p className="rounded-xl bg-danger-soft p-3.5 text-[13.5px] text-danger">
            System notifications are blocked for this site. Reminders will still appear in the in-app notification center. To get alerts, allow notifications in your browser’s site settings, then come back.
          </p>
        )}
        {perm === 'unsupported' && (
          <p className="rounded-xl bg-fill p-3.5 text-[13.5px] text-muted">
            {iosNeedsInstall
              ? 'On iPhone, notifications work once NAVDEV is on your Home Screen: tap Share → Add to Home Screen, open it from there, then allow notifications here.'
              : 'This browser doesn’t support system notifications. Reminders will appear in the in-app notification center.'}
          </p>
        )}

        <Group title="Daily planning">
          <ReminderRow label="Night planning" hint="Review today, plan tomorrow" time={profile.night_time} on={profile.notify_night} onTime={(t) => patchProfile({ night_time: t })} onToggle={(v) => patchProfile({ notify_night: v })} />
          <ReminderRow label="Morning briefing" hint="Start the day with your plan" time={profile.morning_time} on={profile.notify_morning} onTime={(t) => patchProfile({ morning_time: t })} onToggle={(v) => patchProfile({ notify_morning: v })} />
        </Group>

        <Group title="Salah" hint="Fixed daily times — adjust them as prayer times shift through the year. Skipped if you’ve already marked the prayer.">
          {PRAYERS.map((p) => (
            <ReminderRow
              key={p.id}
              label={p.label}
              time={prefs.salah[p.id].time}
              on={prefs.salah[p.id].on}
              disabled={!available}
              onTime={(t) => setPrefs({ salah: { ...prefs.salah, [p.id]: { ...prefs.salah[p.id], time: t } } })}
              onToggle={(v) => setPrefs({ salah: { ...prefs.salah, [p.id]: { ...prefs.salah[p.id], on: v } } })}
            />
          ))}
          <ReminderRow
            label="Tahajjud"
            hint="Optional · voluntary"
            time={prefs.tahajjud.time}
            on={prefs.tahajjud.on}
            disabled={!available}
            onTime={(t) => setPrefs({ tahajjud: { ...prefs.tahajjud, time: t } })}
            onToggle={(v) => setPrefs({ tahajjud: { ...prefs.tahajjud, on: v } })}
          />
        </Group>

        <Group title="Tasks & company">
          <Row label="Upcoming deadlines" hint="Tasks with a due time today">
            <div className="flex items-center gap-3">
              <select
                aria-label="Remind before deadline"
                value={prefs.deadline_lead}
                disabled={!available}
                onChange={(e) => setPrefs({ deadline_lead: Number(e.target.value) })}
                className="h-9 rounded-lg bg-fill-strong px-2 text-[13.5px] outline-none"
              >
                {LEADS.map((m) => (
                  <option key={m} value={m}>
                    {m} min before
                  </option>
                ))}
              </select>
              <Toggle checked={prefs.deadlines} onChange={(v) => available && setPrefs({ deadlines: v })} label="Upcoming deadline reminders" />
            </div>
          </Row>
          <Row label="Overdue tasks">
            <Toggle checked={prefs.overdue} onChange={(v) => available && setPrefs({ overdue: v })} label="Overdue task reminders" />
          </Row>
          <Row label="Client follow-ups" hint="Active clients and prospects due for follow-up">
            <Toggle checked={prefs.followups} onChange={(v) => available && setPrefs({ followups: v })} label="Client follow-up reminders" />
          </Row>
          <Row label="Pending payments" hint="Client payments due and salaries due within 2 days">
            <Toggle checked={prefs.payments} onChange={(v) => available && setPrefs({ payments: v })} label="Pending payment reminders" />
          </Row>
          <Row label="Daily summary time" hint="When overdue, follow-up and payment reminders are sent">
            <TimeInput label="Daily summary time" value={prefs.digest_time} disabled={!available} onChange={(t) => setPrefs({ digest_time: t })} />
          </Row>
        </Group>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button size="sm" icon={<Bell className="size-4" />} onClick={test}>
            Send test notification
          </Button>
          <span className="text-[12.5px] text-muted">Time zone: {profile.timezone}</span>
        </div>
        <p className="text-[12.5px] leading-relaxed text-subtle">
          Reminders are checked while NAVDEV is open — in a browser tab (even in the background) or as a Home Screen app. Each one is delivered once and also saved to the in-app notification center. There is no push server yet, so nothing is delivered while NAVDEV is fully closed.
        </p>
      </div>
    </Card>
  )
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <p className="text-[13px] font-semibold tracking-wide text-muted uppercase">{title}</p>
        {hint && <p className="mt-0.5 text-[12.5px] text-subtle">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

function TimeInput({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <input
      type="time"
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      className="h-9 w-[136px] rounded-lg border border-transparent bg-fill-strong px-2.5 text-[13.5px] tabular outline-none focus:border-accent disabled:opacity-50 sm:w-[124px]"
    />
  )
}

function ReminderRow({
  label,
  hint,
  time,
  on,
  onTime,
  onToggle,
  disabled,
}: {
  label: string
  hint?: string
  time: string
  on: boolean
  onTime: (t: string) => void
  onToggle: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <Row label={label} hint={hint}>
      <div className="flex items-center gap-3">
        <TimeInput label={`${label} time`} value={time} disabled={disabled} onChange={onTime} />
        <Toggle checked={on} onChange={(v) => !disabled && onToggle(v)} label={`${label} reminder`} />
      </div>
    </Row>
  )
}

function DataCard() {
  const { db, mode, importDB, profile } = useData()
  const { mode: authMode, email, signOut } = useAuth()
  const { toast } = useToast()
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [localLeft, setLocalLeft] = useState(() => mode === 'cloud' && hasLocalData())

  function exportJSON() {
    const data = { app: 'navdev', version: 1, exported_at: new Date().toISOString(), timezone: profile.timezone, data: db }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `navdev-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    toast('Export downloaded')
  }

  function exportTasksCSV() {
    const cols = ['title', 'pillar', 'priority', 'category', 'date', 'due_time', 'completed', 'notes'] as const
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [cols.join(','), ...db.tasks.map((t) => cols.map((c) => esc(t[c])).join(','))]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }))
    a.download = `navdev-tasks-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    toast('Tasks CSV downloaded')
  }

  async function importFile(f: File) {
    setBusy(true)
    try {
      const json = JSON.parse(await f.text())
      const data = (json?.data ?? json) as Partial<DB>
      if (typeof data !== 'object' || !TABLES.some((t) => Array.isArray((data as Record<string, unknown>)[t]))) throw new Error('This file is not a NAVDEV export.')
      const n = await importDB(data)
      toast(`Imported ${n} records`)
    } catch (e) {
      toast(`Import failed: ${(e as Error).message}`, 'error')
    } finally {
      setBusy(false)
      if (file.current) file.current.value = ''
    }
  }

  async function migrateLocal() {
    setBusy(true)
    try {
      const n = await importDB(readLocalDB())
      clearLocalDB()
      setLocalLeft(false)
      toast(`Moved ${n} records from this browser to your account`)
    } catch (e) {
      toast(`Migration failed: ${(e as Error).message}. Local data was kept.`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const count = TABLES.filter((t) => t !== 'profiles').reduce((a, t) => a + db[t].length, 0)

  return (
    <Card title="Data & account" className="scroll-mt-8">
      <div id="data" className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-xl bg-fill p-4">
          {mode === 'local' ? <HardDrive className="mt-0.5 size-5 shrink-0 text-muted" /> : <Cloud className="mt-0.5 size-5 shrink-0 text-muted" />}
          <div className="text-[13.5px] leading-relaxed">
            {mode === 'local' ? (
              <>
                <p className="font-medium">Local mode — not synced</p>
                <p className="text-muted">
                  Your {count} records live only in this browser. Clearing site data or switching devices will lose them. To enable secure cloud sync, add
                  Supabase credentials (see README) — then sign in and use “Move local data to cloud”.
                </p>
              </>
            ) : (
              <>
                <p className="font-medium">Synced to Supabase</p>
                <p className="text-muted">
                  Signed in as {email}. {count} records, protected by row-level security so only your account can read them.
                </p>
              </>
            )}
          </div>
        </div>

        {localLeft && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent-soft p-4">
            <p className="text-[13.5px] text-muted">This browser still holds data from local mode.</p>
            <Button size="sm" variant="primary" loading={busy} onClick={migrateLocal}>
              Move local data to cloud
            </Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button icon={<Download className="size-4" />} onClick={exportJSON}>
            Export all (JSON)
          </Button>
          <Button icon={<Download className="size-4" />} onClick={exportTasksCSV}>
            Export tasks (CSV)
          </Button>
          <Button icon={<Upload className="size-4" />} loading={busy} onClick={() => file.current?.click()}>
            Import JSON
          </Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        </div>
        <p className="text-[12.5px] text-subtle">Importing merges records by ID — existing items with the same ID are updated, nothing else is removed.</p>

        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          {authMode === 'cloud' && (
            <Button variant="ghost" icon={<LogOut className="size-4" />} onClick={signOut}>
              Sign out
            </Button>
          )}
          {mode === 'local' && (
            <Button variant="danger" onClick={() => setConfirmClear(true)}>
              Erase local data…
            </Button>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Erase all local data?"
        message="Every task, plan, record and setting stored in this browser will be permanently deleted. Export first if you might need it."
        confirmLabel="Erase everything"
        onConfirm={() => {
          clearLocalDB()
          window.location.reload()
        }}
      />
    </Card>
  )
}
