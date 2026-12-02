import { useState, type FormEvent } from 'react'
import { LockKeyhole } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { Button, Field, Input } from './ui'

/** Single-account sign in. Public sign-ups are disabled in Supabase. */
export function AuthScreen() {
  const { signIn } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const result = await signIn(email.trim(), password)
    setBusy(false)
    if (result.error) setError(result.error)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-paper"><LedgerMark /></span>
          <div className="leading-tight">
            <p className="text-[13px] font-semibold tracking-[-0.01em] text-ink">Forge <span className="font-normal text-ink-3">Finance</span></p>
          </div>
        </div>

        <div className="rounded-lg border border-rule bg-sheet p-6">
          <div className="mb-5">
            <h1 className="text-xl font-semibold tracking-tight text-ink">Sign in</h1>
            <p className="mt-1 text-sm text-ink-3">Your ledger is private to this account.</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <Field label="Email">
              <Input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoFocus
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            {error ? <p role="alert" className="rounded-lg bg-stamp-soft px-3 py-2 text-xs leading-relaxed text-stamp">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={busy}>
              <LockKeyhole size={15} /> {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-5 border-t border-rule pt-4 text-xs leading-relaxed text-ink-3">
            Access is by invitation only. Ask the workspace owner to create your account.
          </p>
        </div>
      </div>
    </div>
  )
}

export function WorkspaceSplash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper text-ink-3">
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-ink text-paper"><LedgerMark /></span>
      <p className="text-sm">Opening your workspace…</p>
    </div>
  )
}

function LedgerMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3 5.5h12M3 9h12M3 12.5h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
