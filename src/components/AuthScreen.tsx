import { useState, type FormEvent } from 'react'
import { ArrowLeft, KeyRound, LockKeyhole, Mail, UserRoundPlus } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { Button, Field, Input } from './ui'

/** Signup is visible by default for staging/bootstrap; production should explicitly set this to false. */
const signUpEnabled = import.meta.env.VITE_ENABLE_SIGNUP !== 'false'

type AuthMode = 'signIn' | 'signUp' | 'resetRequest'

export function AuthScreen() {
  const { signIn, signUp, requestPasswordReset } = useApp()
  const [mode, setMode] = useState<AuthMode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const creatingAccount = mode === 'signUp'
  const requestingReset = mode === 'resetRequest'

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

    if (requestingReset) {
      const result = await requestPasswordReset(email.trim())
      if (result.error) setError(result.error)
      else setNotice('If an account exists for this address, password reset instructions will be sent.')
      setBusy(false)
      return
    }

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

  const title = requestingReset ? 'Reset your password' : creatingAccount ? 'Create your account' : 'Sign in'
  const description = requestingReset
    ? 'We’ll email a reset link if an account matches that address.'
    : creatingAccount ? 'Set up the staging owner account.' : 'Your ledger is private to this account.'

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
            <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
            <p className="mt-1 text-sm text-ink-3">{description}</p>
          </div>

          {signUpEnabled && !requestingReset ? (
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
            {!requestingReset ? (
              <>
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
              </>
            ) : null}
            {error ? <p role="alert" className="rounded-lg bg-stamp-soft px-3 py-2 text-xs leading-relaxed text-stamp">{error}</p> : null}
            {notice ? <p role="status" className="rounded-lg border border-moss/25 bg-moss-soft px-3 py-2 text-xs leading-relaxed text-moss">{notice}</p> : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {requestingReset ? <Mail size={15} /> : creatingAccount ? <UserRoundPlus size={15} /> : <LockKeyhole size={15} />}
              {busy ? (requestingReset ? 'Sending email…' : creatingAccount ? 'Creating account…' : 'Signing in…') : requestingReset ? 'Send reset link' : creatingAccount ? 'Create account' : 'Sign in'}
            </Button>
          </form>

          {requestingReset ? (
            <button type="button" onClick={() => switchMode('signIn')} className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-ink-3 hover:text-ink">
              <ArrowLeft size={13} /> Back to sign in
            </button>
          ) : !creatingAccount ? (
            <button type="button" onClick={() => switchMode('resetRequest')} className="mt-4 text-xs font-medium text-stamp hover:underline">
              Forgot password?
            </button>
          ) : null}

          {creatingAccount ? (
            <p className="mt-5 border-t border-rule pt-4 text-xs leading-relaxed text-ink-3">
              One-time staging setup: after creating the owner account, disable sign-ups in Supabase and turn off the staging sign-up flag.
            </p>
          ) : signUpEnabled && !requestingReset ? (
            <p className="mt-5 border-t border-rule pt-4 text-xs leading-relaxed text-ink-3">
              Staging sign-up is temporarily enabled. Disable it after the owner account is created.
            </p>
          ) : !requestingReset ? (
            <p className="mt-5 border-t border-rule pt-4 text-xs leading-relaxed text-ink-3">
              Access is by invitation only. Ask the workspace owner to create your account.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function PasswordRecoveryScreen() {
  const { updatePassword, clearPasswordRecovery } = useApp()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (password.length < 12) {
      setError('Use a password with at least 12 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)
    if (result.error) setError(result.error)
    else setUpdated(true)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-paper"><LedgerMark /></span>
          <p className="text-[13px] font-semibold tracking-[-0.01em] text-ink">Forge <span className="font-normal text-ink-3">Finance</span></p>
        </div>
        <div className="rounded-lg border border-rule bg-sheet p-6">
          <h1 className="text-xl font-semibold tracking-tight text-ink">Choose a new password</h1>
          <p className="mt-1 text-sm text-ink-3">Use at least 12 characters to protect your account.</p>
          {updated ? (
            <div className="mt-5 space-y-4">
              <p role="status" className="rounded-lg border border-moss/25 bg-moss-soft px-3 py-2 text-xs leading-relaxed text-moss">Password updated. Your workspace is ready.</p>
              <Button className="w-full" onClick={clearPasswordRecovery}>Continue to workspace</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <Field label="New password">
                <Input type="password" autoComplete="new-password" minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} required autoFocus />
              </Field>
              <Field label="Confirm new password">
                <Input type="password" autoComplete="new-password" minLength={12} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
              </Field>
              {error ? <p role="alert" className="rounded-lg bg-stamp-soft px-3 py-2 text-xs leading-relaxed text-stamp">{error}</p> : null}
              <Button type="submit" className="w-full" disabled={busy}>
                <KeyRound size={15} />{busy ? 'Updating password…' : 'Update password'}
              </Button>
            </form>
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
