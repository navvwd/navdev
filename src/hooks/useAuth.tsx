import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/auth-js'
import { isCloudConfigured, supabase } from '../lib/supabase'
import { clearSnapshots } from '../services/cache'

interface AuthCtx {
  /** 'local' when Supabase is not configured: no account, data stays in this browser. */
  mode: 'local' | 'cloud'
  loading: boolean
  session: Session | null
  userId: string | null
  email: string | null
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string) => Promise<string | null>
  resetPassword: (email: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isCloudConfigured)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthCtx>(
    () => ({
      mode: isCloudConfigured ? 'cloud' : 'local',
      loading,
      session,
      userId: isCloudConfigured ? (session?.user.id ?? null) : 'local',
      email: session?.user.email ?? null,
      async signIn(email, password) {
        if (!supabase) return 'Cloud sync is not configured.'
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        return error?.message ?? null
      },
      async signUp(email, password) {
        if (!supabase) return 'Cloud sync is not configured.'
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
        return error?.message ?? null
      },
      async resetPassword(email) {
        if (!supabase) return 'Cloud sync is not configured.'
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        return error?.message ?? null
      },
      async signOut() {
        await clearSnapshots()
        if (supabase) await supabase.auth.signOut()
      },
    }),
    [loading, session],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth must be used inside AuthProvider')
  return c
}
