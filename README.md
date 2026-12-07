# NAVDEV — Personal Operating System

A calm, Apple-inspired workspace for four pillars of life: **Deen**, **Company**, **Self Development** and **Personal Discipline**.

React · TypeScript · Vite · Tailwind CSS v4 · Framer Motion · Lucide · Recharts · Supabase (Postgres + Auth + RLS)

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build
```

## Storage modes

| Mode | When | Where data lives |
|------|------|------------------|
| **Local mode** | No Supabase env vars | This browser only (`localStorage`). Clearly labelled in the sidebar and Settings. Not synced. |
| **Cloud mode** | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` set | Supabase Postgres, per-user, Row Level Security. Email/password sign-in required. |

### Enabling Supabase

1. Create a Supabase project.
2. Run the files in `supabase/migrations/` in order (`0001_…`, then `0002_…`) in the SQL editor, or `supabase db push`. Migrations are additive and safe to re-run.
3. Copy `.env.example` to `.env.local` and fill in the URL and anon key.
4. Restart `npm run dev`, then create an account.
5. If you used local mode before, go to **Settings → Data** and choose **Move local data to cloud**. You can also export JSON in local mode and import it after signing in.

Every table has `user_id` → `auth.users`, RLS policies of the form `user_id = auth.uid()`, an `updated_at` trigger, and foreign keys that cascade (employee → payments, client → payments, habit → logs). A trigger also rejects child rows that point at another user's parent.

## Structure

```
src/
  components/      shared UI (ui/ primitives, TaskItem, TaskForm, CommandPalette, FocusTimer, BrandMark)
  layouts/         AppShell (sidebar, mobile top/bottom nav), nav config
  pages/           Settings, Auth, NotFound
  features/
    dashboard/     Overview
    planner/       Day view, Night review, Morning briefing, Calendar
    deen/          Salah + Quran
    company/       Overview analytics, Tasks, Clients, Team, Growth
    knowledge/     Learning library + daily discovery
    habits/        Habits, week grid, month calendar
    insights/      Analytics + weekly review
  hooks/           data, auth, domain actions, UI state, shortcuts, reminders
  services/        storage adapters (local, Supabase)
  utils/stats.ts   pure business logic (progress, habit consistency, payment state)
  lib/             dates/time zones, constants, Supabase client
supabase/migrations/
```

## Keyboard shortcuts

`⌘K` / `Ctrl K` / `/` search & actions · `N` new task · `F` focus timer · `1–8` sections · `?` help

## Honest limitations

- **Reminders** (night planning, morning briefing, focus end) use the browser Notification API. They fire only while NAVDEV is open in a tab and only if permission is granted; there is no push server.
- **Daily discovery** shows built-in evergreen principles, labelled *Sample content*. No live news source is connected.
- Time zone defaults to `Asia/Kolkata` and can be changed in Settings. Before 4 AM, Night Review still belongs to the day that just ended.

## Notifications

Reminders (night planning, morning briefing, the five prayers, optional Tahajjud, task deadlines, overdue tasks, client follow-ups, pending payments) are configured in **Settings → Notifications**, in the profile's time zone (default Asia/Kolkata).

- They are checked while NAVDEV is open — a browser tab (also in the background) or the Home Screen app. Each reminder is delivered once (deduplicated across tabs and devices) and saved to the in-app notification center (bell icon).
- `public/sw.js` delivers system notifications (required on iPhone, where web notifications only work once NAVDEV is added to the Home Screen) and is ready for a Web Push backend, but **no push server is configured** — nothing is delivered while NAVDEV is fully closed.
