/* NAVDEV domain types. Column names mirror the Postgres schema (snake_case). */

export type Pillar = 'deen' | 'company' | 'self' | 'personal'
export type Priority = 'high' | 'medium' | 'low'
export type CompanyCategory = 'client' | 'team' | 'marketing' | 'sales' | 'product' | 'admin'
export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type ThemePref = 'light' | 'dark' | 'system'

export interface BaseRow {
  id: string
  user_id?: string
  created_at: string
  updated_at: string
}

export interface Profile extends BaseRow {
  display_name: string
  focus_statement: string
  timezone: string
  theme: ThemePref
  currency: string
  notify_night: boolean
  notify_morning: boolean
  night_time: string // HH:mm
  morning_time: string // HH:mm
}

export interface Task extends BaseRow {
  title: string
  pillar: Pillar
  priority: Priority
  category: CompanyCategory | null
  date: string | null // yyyy-MM-dd, null = inbox / unscheduled
  due_time: string | null // HH:mm
  top_rank: number | null // 1..3 when it is one of the day's top priorities
  completed: boolean
  completed_at: string | null
  notes: string
  miss_reason: string
}

export interface ScheduleItem {
  id: string
  time: string
  label: string
}

export interface DailyPlan extends BaseRow {
  date: string
  focus: string
  learning_objective: string
  spiritual_intention: string
  quran_objective: string
  company_objective: string
  habits_note: string
  notes: string
  schedule: ScheduleItem[]
  planned_at: string | null
  started_at: string | null
}

export interface DailyReview extends BaseRow {
  date: string
  went_well: string
  to_improve: string
  steps_done: string[]
  completed_at: string | null
}

export interface SalahRecord extends BaseRow {
  date: string
  prayer: PrayerName
  completed: boolean
  time: string | null
  notes: string
}

export interface QuranRecord extends BaseRow {
  date: string
  pages: number
  minutes: number
  notes: string
}

export interface Employee extends BaseRow {
  name: string
  role: string
  email: string
  phone: string
  salary: number
  pay_day: number // day of month
  active: boolean
  notes: string
}

export interface EmployeePayment extends BaseRow {
  employee_id: string
  period: string // yyyy-MM
  amount: number
  due_date: string
  paid_on: string | null
  note: string
}

export type ClientStatus = 'active' | 'prospect' | 'paused' | 'completed'

export interface Client extends BaseRow {
  name: string
  company: string
  email: string
  phone: string
  services: string
  project_value: number
  mrr: number
  status: ClientStatus
  next_follow_up: string | null
  notes: string
}

export interface ClientPayment extends BaseRow {
  client_id: string
  amount: number
  due_date: string
  paid_on: string | null
  note: string
}

export interface BusinessLog extends BaseRow {
  date: string
  leads: number
  calls: number
  qualified: number
  meetings: number
  proposals: number
  closed: number
  revenue: number
  notes: string
}

export type SourceType = 'youtube' | 'substack' | 'podcast' | 'book' | 'article' | 'website' | 'course' | 'other'
export type KnowledgeCategory = 'marketing' | 'business' | 'technology' | 'ai' | 'psychology' | 'growth' | 'software' | 'other'
/** 'to_try' is stored for "Not started" (kept for compatibility with existing rows); 'reference' is legacy. */
export type ImplStatus = 'to_try' | 'in_progress' | 'implemented' | 'reference'

export interface LearningEntry extends BaseRow {
  date: string
  topic: string
  title: string
  source_type: SourceType
  source: string
  url: string
  category: KnowledgeCategory
  learned: string
  takeaway: string
  implementation: string
  implementation_notes: string
  status: ImplStatus
}

/** Tahajjud — voluntary night prayer. Stored separately from the five obligatory prayers. */
export interface TahajjudRecord extends BaseRow {
  date: string
  completed: boolean
  time: string | null
  notes: string
}

export interface TimedToggle {
  on: boolean
  time: string // HH:mm
}

export interface NotifyPrefs {
  salah: Record<PrayerName, TimedToggle>
  tahajjud: TimedToggle
  deadlines: boolean
  deadline_lead: number // minutes before a task's due time
  overdue: boolean
  followups: boolean
  payments: boolean
  digest_time: string // HH:mm — when overdue / follow-up / payment reminders are sent
}

export interface NotificationSettings extends BaseRow {
  enabled: boolean
  prefs: Partial<NotifyPrefs>
}

export type NotificationKind = 'planning' | 'salah' | 'tahajjud' | 'task' | 'followup' | 'payment' | 'system'

export interface AppNotification extends BaseRow {
  dedupe_key: string
  kind: NotificationKind
  title: string
  body: string
  link: string
  read_at: string | null
}

export type HabitFrequency = 'daily' | 'weekdays' | 'weekly'

export interface Habit extends BaseRow {
  name: string
  category: string
  frequency: HabitFrequency
  weekly_target: number // used when frequency = weekly (times per week)
  target: number // amount per day for completion
  unit: string
  archived: boolean
  sort: number
}

export interface HabitLog extends BaseRow {
  habit_id: string
  date: string
  value: number
}

export interface FocusSession extends BaseRow {
  date: string
  started_at: string
  minutes: number
  label: string
  pillar: Pillar
}

export interface WeeklyReview extends BaseRow {
  week_start: string
  went_well: string
  not_well: string
  achievement: string
  distraction: string
  lessons: string
  next_priorities: string
}

export interface TableMap {
  profiles: Profile
  tasks: Task
  daily_plans: DailyPlan
  daily_reviews: DailyReview
  salah_records: SalahRecord
  quran_records: QuranRecord
  employees: Employee
  employee_payments: EmployeePayment
  clients: Client
  client_payments: ClientPayment
  business_logs: BusinessLog
  learning_entries: LearningEntry
  habits: Habit
  habit_logs: HabitLog
  focus_sessions: FocusSession
  weekly_reviews: WeeklyReview
  tahajjud_records: TahajjudRecord
  notification_settings: NotificationSettings
  notifications: AppNotification
}

export type TableName = keyof TableMap
export type DB = { [K in TableName]: TableMap[K][] }
export type NewRow<K extends TableName> = Omit<TableMap[K], keyof BaseRow>

export const TABLES: TableName[] = [
  'profiles',
  'tasks',
  'daily_plans',
  'daily_reviews',
  'salah_records',
  'quran_records',
  'employees',
  'employee_payments',
  'clients',
  'client_payments',
  'business_logs',
  'learning_entries',
  'habits',
  'habit_logs',
  'focus_sessions',
  'weekly_reviews',
  'tahajjud_records',
  'notification_settings',
  'notifications',
]

/** Tables added after the first release. If the database has not been migrated yet they load as empty. */
export const OPTIONAL_TABLES: TableName[] = ['tahajjud_records', 'notification_settings', 'notifications']
