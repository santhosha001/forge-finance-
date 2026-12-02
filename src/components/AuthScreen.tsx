import { useState, type FormEvent } from 'react'
import { LockKeyhole, UserRoundPlus } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { Button, Field, Input } from './ui'

/** Sign-up is a build-time opt-in intended only for the one-time staging setup. */
const signUpEnabled = import.meta.env.VITE_ENABLE_SIGNUP === 'true'

type AuthMode = 'signIn' | 'signUp'

export function AuthScreen() {
  const { signIn, signUp } = useApp()
  const [mode, setMode] = useState<AuthMode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const creatingAccount = mode === 'signUp'

  const switchMode = (next: AuthMode) => {
    setMode(next)
    setPassword('')
    setConfirmPassword('')
    setError('')
    setNotice('')
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')

    if (creatingAccount && password.length < 12) {
      setError('Use a password with at least 12 characters.')
      setBusy(false)
      return
    }
    if (creatingAccount && password !== confirmPassword) {
      setError('The passwords do not match.')
      setBusy(false)
      return
    }

    if (creatingAccount) {
      const result = await signUp(email.trim(), password)
      if (result.error) setError(result.error)
      else if (result.needsEmailConfirmation) setNotice('Account request received. Check your email to confirm it, then sign in.')
      else setNotice('Account created. Opening your workspace…')
    } else {
      const result = await signIn(email.trim(), password)
      if (result.error) setError(result.error)
    }
    setBusy(false)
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
            <h1 className="text-xl font-semibold tracking-tight text-ink">{creatingAccount ? 'Create your account' : 'Sign in'}</h1>
            <p className="mt-1 text-sm text-ink-3">{creatingAccount ? 'Set up the staging owner account.' : 'Your ledger is private to this account.'}</p>
          </div>

          {signUpEnabled ? (
            <div className="mb-5 grid grid-cols-2 rounded-md border border-rule p-0.5" role="tablist" aria-label="Account access">
              <button
                type="button"
                role="tab"
                aria-selected={!creatingAccount}
                onClick={() => switchMode('signIn')}
                className={`rounded px-2 py-1.5 text-[12px] font-medium transition-colors ${!creatingAccount ? 'bg-ink text-paper' : 'text-ink-3 hover:text-ink'}`}
              >Sign in</button>
              <button
                type="button"
                role="tab"
                aria-selected={creatingAccount}
                onClick={() => switchMode('signUp')}
                className={`rounded px-2 py-1.5 text-[12px] font-medium transition-colors ${creatingAccount ? 'bg-ink text-paper' : 'text-ink-3 hover:text-ink'}`}
              >Create account</button>
            </div>
          ) : null}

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
            <Field label="Password" hint={creatingAccount ? 'At least 12 characters.' : undefined}>
              <Input
                type="password"
                autoComplete={creatingAccount ? 'new-password' : 'current-password'}
                minLength={creatingAccount ? 12 : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            {creatingAccount ? (
              <Field label="Confirm password">
                <Input
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </Field>
            ) : null}
            {error ? <p role="alert" className="rounded-lg bg-stamp-soft px-3 py-2 text-xs leading-relaxed text-stamp">{error}</p> : null}
            {notice ? <p role="status" className="rounded-lg border border-moss/25 bg-moss-soft px-3 py-2 text-xs leading-relaxed text-moss">{notice}</p> : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {creatingAccount ? <UserRoundPlus size={15} /> : <LockKeyhole size={15} />}
              {busy ? (creatingAccount ? 'Creating account…' : 'Signing in…') : creatingAccount ? 'Create account' : 'Sign in'}
            </Button>
          </form>

          {creatingAccount ? (
            <p className="mt-5 border-t border-rule pt-4 text-xs leading-relaxed text-ink-3">
              One-time staging setup: after creating the owner account, disable sign-ups in Supabase and turn off the staging sign-up flag.
            </p>
          ) : signUpEnabled ? (
            <p className="mt-5 border-t border-rule pt-4 text-xs leading-relaxed text-ink-3">
              Staging sign-up is temporarily enabled. Disable it after the owner account is created.
            </p>
          ) : (
            <p className="mt-5 border-t border-rule pt-4 text-xs leading-relaxed text-ink-3">
              Access is by invitation only. Ask the workspace owner to create your account.
            </p>
          )}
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
