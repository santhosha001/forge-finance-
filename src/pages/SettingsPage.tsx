import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Cloud, Database, Download, HardDrive, KeyRound, LogOut, RotateCcw, Smartphone, Trash2, Upload } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { supabaseConfigured } from '../lib/repository'
import { formatDate, todayISO } from '../lib/format'
import { Button, Card, Field, Input, PageHeader, Select } from '../components/ui'

const currencies = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD']

export function SettingsPage() {
  const { data, updateSettings, clearDemoData, resetAll, replaceAll, requestConfirm, repositoryName, notify, user, signOut, updatePassword } = useApp()
  const { canInstall, installed, isIOS, install } = useInstallPrompt()
  const [businessName, setBusinessName] = useState(data.businessName)
  const [currency, setCurrency] = useState(data.currency)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordUpdated, setPasswordUpdated] = useState(false)

  useEffect(() => {
    setBusinessName(data.businessName)
    setCurrency(data.currency)
  }, [data.businessName, data.currency])

  const save = (e: FormEvent) => {
    e.preventDefault()
    updateSettings({ businessName: businessName.trim() || 'Forge Media', currency })
  }

  const changePassword = async (event: FormEvent) => {
    event.preventDefault()
    setPasswordError('')
    if (newPassword.length < 12) {
      setPasswordError('Use at least 12 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The passwords do not match.')
      return
    }
    setPasswordBusy(true)
    const result = await updatePassword(newPassword)
    setPasswordBusy(false)
    if (result.error) setPasswordError(result.error)
    else {
      setNewPassword('')
      setConfirmPassword('')
      setPasswordUpdated(true)
    }
  }

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `forge-finance-backup-${todayISO()}.json`
    a.click()
    URL.revokeObjectURL(url)
    notify('Backup downloaded')
  }

  const importBackup = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as typeof data
        if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.categories)) throw new Error('Invalid backup file')
        const next = { ...data, ...parsed, version: 1 }
        requestConfirm('Replace all current workspace data with this backup?', () => replaceAll(next))
      } catch {
        notify('That file is not a valid Forge Finance backup', 'error')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div className="animate-fade">
      <PageHeader title="Settings" description="Workspace preferences, data controls and sync configuration." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="p-6">
          <h3 className="font-semibold text-ink">Workspace</h3>
          <p className="mb-5 text-xs text-ink-3">Shown in the sidebar and on reports.</p>
          <form onSubmit={save} className="space-y-4">
            <Field label="Business name"><Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></Field>
            <Field label="Display currency"><Select value={currency} onChange={(e) => setCurrency(e.target.value)}>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
            <Button type="submit">Save settings</Button>
          </form>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-ink">Data storage</h3>
          <p className="mb-5 text-xs text-ink-3">How your information is stored right now.</p>
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-lg bg-paper p-4">
              {repositoryName === 'supabase' ? <Cloud className="mt-0.5 text-stamp" size={18} /> : <HardDrive className="mt-0.5 text-ink-2" size={18} />}
              <div><p className="text-sm font-medium text-ink">{repositoryName === 'supabase' ? 'Supabase (cloud)' : 'Local browser storage'}</p><p className="mt-0.5 text-xs text-ink-3">{repositoryName === 'supabase' ? 'Data is protected by Row Level Security.' : 'Data persists in this browser. No credentials are required.'}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([['Transactions', data.transactions.length], ['Categories', data.categories.length], ['Accounts', data.accounts.length], ['Budgets', data.budgets.length]] as const).map(([label, value]) => <div key={label} className="rounded-lg border border-rule p-3"><p className="text-xl font-semibold tabular-nums">{value}</p><p className="text-[11px] text-ink-3">{label}</p></div>)}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={exportBackup}><Download size={14} /> Export backup</Button>
              <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-rule-strong bg-sheet px-3 text-xs font-medium text-ink-2 hover:bg-paper"><Upload size={14} /> Import backup<input type="file" accept="application/json" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) importBackup(file); e.target.value = '' }} /></label>
              {data.demoData ? <Button variant="outline" size="sm" onClick={() => requestConfirm('Remove all demo data and keep only your own entries?', clearDemoData)}><Trash2 size={14} /> Clear demo data</Button> : null}
              <Button variant="danger" size="sm" onClick={() => requestConfirm(repositoryName === 'supabase' ? 'Permanently delete every transaction, account, category, budget and recurring rule in the cloud? Your settings are kept.' : 'Reset the workspace? All current entries will be replaced with fresh demo data.', resetAll)}><RotateCcw size={14} /> {repositoryName === 'supabase' ? 'Erase all data' : 'Reset workspace'}</Button>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-ink">Cloud sync</h3>
          <p className="mb-5 text-xs text-ink-3">{supabaseConfigured ? 'Your workspace is stored in Supabase and protected by row level security.' : 'Add Supabase credentials to .env.local to enable cloud sync.'}</p>
          {!supabaseConfigured ? (
            <div className="rounded-lg border border-dashed border-rule-strong bg-paper p-4 text-xs leading-relaxed text-ink-2">
              <p className="font-medium text-ink">Not configured</p>
              <p className="mt-1">Copy <code className="rounded bg-sheet px-1 py-0.5">.env.example</code> to <code className="rounded bg-sheet px-1 py-0.5">.env.local</code>, add your Supabase URL and publishable key, then apply the migrations in <code className="rounded bg-sheet px-1 py-0.5">supabase/migrations</code>. The local version keeps working without this.</p>
            </div>
          ) : user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-ink-2"><CheckCircle2 size={17} className="text-moss" /> Signed in as {user.email}</div>
              <p className="text-xs leading-relaxed text-ink-3">Every change saves to the cloud immediately. This device also keeps a read-only cache so the app opens offline.</p>
              <Button variant="outline" onClick={() => void signOut()}><LogOut size={15} /> Sign out</Button>
            </div>
          ) : (
            <p className="text-sm text-ink-2">Sign in to sync this workspace.</p>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-ink">Password</h3>
          <p className="mb-5 text-xs text-ink-3">Change your account password.</p>
          {passwordUpdated ? (
            <div className="space-y-4">
              <p role="status" className="rounded-lg border border-moss/25 bg-moss-soft px-3 py-2 text-xs leading-relaxed text-moss">Password updated successfully.</p>
              <Button variant="outline" size="sm" onClick={() => setPasswordUpdated(false)}>Change another password</Button>
            </div>
          ) : (
            <form onSubmit={changePassword} className="space-y-4">
              <Field label="New password">
                <Input type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required autoFocus />
              </Field>
              <Field label="Confirm new password">
                <Input type="password" autoComplete="new-password" minLength={12} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
              </Field>
              {passwordError ? <p role="alert" className="rounded-lg bg-stamp-soft px-3 py-2 text-xs leading-relaxed text-stamp">{passwordError}</p> : null}
              <Button type="submit" className="w-full" disabled={passwordBusy}>
                <KeyRound size={15} />{passwordBusy ? 'Updating password…' : 'Update password'}
              </Button>
            </form>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-ink">Install app</h3>
          <p className="mb-5 text-xs text-ink-3">Use Forge Finance full-screen from your home screen, with offline support.</p>
          <div className="flex items-start gap-3 rounded-lg bg-paper p-4">
            <Smartphone className="mt-0.5 text-ink-2" size={18} />
            <div className="min-w-0">
              {installed ? (
                <p className="flex items-center gap-1.5 text-sm font-medium text-moss"><CheckCircle2 size={15} /> Installed on this device</p>
              ) : canInstall ? (
                <>
                  <p className="text-sm font-medium text-ink">Ready to install</p>
                  <p className="mt-0.5 text-xs text-ink-3">Add Forge Finance to your home screen in one tap.</p>
                  <Button size="sm" className="mt-3" onClick={async () => { const accepted = await install(); if (accepted) notify('Forge Finance installed') }}><Download size={14} /> Install app</Button>
                </>
              ) : isIOS ? (
                <><p className="text-sm font-medium text-ink">Install on iPhone / iPad</p><p className="mt-1 text-xs leading-relaxed text-ink-3">Open this page in Safari, tap the Share button, then choose <b>Add to Home Screen</b>.</p></>
              ) : (
                <><p className="text-sm font-medium text-ink">Install on Android / Chrome</p><p className="mt-1 text-xs leading-relaxed text-ink-3">Open the browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>. If the option is missing, the app may already be installed or the browser does not support installation on this address.</p></>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-ink">About</h3>
          <div className="mt-4 space-y-3 text-sm text-ink-2">
            <div className="flex items-center gap-2"><Database size={16} className="text-ink-3" /> Forge Finance v1.0 · local-first architecture</div>
            <p className="text-xs leading-relaxed">Transfers are stored separately and excluded from income, expense, profit and cash-flow calculations. Business and personal entries stay distinct but can be viewed together on the dashboard and reports.</p>
            <p className="text-xs text-ink-3">Last backup reminder: {formatDate(todayISO())}</p>
          </div>
        </Card>
      </div>
    </div>
  )
}
