import { AuthClient } from '@supabase/auth-js'
import { PostgrestClient } from '@supabase/postgrest-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** True only when real Supabase credentials are configured. */
export const isCloudConfigured = Boolean(url && key)

/**
 * Lean Supabase client: only Auth + PostgREST. The full `@supabase/supabase-js` bundle also ships
 * Realtime, Storage and Functions clients that NAVDEV never uses (~45 kB gzip of startup JavaScript).
 * Session storage key matches supabase-js (`sb-<project-ref>-auth-token`), so existing sign-ins carry over.
 */
function createLeanClient(baseUrl: string, apiKey: string) {
  const root = new URL(baseUrl.endsWith('/') ? baseUrl : baseUrl + '/')
  const auth = new AuthClient({
    url: new URL('auth/v1', root).href,
    headers: { Authorization: `Bearer ${apiKey}`, apikey: apiKey },
    storageKey: `sb-${root.hostname.split('.')[0]}-auth-token`,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'implicit',
  })

  const authedFetch: typeof fetch = async (input, init) => {
    const { data } = await auth.getSession()
    const headers = new Headers(init?.headers)
    if (!headers.has('apikey')) headers.set('apikey', apiKey)
    if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${data.session?.access_token ?? apiKey}`)
    return fetch(input, { ...init, headers })
  }

  const rest = new PostgrestClient(new URL('rest/v1', root).href, { headers: { apikey: apiKey }, fetch: authedFetch })
  return { auth, from: (table: string) => rest.from(table) }
}

export type LeanSupabase = ReturnType<typeof createLeanClient>

export const supabase: LeanSupabase | null = isCloudConfigured ? createLeanClient(url!, key!) : null
