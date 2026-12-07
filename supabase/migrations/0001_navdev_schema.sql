-- NAVDEV — initial schema
-- Every table is user-scoped (user_id → auth.users) and protected by Row Level Security.
-- IDs are generated client-side (uuid) so the UI can update optimistically.

create extension if not exists "pgcrypto";

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Applies the standard columns' policies + trigger to a table.
create or replace function public.navdev_secure(tbl text)
returns void language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', tbl);
  execute format('drop policy if exists "own rows select" on public.%I', tbl);
  execute format('drop policy if exists "own rows insert" on public.%I', tbl);
  execute format('drop policy if exists "own rows update" on public.%I', tbl);
  execute format('drop policy if exists "own rows delete" on public.%I', tbl);
  execute format('create policy "own rows select" on public.%I for select to authenticated using (user_id = auth.uid())', tbl);
  execute format('create policy "own rows insert" on public.%I for insert to authenticated with check (user_id = auth.uid())', tbl);
  execute format('create policy "own rows update" on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', tbl);
  execute format('create policy "own rows delete" on public.%I for delete to authenticated using (user_id = auth.uid())', tbl);
  execute format('drop trigger if exists trg_updated_at on public.%I', tbl);
  execute format('create trigger trg_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl);
  execute format('create index if not exists %I on public.%I (user_id)', tbl || '_user_idx', tbl);
end $$;

-- ───────────────────────── profile ─────────────────────────
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade default auth.uid(),
  display_name text not null default '',
  focus_statement text not null default '',
  timezone text not null default 'Asia/Kolkata',
  theme text not null default 'light' check (theme in ('light','dark','system')),
  currency text not null default 'INR',
  notify_night boolean not null default true,
  notify_morning boolean not null default true,
  night_time text not null default '22:00',
  morning_time text not null default '08:30',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── planning ─────────────────────────
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 200),
  pillar text not null default 'personal' check (pillar in ('deen','company','self','personal')),
  priority text not null default 'medium' check (priority in ('high','medium','low')),
  category text check (category in ('client','team','marketing','sales','product','admin')),
  date date,
  due_time text,
  top_rank smallint check (top_rank between 1 and 3),
  completed boolean not null default false,
  completed_at timestamptz,
  notes text not null default '',
  miss_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_user_date_idx on public.tasks (user_id, date);

create table if not exists public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  focus text not null default '',
  learning_objective text not null default '',
  spiritual_intention text not null default '',
  quran_objective text not null default '',
  company_objective text not null default '',
  habits_note text not null default '',
  notes text not null default '',
  schedule jsonb not null default '[]'::jsonb,
  planned_at timestamptz,
  started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create table if not exists public.daily_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  went_well text not null default '',
  to_improve text not null default '',
  steps_done text[] not null default '{}',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

-- ───────────────────────── deen ─────────────────────────
create table if not exists public.salah_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  prayer text not null check (prayer in ('fajr','dhuhr','asr','maghrib','isha')),
  completed boolean not null default false,
  time text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date, prayer)
);

create table if not exists public.quran_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  pages integer not null default 0 check (pages >= 0),
  minutes integer not null default 0 check (minutes >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists quran_user_date_idx on public.quran_records (user_id, date);

-- ───────────────────────── company ─────────────────────────
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) > 0),
  role text not null default '',
  email text not null default '',
  phone text not null default '',
  salary numeric(14,2) not null default 0 check (salary >= 0),
  pay_day smallint not null default 1 check (pay_day between 1 and 31),
  active boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.employee_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  period text not null check (period ~ '^\d{4}-\d{2}$'),
  amount numeric(14,2) not null check (amount >= 0),
  due_date date not null,
  paid_on date,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists emp_pay_employee_idx on public.employee_payments (employee_id);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) > 0),
  company text not null default '',
  email text not null default '',
  phone text not null default '',
  services text not null default '',
  project_value numeric(14,2) not null default 0 check (project_value >= 0),
  mrr numeric(14,2) not null default 0 check (mrr >= 0),
  status text not null default 'active' check (status in ('active','prospect','paused','completed')),
  next_follow_up date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.client_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  amount numeric(14,2) not null check (amount >= 0),
  due_date date not null,
  paid_on date,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cli_pay_client_idx on public.client_payments (client_id);

-- Business development ("business leads") — one activity log row per day.
create table if not exists public.business_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  leads integer not null default 0 check (leads >= 0),
  calls integer not null default 0 check (calls >= 0),
  qualified integer not null default 0 check (qualified >= 0),
  meetings integer not null default 0 check (meetings >= 0),
  proposals integer not null default 0 check (proposals >= 0),
  closed integer not null default 0 check (closed >= 0),
  revenue numeric(14,2) not null default 0 check (revenue >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

-- ───────────────────────── knowledge ─────────────────────────
create table if not exists public.learning_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  topic text not null check (char_length(topic) > 0),
  source_type text not null default 'other' check (source_type in ('youtube','substack','podcast','book','article','course','other')),
  source text not null default '',
  url text not null default '',
  category text not null default 'other' check (category in ('marketing','business','technology','ai','growth','psychology','other')),
  learned text not null default '',
  takeaway text not null default '',
  implementation text not null default '',
  status text not null default 'to_try' check (status in ('to_try','in_progress','implemented','reference')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── habits ─────────────────────────
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) > 0),
  category text not null default 'Other',
  frequency text not null default 'daily' check (frequency in ('daily','weekdays','weekly')),
  weekly_target smallint not null default 3 check (weekly_target between 1 and 7),
  target integer not null default 1 check (target >= 1),
  unit text not null default '',
  archived boolean not null default false,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  date date not null,
  value integer not null default 1 check (value >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, date)
);

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  started_at timestamptz not null,
  minutes integer not null check (minutes > 0),
  label text not null default '',
  pillar text not null default 'self' check (pillar in ('deen','company','self','personal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  week_start date not null,
  went_well text not null default '',
  not_well text not null default '',
  achievement text not null default '',
  distraction text not null default '',
  lessons text not null default '',
  next_priorities text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);

-- ───────────────────────── security ─────────────────────────
select public.navdev_secure(t) from unnest(array[
  'profiles','tasks','daily_plans','daily_reviews','salah_records','quran_records',
  'employees','employee_payments','clients','client_payments','business_logs',
  'learning_entries','habits','habit_logs','focus_sessions','weekly_reviews'
]) as t;

-- Child rows must point at a parent owned by the same user.
create or replace function public.navdev_check_parent()
returns trigger language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  if tg_table_name = 'employee_payments' then
    select exists(select 1 from employees where id = new.employee_id and user_id = new.user_id) into ok;
  elsif tg_table_name = 'client_payments' then
    select exists(select 1 from clients where id = new.client_id and user_id = new.user_id) into ok;
  elsif tg_table_name = 'habit_logs' then
    select exists(select 1 from habits where id = new.habit_id and user_id = new.user_id) into ok;
  else
    ok := true;
  end if;
  if not ok then raise exception 'Parent record not found for this user'; end if;
  return new;
end $$;

drop trigger if exists trg_parent on public.employee_payments;
create trigger trg_parent before insert or update on public.employee_payments for each row execute function public.navdev_check_parent();
drop trigger if exists trg_parent on public.client_payments;
create trigger trg_parent before insert or update on public.client_payments for each row execute function public.navdev_check_parent();
drop trigger if exists trg_parent on public.habit_logs;
create trigger trg_parent before insert or update on public.habit_logs for each row execute function public.navdev_check_parent();

-- Anonymous users get nothing.
revoke all on all tables in schema public from anon;
