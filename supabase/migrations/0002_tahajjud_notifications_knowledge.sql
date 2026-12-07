-- NAVDEV — 0002: Tahajjud tracking, notifications, knowledge library fields.
-- Additive only: no existing rows are deleted or rewritten. Safe to re-run.

-- ───────────────────────── Tahajjud (voluntary, separate from obligatory salah) ─────────────────────────
create table if not exists public.tahajjud_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  completed boolean not null default true,
  time text check (time is null or time ~ '^\d{2}:\d{2}$'),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

-- ───────────────────────── Notification preferences (one row per user) ─────────────────────────
create table if not exists public.notification_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade default auth.uid(),
  enabled boolean not null default true,
  prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── In-app notification center ─────────────────────────
-- dedupe_key is unique per user so the same reminder is never stored (or shown) twice.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  dedupe_key text not null check (char_length(dedupe_key) between 1 and 200),
  kind text not null default 'system' check (kind in ('planning','salah','tahajjud','task','followup','payment','system')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 1000),
  link text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);

-- ───────────────────────── Knowledge library ─────────────────────────
alter table public.learning_entries add column if not exists title text not null default '';
alter table public.learning_entries add column if not exists implementation_notes text not null default '';

alter table public.learning_entries drop constraint if exists learning_entries_source_type_check;
alter table public.learning_entries add constraint learning_entries_source_type_check
  check (source_type in ('youtube','substack','podcast','book','article','website','course','other'));

alter table public.learning_entries drop constraint if exists learning_entries_category_check;
alter table public.learning_entries add constraint learning_entries_category_check
  check (category in ('marketing','business','technology','ai','psychology','growth','software','other'));

create index if not exists learning_user_date_idx on public.learning_entries (user_id, date desc);

-- Indexes for date-windowed loading (recent history first, older history in the background).
create index if not exists habit_logs_user_date_idx on public.habit_logs (user_id, date);
create index if not exists focus_user_date_idx on public.focus_sessions (user_id, date);
create index if not exists salah_user_date_idx on public.salah_records (user_id, date);

-- ───────────────────────── security for the new tables ─────────────────────────
do $$
declare tbl text;
begin
  foreach tbl in array array['tahajjud_records','notification_settings','notifications'] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "own rows select" on public.%I', tbl);
    execute format('drop policy if exists "own rows insert" on public.%I', tbl);
    execute format('drop policy if exists "own rows update" on public.%I', tbl);
    execute format('drop policy if exists "own rows delete" on public.%I', tbl);
    execute format('create policy "own rows select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', tbl);
    execute format('create policy "own rows insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', tbl);
    execute format('create policy "own rows update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', tbl);
    execute format('create policy "own rows delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', tbl);
    execute format('drop trigger if exists trg_updated_at on public.%I', tbl);
    execute format('create trigger trg_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl);
    execute format('create index if not exists %I on public.%I (user_id)', tbl || '_user_idx', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
  end loop;
end $$;
