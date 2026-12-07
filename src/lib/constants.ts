import type {
  ClientStatus,
  CompanyCategory,
  ImplStatus,
  KnowledgeCategory,
  Pillar,
  PrayerName,
  Priority,
  SourceType,
} from '../types'

export const PILLARS: { id: Pillar; label: string; short: string }[] = [
  { id: 'deen', label: 'Deen', short: 'Deen' },
  { id: 'company', label: 'Company', short: 'Company' },
  { id: 'self', label: 'Self Development', short: 'Growth' },
  { id: 'personal', label: 'Personal Discipline', short: 'Personal' },
]
export const PILLAR_LABEL: Record<Pillar, string> = {
  deen: 'Deen',
  company: 'Company',
  self: 'Self Development',
  personal: 'Personal',
}

export const PRIORITIES: { id: Priority; label: string }[] = [
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
]
export const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

export const COMPANY_CATEGORIES: { id: CompanyCategory; label: string }[] = [
  { id: 'client', label: 'Client work' },
  { id: 'team', label: 'Team coordination' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'sales', label: 'Sales' },
  { id: 'product', label: 'Product development' },
  { id: 'admin', label: 'Administration' },
]
export const COMPANY_CATEGORY_LABEL = Object.fromEntries(COMPANY_CATEGORIES.map((c) => [c.id, c.label])) as Record<
  CompanyCategory,
  string
>

export const PRAYERS: { id: PrayerName; label: string; arabic: string }[] = [
  { id: 'fajr', label: 'Fajr', arabic: 'الفجر' },
  { id: 'dhuhr', label: 'Dhuhr', arabic: 'الظهر' },
  { id: 'asr', label: 'Asr', arabic: 'العصر' },
  { id: 'maghrib', label: 'Maghrib', arabic: 'المغرب' },
  { id: 'isha', label: 'Isha', arabic: 'العشاء' },
]

export const CLIENT_STATUSES: { id: ClientStatus; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'prospect', label: 'Prospect' },
  { id: 'paused', label: 'Paused' },
  { id: 'completed', label: 'Completed' },
]

export const SOURCE_TYPES: { id: SourceType; label: string }[] = [
  { id: 'youtube', label: 'YouTube' },
  { id: 'substack', label: 'Substack' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'book', label: 'Book' },
  { id: 'article', label: 'Article' },
  { id: 'course', label: 'Course' },
  { id: 'other', label: 'Other' },
]

export const KNOWLEDGE_CATEGORIES: { id: KnowledgeCategory; label: string }[] = [
  { id: 'marketing', label: 'Marketing' },
  { id: 'business', label: 'Business' },
  { id: 'technology', label: 'Technology' },
  { id: 'ai', label: 'AI' },
  { id: 'growth', label: 'Personal Growth' },
  { id: 'psychology', label: 'Psychology' },
  { id: 'other', label: 'Other' },
]

export const IMPL_STATUSES: { id: ImplStatus; label: string }[] = [
  { id: 'to_try', label: 'To try' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'implemented', label: 'Implemented' },
  { id: 'reference', label: 'Reference only' },
]

export const HABIT_CATEGORIES = ['Grooming', 'Health', 'Fitness', 'Mind', 'Learning', 'Focus', 'Sleep', 'Other']

export const QUOTES: { text: string; author: string }[] = [
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', author: 'Will Durant' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'Simplicity is the ultimate sophistication.', author: 'Clare Boothe Luce' },
  { text: 'It is not that we have a short time to live, but that we waste a lot of it.', author: 'Seneca' },
  { text: 'What gets measured gets managed.', author: 'Common management maxim' },
  { text: 'Do not wait to strike till the iron is hot; but make it hot by striking.', author: 'William Butler Yeats' },
  { text: 'The best time to plant a tree was 20 years ago. The second best time is now.', author: 'Proverb' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Attributed to Abraham Lincoln' },
  { text: 'Focus is saying no to a hundred other good ideas.', author: 'Steve Jobs' },
  { text: 'Small deeds done are better than great deeds planned.', author: 'Peter Marshall' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { text: 'Well done is better than well said.', author: 'Benjamin Franklin' },
  { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
  { text: 'The most beloved of deeds to Allah are those done consistently, even if small.', author: 'Hadith — Sahih al-Bukhari' },
  { text: 'Indeed, with hardship comes ease.', author: 'Qur’an 94:6' },
  { text: 'Quality is not an act, it is a habit.', author: 'Aristotle (paraphrased)' },
  { text: 'Plans are nothing; planning is everything.', author: 'Dwight D. Eisenhower' },
  { text: 'Either you run the day or the day runs you.', author: 'Jim Rohn' },
  { text: 'Make each day your masterpiece.', author: 'John Wooden' },
  { text: 'What you do every day matters more than what you do once in a while.', author: 'Gretchen Rubin' },
]

/** Evergreen principles — not news. Rotated daily. */
export const INSIGHTS: { tag: 'Marketing' | 'Business' | 'Technology'; text: string }[] = [
  { tag: 'Marketing', text: 'Specific beats clever. A headline that names the exact customer and outcome usually outperforms a witty one.' },
  { tag: 'Business', text: 'Cash flow is a leading indicator; profit is a lagging one. Review receivables weekly, not monthly.' },
  { tag: 'Technology', text: 'Automate a process only after you have done it manually enough times to know where it actually breaks.' },
  { tag: 'Marketing', text: 'Your best case study is the client whose “before” looks most like your next prospect.' },
  { tag: 'Business', text: 'Follow-ups close deals. Most sales need several touches; most people stop after one or two.' },
  { tag: 'Technology', text: 'Write the database schema before the UI. Good data models make features cheap later.' },
  { tag: 'Marketing', text: 'Distribution is a product decision. Decide where customers will discover you before you build.' },
  { tag: 'Business', text: 'Price on value delivered, not hours spent. Anchor proposals to the client’s outcome.' },
  { tag: 'Technology', text: 'Backups you have never restored are hopes, not backups. Test a restore this month.' },
  { tag: 'Marketing', text: 'Repurpose: one long-form idea can become a post, a thread, a short video and a newsletter section.' },
  { tag: 'Business', text: 'A clear weekly team rhythm — priorities Monday, review Friday — removes most coordination overhead.' },
  { tag: 'Technology', text: 'Measure before optimising. Most performance problems live in one or two hot paths.' },
]

export const NAV_SHORTCUTS: Record<string, string> = {
  '1': '/',
  '2': '/planner',
  '3': '/deen',
  '4': '/company',
  '5': '/knowledge',
  '6': '/habits',
  '7': '/insights',
  '8': '/settings',
}
