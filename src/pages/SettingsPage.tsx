import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Cloud, Database, Download, HardDrive, LogIn, LogOut, RotateCcw, Smartphone, Trash2, Upload } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { supabaseAuth, supabaseConfigured } from '../lib/repository'
import { formatDate, todayISO } from '../lib/format'
import { Button, Card, Field, Input, PageHeader, Select } from '../components/ui'

const currencies = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD']

export function SettingsPage() {
  const { data, updateSettings, clearDemoData, resetAll, requestConfirm, repositoryName, notify } = useApp()
  const { canInstall, installed, isIOS, install } = useInstallPrompt()
  const [businessName, setBusinessName] = useState(data.businessName)
  const [currency, setCurrency] = useState(data.currency)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [userEmail, setUserEmail] = useState<string | null>(null)

  useEffect(() => {
    if (!supabaseAuth) return
    supabaseAuth.getUser().then(({ data: result }) => setUserEmail(result.user?.email ?? null))
  }, [])

  const save = (e: FormEvent) => {
    e.preventDefault()
    updateSettings({ businessName: businessName.trim() || 'Forge Media', currency })
  }

  const auth = async (mode: 'signIn' | 'signUp') => {
    if (!supabaseAuth) return
    setAuthBusy(true)
    setAuthMessage('')
    const result = mode === 'signIn'
      ? await supabaseAuth.signInWithPassword({ email, password })
      : await supabaseAuth.signUp({ email, password })
    setAuthBusy(false)
    if (result.error) setAuthMessage(result.error.message)
    else {
      setAuthMessage(mode === 'signIn' ? 'Signed in successfully' : 'Account created. Check your email if confirmation is required.')
      setUserEmail(result.data.user?.email ?? null)
    }
  }

  const signOut = async () => {
    if (!supabaseAuth) return
    await supabaseAuth.signOut()
    setUserEmail(null)
    setAuthMessage('Signed out')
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
        if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.accounts)) throw new Error('Invalid backup file')
        requestConfirm('Replace all current workspace data with this backup?', () => {
          localStorage.setItem('forge-finance:data:v1', JSON.stringify(parsed))
          window.location.reload()
        })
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
          <h3 className="font-semibold text-slate-900">Workspace</h3>
          <p className="mb-5 text-xs text-slate-500">Shown in the sidebar and on reports.</p>
          <form onSubmit={save} className="space-y-4">
            <Field label="Business name"><Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></Field>
            <Field label="Display currency"><Select value={currency} onChange={(e) => setCurrency(e.target.value)}>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
            <Button type="submit">Save settings</Button>
          </form>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-slate-900">Data storage</h3>
          <p className="mb-5 text-xs text-slate-500">How your information is stored right now.</p>
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
              {repositoryName === 'supabase' ? <Cloud className="mt-0.5 text-blue-600" size={18} /> : <HardDrive className="mt-0.5 text-slate-600" size={18} />}
              <div><p className="text-sm font-medium text-slate-800">{repositoryName === 'supabase' ? 'Supabase (cloud)' : 'Local browser storage'}</p><p className="mt-0.5 text-xs text-slate-500">{repositoryName === 'supabase' ? 'Data is protected by Row Level Security.' : 'Data persists in this browser. No credentials are required.'}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([['Transactions', data.transactions.length], ['Categories', data.categories.length], ['Accounts', data.accounts.length], ['Budgets', data.budgets.length]] as const).map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 p-3"><p className="text-xl font-semibold tabular-nums">{value}</p><p className="text-[11px] text-slate-500">{label}</p></div>)}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={exportBackup}><Download size={14} /> Export backup</Button>
              <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"><Upload size={14} /> Import backup<input type="file" accept="application/json" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) importBackup(file); e.target.value = '' }} /></label>
              {data.demoData ? <Button variant="outline" size="sm" onClick={() => requestConfirm('Remove all demo data and keep only your own entries?', clearDemoData)}><Trash2 size={14} /> Clear demo data</Button> : null}
              <Button variant="danger" size="sm" onClick={() => requestConfirm('Reset the workspace? All current entries will be replaced with fresh demo data.', resetAll)}><RotateCcw size={14} /> Reset workspace</Button>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-slate-900">Cloud sync</h3>
          <p className="mb-5 text-xs text-slate-500">{supabaseConfigured ? 'Sign in to sync data across devices.' : 'Add Supabase credentials to .env.local to enable cloud sync.'}</p>
          {!supabaseConfigured ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
              <p className="font-medium text-slate-800">Not configured</p>
              <p className="mt-1">Copy <code className="rounded bg-white px-1 py-0.5">.env.example</code> to <code className="rounded bg-white px-1 py-0.5">.env.local</code>, add your Supabase URL and anon key, then run <code className="rounded bg-white px-1 py-0.5">supabase/schema.sql</code> in your project. Restart the dev server afterwards. The local version keeps working without this.</p>
            </div>
          ) : userEmail ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-700"><CheckCircle2 size={17} className="text-emerald-600" /> Signed in as {userEmail}</div>
              <Button variant="outline" onClick={signOut}><LogOut size={15} /> Sign out</Button>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); void auth('signIn') }} className="space-y-4">
              <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
              <Field label="Password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
              {authMessage ? <p className="text-xs text-rose-600">{authMessage}</p> : null}
              <div className="flex gap-2"><Button type="submit" disabled={authBusy}><LogIn size={15} /> Sign in</Button><Button type="button" variant="outline" disabled={authBusy} onClick={() => void auth('signUp')}>Create account</Button></div>
            </form>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-slate-900">Install app</h3>
          <p className="mb-5 text-xs text-slate-500">Use Forge Finance full-screen from your home screen, with offline support.</p>
          <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
            <Smartphone className="mt-0.5 text-slate-600" size={18} />
            <div className="min-w-0">
              {installed ? (
                <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700"><CheckCircle2 size={15} /> Installed on this device</p>
              ) : canInstall ? (
                <>
                  <p className="text-sm font-medium text-slate-800">Ready to install</p>
                  <p className="mt-0.5 text-xs text-slate-500">Add Forge Finance to your home screen in one tap.</p>
                  <Button size="sm" className="mt-3" onClick={async () => { const accepted = await install(); if (accepted) notify('Forge Finance installed') }}><Download size={14} /> Install app</Button>
                </>
              ) : isIOS ? (
                <><p className="text-sm font-medium text-slate-800">Install on iPhone / iPad</p><p className="mt-1 text-xs leading-relaxed text-slate-500">Open this page in Safari, tap the Share button, then choose <b>Add to Home Screen</b>.</p></>
              ) : (
                <><p className="text-sm font-medium text-slate-800">Install on Android / Chrome</p><p className="mt-1 text-xs leading-relaxed text-slate-500">Open the browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>. If the option is missing, the app may already be installed or the browser does not support installation on this address.</p></>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-slate-900">About</h3>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <div className="flex items-center gap-2"><Database size={16} className="text-slate-400" /> Forge Finance v1.0 · local-first architecture</div>
            <p className="text-xs leading-relaxed">Transfers are stored separately and excluded from income, expense, profit and cash-flow calculations. Business and personal entries stay distinct but can be viewed together on the dashboard and reports.</p>
            <p className="text-xs text-slate-400">Last backup reminder: {formatDate(todayISO())}</p>
          </div>
        </Card>
      </div>
    </div>
  )
}
