# NAVDEV — Personal Operating System

Act as a senior product designer, Apple-level UI/UX designer, and senior full-stack engineer.

Build a fully functional, premium personal productivity and life-management web application called **NAVDEV**.

## 1. Product Vision

NAVDEV is my personal operating system.

It helps me manage four important pillars of life:

1. Deen – Salah, Quran and spiritual discipline.
2. Company – Business operations, employees, clients, payments and business development.
3. Self Development – Learning, reading, marketing, technology and implementation.
4. Personal Discipline – Habits, grooming, fitness, health and consistency.

This is NOT a generic to-do list application.

It should feel like a beautifully designed personal workspace inspired by Apple's product philosophy.

The product must prioritize clarity, simplicity, consistency and excellent user experience.

## 2. Design Direction — Extremely Important

Take inspiration from Apple's design language, including Apple Health, Apple Journal, Apple Reminders, macOS and iOS.

Do not copy Apple's interface directly. Create an original NAVDEV identity using similar design principles.

### Visual identity

- Minimalist, premium, elegant.
- Default theme: Light.
- Background: Soft off-white (#F5F5F7).
- Primary surfaces: Pure white.
- Primary text: Near-black (#1D1D1F).
- Secondary text: Neutral grey.
- Accent: Restrained charcoal or muted blue.
- Subtle borders.
- Soft shadows.
- Rounded corners, approximately 14–20px.
- Generous whitespace.
- Beautiful typography using Inter or a suitable Apple-inspired system font stack.

Avoid:
- Excessive gradients.
- Neon colours.
- Unnecessary glassmorphism.
- Too many cards.
- Dense dashboards.
- Excessive animations.
- Gaming-style productivity interfaces.
- Generic admin dashboard templates.

### Motion and interactions

Use Framer Motion.

Implement:
- Smooth page transitions.
- Subtle hover interactions.
- Elegant button feedback.
- Animated progress indicators.
- Smooth modal transitions.
- Gentle number transitions.
- Small loading animations.
- Responsive navigation transitions.

Animations must be subtle and purposeful. Performance matters more than decoration.

## 3. Application Layout

Create a responsive application with:

Desktop:
- Minimal left navigation.
- Main content area.
- Optional contextual right panel where useful.
- Comfortable content width and whitespace.

Mobile:
- Responsive single-column layout.
- Compact top navigation.
- Bottom navigation for primary sections.
- Touch-friendly controls.
- No horizontal overflow.

### Navigation

1. Overview
2. Daily Planner
3. Deen
4. Company
5. Knowledge
6. Habits
7. Insights
8. Settings

Brand logo/text: NAVDEV.

Keep navigation visually quiet.

## 4. Overview Dashboard

The home screen should immediately communicate what matters today.

Header:
- Good morning / afternoon / evening based on local time.
- Current date.
- Personal greeting.
- Daily focus statement.

Main sections:

A. Today's Priorities
- Top three priorities.
- Task completion.
- Priority levels.
- Due times.

B. Daily Progress
- Overall completion percentage.
- Separate progress for each pillar.
- Minimal progress visualization.

C. Deen Summary
- Five Salah completion status.
- Quran reading progress.

D. Company Summary
- Active clients.
- Pending employee payments.
- Pending client payments.
- Today's business tasks.

E. Personal Summary
- Habit completion.
- Learning activities.
- Focus sessions.

F. Daily Inspiration
- One short motivational quote.
- One useful marketing, business or technology insight.
- Keep this section small.

Do not overload the overview page. Use progressive disclosure.

## 5. Daily Planner

This is the core feature.

Create two planning workflows.

### Night Planning — 10:00 PM to 10:30 PM

Create a dedicated Night Review interface.

The user should be able to:

- Review today's completed tasks.
- Review incomplete tasks.
- Record why important tasks were not completed.
- Reschedule tasks manually.
- Set tomorrow's top three priorities.
- Add company tasks.
- Set a learning objective.
- Set personal habits.
- Set spiritual intentions.
- Add notes for tomorrow.

Show a completion indicator for the planning process.

Do not automatically move all incomplete tasks to the next day.

### Morning Briefing — 8:30 AM to 9:00 AM

Create a beautiful morning briefing screen.

Show:
- Today's date.
- Today's top three priorities.
- Planned schedule.
- Pending tasks.
- Salah tracker.
- Quran objective.
- Company objectives.
- Learning objective.
- Personal habits.
- One short motivational quote.

Provide a clear "Start My Day" action.

The user should be able to access this briefing at any time.

Implement local-time-aware reminders where browser notification permission is granted.

Do not claim notifications are delivered if permission is unavailable.

## 6. Deen Module

Create a dedicated spiritual discipline section.

### Salah Tracker

Track five daily prayers:

- Fajr
- Dhuhr
- Asr
- Maghrib
- Isha

Each prayer should have:
- Completion checkbox.
- Completion time.
- Optional notes.

Allow manual completion and editing.

Display daily and weekly consistency.

### Quran Tracker

Track:
- Daily reading completion.
- Pages read.
- Minutes spent.
- Reading notes.
- Weekly reading progress.
- Overall reading history.

Keep this section respectful and simple.

Do not turn spiritual tracking into a competitive game.

## 7. Company Module

This section manages my company operations.

Create the following subsections.

### Employees

- Employee name.
- Role.
- Contact details.
- Salary.
- Payment due date.
- Payment status.
- Payment history.

Payment states:
- Paid.
- Pending.
- Overdue.

### Clients

- Client name.
- Company name.
- Contact information.
- Services provided.
- Project value.
- Monthly recurring revenue where applicable.
- Payment status.
- Next follow-up.
- Client status.

### Business Development

Track:
- Leads generated.
- Calls made.
- Qualified leads.
- Meetings.
- Proposals.
- Closed deals.
- Revenue generated.

### Company Daily Tasks

Create tasks related to:
- Client work.
- Team coordination.
- Marketing.
- Sales.
- Product development.
- Administration.

Allow categorization, priority, deadlines and completion status.

Include simple business analytics.

Do not expose sensitive company information in public pages.

## 8. Knowledge Module

This is a personal learning and implementation journal, NOT an online course platform.

Allow the user to log what they learn from:

- YouTube.
- Substack.
- Podcasts.
- Books.
- Articles.
- Courses.
- Other sources.

Each learning entry should contain:

- Topic.
- Source.
- URL (optional).
- What I learned.
- Key takeaway.
- How I can implement it.
- Implementation status.
- Date.

Create categories:
- Marketing.
- Business.
- Technology.
- AI.
- Personal Growth.
- Psychology.
- Other.

Include a clean searchable knowledge library.

### Daily Knowledge Discovery

Add a small section for:
- One marketing insight.
- One technology/software insight.
- One business or industry update.

This should eventually support external news/API integration.

Do not generate fake real-time news. Until an actual source integration exists, clearly label sample content as sample content.

## 9. Habits Module

Allow custom habit creation.

Examples:
- Grooming.
- Skincare.
- Haircare.
- Workout.
- Reading.
- Water intake.
- Sleep schedule.
- Screen-time management.
- Focus sessions.

Each habit should support:
- Name.
- Category.
- Frequency.
- Target.
- Completion status.
- Historical records.

Include:
- Weekly habit overview.
- Monthly calendar.
- Consistency visualization.

Do not punish missed days by resetting all historical progress.

## 10. Insights and Weekly Review

Build an analytics section showing:

- Daily task completion.
- Weekly task completion.
- Pillar-wise progress.
- Habit consistency.
- Learning activity.
- Business development activity.
- Salah consistency.

Weekly review should include:
- What went well?
- What did not go well?
- Biggest achievement.
- Biggest distraction.
- Lessons learned.
- Next week's priorities.

Avoid misleading productivity scores.

Keep Deen progress separate from commercial productivity metrics.

## 11. Technical Stack

Use:

- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- Framer Motion.
- Lucide React.
- Supabase.
- PostgreSQL.
- Supabase Authentication.
- Recharts where genuinely useful.

Use a clean component-based architecture.

Recommended structure:

src/
  components/
  layouts/
  pages/
  features/
    dashboard/
    planner/
    deen/
    company/
    knowledge/
    habits/
    insights/
  hooks/
  lib/
  services/
  types/
  utils/

Create reusable components.

Keep business logic separate from presentation logic.

## 12. Database and Persistence

Design a proper relational database schema for:

- User profiles.
- Daily plans.
- Tasks.
- Daily reviews.
- Salah records.
- Quran records.
- Employees.
- Employee payments.
- Clients.
- Client payments.
- Business leads.
- Learning entries.
- Habits.
- Habit completion records.
- Focus sessions.
- Weekly reviews.

Requirements:

- Persistent storage.
- User-specific records.
- Row Level Security.
- Proper relationships and foreign keys.
- Created and updated timestamps.
- Date-wise history.
- No accidental data loss.
- Proper error handling.

Use Asia/Kolkata as the default timezone, with configurable preferences.

Never store sensitive information in client-side local storage as a substitute for secure database storage.

## 13. Functional Requirements

Every button must work.

Every form must validate.

Every task must persist.

All CRUD operations must work.

Implement:
- Create.
- Read.
- Update.
- Delete.
- Search.
- Filtering.
- Sorting.
- Date navigation.
- Persistent settings.
- Theme switching.
- Authentication.
- Empty states.
- Loading states.
- Error states.

Do not use fake buttons or decorative controls pretending to be functional.

If Supabase credentials are unavailable, create a clearly separated local development mode with persistent local storage and an easy migration path to Supabase. Never silently pretend data is synced to the cloud.

## 14. Additional Features

- Light and dark themes.
- Keyboard shortcuts for important actions.
- Quick-add task.
- Global search.
- Data export.
- Browser notifications.
- Daily quote rotation.
- Focus timer.
- Calendar view.

Keep advanced features secondary to the main experience.

## 15. Development Process

Do not attempt to generate the entire application as one giant component.

Work systematically:

Phase 1:
- Establish design system.
- Build navigation.
- Build responsive application shell.
- Build Overview.
- Build Daily Planner.
- Build Night Planning.
- Build Morning Briefing.

Phase 2:
- Build Deen.
- Build Company.
- Build Knowledge.
- Build Habits.

Phase 3:
- Build Insights.
- Build Weekly Review.
- Add notifications.
- Add advanced interactions.
- Implement remaining integrations.

Phase 4:
- Connect and validate Supabase.
- Test authentication and data persistence.
- Implement Row Level Security.
- Test mobile and desktop.
- Fix all UI and functional issues.

Before implementing, inspect the existing repository and preserve useful existing functionality.

Do not unnecessarily replace working code.

## 16. Quality Standard

The finished product should feel like a premium Apple-inspired personal application, not a college project or a generic admin template.

Pay particular attention to:
- Typography.

- Spacing.
- Alignment.
- Visual hierarchy.
- Mobile responsiveness.
- Micro-interactions.
- Loading and empty states.
- Accessibility.
- Performance.

Build a polished, usable product.

Start by creating the design system and application shell, then implement the first functional phase. Continue through the phases without leaving placeholder pages or fake interactions.