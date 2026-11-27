import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Account, AppData, Budget, Category, Recurring, Transaction } from '../types'
import { uid } from '../lib/format'
import { repository } from '../lib/repository'
import { createSeedData } from '../lib/seed'
import { advanceRecurring } from '../lib/selectors'

type ToastType = 'success' | 'error' | 'info'
interface Toast { id: string; type: ToastType; message: string }
interface Confirmation { message: string; onConfirm: () => void }

type NewTransaction = Omit<Transaction, 'id' | 'createdAt'>
type NewCategory = Omit<Category, 'id'>
type NewAccount = Omit<Account, 'id'>
type NewBudget = Omit<Budget, 'id'>
type NewRecurring = Omit<Recurring, 'id'>

interface AppContextValue {
  data: AppData
  loading: boolean
  saving: boolean
  error: string | null
  repositoryName: 'local' | 'supabase'
  toasts: Toast[]
  notify: (message: string, type?: ToastType) => void
  dismissToast: (id: string) => void
  confirmation: Confirmation | null
  requestConfirm: (message: string, onConfirm: () => void) => void
  closeConfirm: () => void
  transactionForm: { open: boolean; transaction?: Transaction; defaults?: Partial<Transaction> }
  openTransactionForm: (transaction?: Transaction, defaults?: Partial<Transaction>) => void
  closeTransactionForm: () => void
  addTransaction: (value: NewTransaction) => void
  updateTransaction: (id: string, value: NewTransaction) => void
  deleteTransaction: (id: string) => void
  addCategory: (value: NewCategory) => void
  updateCategory: (id: string, value: NewCategory) => void
  deleteCategory: (id: string) => void
  addAccount: (value: NewAccount) => void
  updateAccount: (id: string, value: NewAccount) => void
  deleteAccount: (id: string) => void
  addBudget: (value: NewBudget) => void
  updateBudget: (id: string, value: NewBudget) => void
  deleteBudget: (id: string) => void
  addRecurring: (value: NewRecurring) => void
  updateRecurring: (id: string, value: NewRecurring) => void
  deleteRecurring: (id: string) => void
  toggleRecurring: (id: string) => void
  postRecurring: (id: string) => void
  transfer: (value: { fromId: string; toId: string; amount: number; date: string; name: string; notes: string; scope: 'business' | 'personal' }) => void
  clearDemoData: () => void
  resetAll: () => void
  updateSettings: (patch: Partial<Pick<AppData, 'currency' | 'businessName'>>) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => createSeedData())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [transactionForm, setTransactionForm] = useState<{ open: boolean; transaction?: Transaction; defaults?: Partial<Transaction> }>({ open: false })

  useEffect(() => {
    let active = true
    repository.load().then((loaded) => {
      if (!active) return
      setData(loaded)
      setLoading(false)
    }).catch((err: unknown) => {
      if (!active) return
      setError(err instanceof Error ? err.message : 'Unable to load data')
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  const firstRender = useRef(true)
  useEffect(() => {
    if (loading) return
    if (firstRender.current) { firstRender.current = false; return }
    setSaving(true)
    repository.save(data).then(() => setSaving(false)).catch((err: unknown) => {
      setSaving(false)
      const message = err instanceof Error ? err.message : 'Unable to save data'
      setError(message)
      setToasts((prev) => [...prev, { id: uid(), type: 'error', message }])
    })
  }, [data, loading])

  const notify = useCallback((message: string, type: ToastType = 'success') => {
    const id = uid()
    setToasts((prev) => [...prev, { id, type, message }])
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000)
  }, [])

  const dismissToast = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), [])
  const requestConfirm = useCallback((message: string, onConfirm: () => void) => setConfirmation({ message, onConfirm }), [])
  const closeConfirm = useCallback(() => setConfirmation(null), [])
  const openTransactionForm = useCallback((transaction?: Transaction, defaults?: Partial<Transaction>) => setTransactionForm({ open: true, transaction, defaults }), [])
  const closeTransactionForm = useCallback(() => setTransactionForm({ open: false }), [])

  const commit = useCallback((updater: (current: AppData) => AppData) => {
    setData((current) => updater(current))
    setError(null)
  }, [])

  const wrap = useCallback(<T extends unknown[],>(message: string, fn: (...args: T) => void) => {
    return (...args: T) => { fn(...args); notify(message) }
  }, [notify])

  const value = useMemo<AppContextValue>(() => ({
    data, loading, saving, error, repositoryName: repository.name,
    toasts, notify, dismissToast, confirmation, requestConfirm, closeConfirm,
    transactionForm, openTransactionForm, closeTransactionForm,
    addTransaction: wrap('Transaction added', (t: NewTransaction) => commit((d) => ({ ...d, transactions: [{ ...t, id: uid(), createdAt: new Date().toISOString() }, ...d.transactions] }))),
    updateTransaction: wrap('Transaction updated', (id: string, t: NewTransaction) => commit((d) => ({ ...d, transactions: d.transactions.map((row) => row.id === id ? { ...t, id, createdAt: row.createdAt } : row) }))),
    deleteTransaction: wrap('Transaction deleted', (id: string) => commit((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) }))),
    addCategory: wrap('Category created', (c: NewCategory) => commit((d) => ({ ...d, categories: [...d.categories, { ...c, id: uid() }] }))),
    updateCategory: wrap('Category updated', (id: string, c: NewCategory) => commit((d) => ({
      ...d,
      categories: d.categories.map((row) => row.id === id ? { ...c, id } : row),
      transactions: d.transactions.map((t) => t.categoryId === id ? { ...t, scope: c.scope, type: t.type } : t),
    }))),
    deleteCategory: wrap('Category deleted', (id: string) => commit((d) => ({
      ...d,
      categories: d.categories.filter((c) => c.id !== id),
      transactions: d.transactions.map((t) => t.categoryId === id ? { ...t, categoryId: null } : t),
      budgets: d.budgets.filter((b) => b.categoryId !== id),
      recurring: d.recurring.map((r) => r.categoryId === id ? { ...r, categoryId: null } : r),
    }))),
    addAccount: wrap('Account created', (a: NewAccount) => commit((d) => ({ ...d, accounts: [...d.accounts, { ...a, id: uid() }] }))),
    updateAccount: wrap('Account updated', (id: string, a: NewAccount) => commit((d) => ({ ...d, accounts: d.accounts.map((row) => row.id === id ? { ...a, id } : row) }))),
    deleteAccount: wrap('Account deleted', (id: string) => commit((d) => ({
      ...d,
      accounts: d.accounts.filter((a) => a.id !== id),
      transactions: d.transactions.filter((t) => t.accountId !== id && t.toAccountId !== id),
      recurring: d.recurring.filter((r) => r.accountId !== id),
    }))),
    addBudget: wrap('Budget created', (b: NewBudget) => commit((d) => ({ ...d, budgets: [...d.budgets, { ...b, id: uid() }] }))),
    updateBudget: wrap('Budget updated', (id: string, b: NewBudget) => commit((d) => ({ ...d, budgets: d.budgets.map((row) => row.id === id ? { ...b, id } : row) }))),
    deleteBudget: wrap('Budget deleted', (id: string) => commit((d) => ({ ...d, budgets: d.budgets.filter((b) => b.id !== id) }))),
    addRecurring: wrap('Recurring transaction created', (r: NewRecurring) => commit((d) => ({ ...d, recurring: [...d.recurring, { ...r, id: uid() }] }))),
    updateRecurring: wrap('Recurring transaction updated', (id: string, r: NewRecurring) => commit((d) => ({ ...d, recurring: d.recurring.map((row) => row.id === id ? { ...r, id } : row) }))),
    deleteRecurring: wrap('Recurring transaction deleted', (id: string) => commit((d) => ({ ...d, recurring: d.recurring.filter((r) => r.id !== id) }))),
    toggleRecurring: wrap('Recurring status updated', (id: string) => commit((d) => ({ ...d, recurring: d.recurring.map((r) => r.id === id ? { ...r, isActive: !r.isActive } : r) }))),
    postRecurring: wrap('Recurring entry posted', (id: string) => commit((d) => {
      const r = d.recurring.find((row) => row.id === id)
      if (!r || !r.isActive) return d
      const entry: Transaction = {
        id: uid(), name: r.name, amount: r.amount, type: r.type, scope: r.scope,
        categoryId: r.categoryId, accountId: r.accountId, toAccountId: null,
        paymentMethod: 'Automatic', date: r.nextRunDate, merchant: '', notes: r.notes,
        createdAt: new Date().toISOString(),
      }
      return {
        ...d,
        transactions: [entry, ...d.transactions],
        recurring: d.recurring.map((row) => row.id === id ? { ...row, nextRunDate: advanceRecurring(row) } : row),
      }
    })),
    transfer: wrap('Transfer recorded', ({ fromId, toId, amount, date, name, notes, scope }: { fromId: string; toId: string; amount: number; date: string; name: string; notes: string; scope: 'business' | 'personal' }) => commit((d) => ({
      ...d,
      transactions: [{
        id: uid(), name: name || 'Account transfer', amount, type: 'transfer' as const, scope,
        categoryId: null, accountId: fromId, toAccountId: toId, paymentMethod: 'Bank Transfer',
        date, merchant: '', notes, createdAt: new Date().toISOString(),
      }, ...d.transactions],
    }))),
    clearDemoData: wrap('Demo data cleared', () => commit((d) => ({
      ...d,
      demoData: false,
      transactions: d.transactions.filter((row) => !row.isDemo),
      categories: d.categories.filter((row) => !row.isDemo),
      accounts: d.accounts.filter((row) => !row.isDemo),
      budgets: d.budgets.filter((row) => !row.isDemo),
      recurring: d.recurring.filter((row) => !row.isDemo),
    }))),
    resetAll: wrap('Workspace reset with fresh demo data', () => commit(() => createSeedData())),
    updateSettings: wrap('Settings saved', (patch: Partial<Pick<AppData, 'currency' | 'businessName'>>) => commit((d) => ({ ...d, ...patch }))),
  }), [data, loading, error, toasts, notify, dismissToast, confirmation, requestConfirm, closeConfirm, transactionForm, openTransactionForm, closeTransactionForm, commit, wrap])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
