import { useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useApp } from './context/AppDataContext'
import { supabaseConfigured } from './lib/repository'
import { Layout, type PageId } from './components/Layout'
import { AuthScreen, PasswordRecoveryScreen, WorkspaceSplash } from './components/AuthScreen'
import { TransactionForm } from './components/TransactionForm'
import { Button, Modal } from './components/ui'
import { Dashboard } from './pages/Dashboard'
import { BillsPage } from './pages/BillsPage'
import { TransactionsPage } from './pages/TransactionsPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { AccountsPage } from './pages/AccountsPage'
import { BudgetsPage } from './pages/BudgetsPage'
import { RecurringPage } from './pages/RecurringPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'

function ToastStack() {
  const { toasts, dismissToast } = useApp()
  const icons = { success: CheckCircle2, error: AlertCircle, info: Info }
  const tones = { success: 'text-moss', error: 'text-stamp', info: 'text-stamp' }
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[min(360px,calc(100vw-40px))] flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = icons[toast.type]
        return (
          <div key={toast.id} className="animate-rise pointer-events-auto flex items-start gap-3 rounded-lg border border-rule bg-sheet p-3.5">
            <Icon size={18} className={`mt-0.5 shrink-0 ${tones[toast.type]}`} />
            <p className="flex-1 text-sm text-ink-2">{toast.message}</p>
            <button aria-label="Dismiss" onClick={() => dismissToast(toast.id)} className="text-ink-3 hover:text-ink-2"><X size={15} /></button>
          </div>
        )
      })}
    </div>
  )
}

function ConfirmDialog() {
  const { confirmation, closeConfirm } = useApp()
  return (
    <Modal open={Boolean(confirmation)} onClose={closeConfirm} title="Please confirm" width="max-w-md" footer={<>
      <Button variant="outline" onClick={closeConfirm}>Cancel</Button>
      <Button variant="danger" onClick={() => { confirmation?.onConfirm(); closeConfirm() }}>Confirm</Button>
    </>}>
      <p className="text-sm leading-relaxed text-ink-2">{confirmation?.message}</p>
    </Modal>
  )
}

export default function App() {
  const [page, setPage] = useState<PageId>('dashboard')
  const { error, authReady, user, passwordRecovery } = useApp()
  const navigate = (next: PageId) => { setPage(next); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  if (!authReady) return <WorkspaceSplash />
  if (passwordRecovery) return <PasswordRecoveryScreen />
  if (supabaseConfigured && !user) return <AuthScreen />

  return (
    <Layout page={page} onNavigate={navigate}>
      {error ? <div className="mb-5 rounded-lg border border-stamp/25 bg-stamp-soft px-4 py-3 text-sm text-stamp">Storage error: {error}. Your latest changes may not be saved.</div> : null}
      {page === 'dashboard' ? <Dashboard onNavigate={navigate} /> : null}
      {page === 'bills' ? <BillsPage /> : null}
      {page === 'transactions' ? <TransactionsPage /> : null}
      {page === 'income' ? <TransactionsPage mode="income" /> : null}
      {page === 'expenses' ? <TransactionsPage mode="expense" /> : null}
      {page === 'budgets' ? <BudgetsPage /> : null}
      {page === 'categories' ? <CategoriesPage /> : null}
      {page === 'accounts' ? <AccountsPage /> : null}
      {page === 'recurring' ? <RecurringPage /> : null}
      {page === 'reports' ? <ReportsPage /> : null}
      {page === 'settings' ? <SettingsPage /> : null}
      <TransactionForm />
      <ConfirmDialog />
      <ToastStack />
    </Layout>
  )
}
