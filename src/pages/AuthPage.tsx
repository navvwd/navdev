import { useState } from 'react'
import { m as motion } from 'framer-motion'
import { useAuth } from '../hooks/useAuth'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { Segmented } from '../components/ui/Misc'
import { BrandMark } from '../components/BrandMark'

export function AuthPage() {
  const { signIn, signUp, resetPassword } = useAuth()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    setBusy(true)
    const err = mode === 'in' ? await signIn(email, password) : await signUp(email, password)
    setBusy(false)
    if (err) setError(err)
    else if (mode === 'up') setInfo('Account created. If email confirmation is enabled, check your inbox, then sign in.')
  }

  async function forgot() {
    setError(null)
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter your email first.')
    const err = await resetPassword(email)
    if (err) setError(err)
    else setInfo('If an account exists, a reset link has been sent.')
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-5 py-10">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
        className="w-full max-w-sm"
      >
        <div className="mb-8 text-center">
          <BrandMark className="mx-auto mb-5 size-14" />
          <h1 className="text-[26px] font-semibold tracking-tight">NAVDEV</h1>
          <p className="mt-1 text-[15px] text-muted">Your personal operating system.</p>
        </div>
        <div className="glass-card rounded-[28px] p-6">
          <Segmented
            layoutId="auth-mode"
            className="mb-5 w-full [&>button]:flex-1"
            value={mode}
            onChange={(v) => {
              setMode(v)
              setError(null)
              setInfo(null)
            }}
            options={[
              { value: 'in', label: 'Sign in' },
              { value: 'up', label: 'Create account' },
            ]}
          />
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input
              label="Password"
              type="password"
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint={mode === 'up' ? 'At least 8 characters.' : undefined}
            />
            {error && <p className="text-[13px] text-danger" role="alert">{error}</p>}
            {info && <p className="text-[13px] text-success">{info}</p>}
            <Button type="submit" variant="primary" size="lg" loading={busy}>
              {mode === 'in' ? 'Sign in' : 'Create account'}
            </Button>
            {mode === 'in' && (
              <button type="button" onClick={forgot} className="text-[13px] text-muted hover:text-ink">
                Forgot password?
              </button>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  )
}
