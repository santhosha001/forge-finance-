import { useState, type FormEvent } from 'react'
import { ArrowLeftRight, LockKeyhole } from 'lucide-react'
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
            <ArrowLeftRight size={19} strokeWidth={2.5} />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-[0.14em] text-slate-900">FORGE</p>
            <p className="text-[11px] tracking-[0.12em] text-slate-500">FINANCE</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">Sign in</h1>
            <p className="mt-1 text-sm text-slate-500">Your ledger is private to this account.</p>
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
            {error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs leading-relaxed text-rose-700">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={busy}>
              <LockKeyhole size={15} /> {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
            Access is by invitation only. Ask the workspace owner to create your account.
          </p>
        </div>
      </div>
    </div>
  )
}

export function WorkspaceSplash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 text-slate-500">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
        <ArrowLeftRight size={20} strokeWidth={2.5} />
      </div>
      <p className="text-sm">Opening your workspace…</p>
    </div>
  )
}
