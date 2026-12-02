import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import type { Account, AppData, Budget, Category, Receipt, Recurring, Transaction } from '../types'
import { uid } from '../lib/format'
import {
  repository,
  supabaseAuth,
  supabaseConfigured,
  validateReceiptFile,
  type RepositoryOp,
} from '../lib/repository'
import { createSeedData, emptyData } from '../lib/seed'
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
  user: User | null
  authReady: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>
  updatePassword: (password: string) => Promise<{ error: string | null }>
  passwordRecovery: boolean
  clearPasswordRecovery: () => void
  signOut: () => Promise<void>
  reload: () => Promise<void>
  toasts: Toast[]
  notify: (message: string, type?: ToastType) => void
  dismissToast: (id: string) => void
  confirmation: Confirmation | null
  requestConfirm: (message: string, onConfirm: () => void) => void
  closeConfirm: () => void
  transactionForm: { open: boolean; transaction?: Transaction; defaults?: Partial<Transaction> }
  openTransactionForm: (transaction?: Transaction, defaults?: Partial<Transaction>) => void
  closeTransactionForm: () => void
  addTransaction: (value: NewTransaction) => Transaction
  addTransactions: (values: NewTransaction[]) => number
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
  addReceipt: (transactionId: string, file: File) => Promise<void>
  removeReceipt: (receiptId: string) => void
  receiptLink: (receipt: Receipt) => Promise<string | null>
  clearDemoData: () => void
  resetAll: () => void
  replaceAll: (data: AppData) => void
  updateSettings: (patch: Partial<Pick<AppData, 'currency' | 'businessName'>>) => void
}

const AppContext = createContext<AppContextValue | null>(null)

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => emptyData())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [transactionForm, setTransactionForm] = useState<{ open: boolean; transaction?: Transaction; defaults?: Partial<Transaction> }>({ open: false })
  const [user, setUser] = useState<User | null>(null)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [authReady, setAuthReady] = useState(!supabaseConfigured)

  const dataRef = useRef(data)
  const pending = useRef(0)
  const writeQueue = useRef<Promise<void>>(Promise.resolve())

  const updateData = useCallback((updater: (current: AppData) => AppData) => {
    setData((current) => {
      const next = updater(current)
      dataRef.current = next
      return next
    })
  }, [])

  const notify = useCallback((message: string, type: ToastType = 'success') => {
    const id = uid()
    setToasts((prev) => [...prev, { id, type, message }])
    window.setTimeout(() => setToasts((prev) => prev.filter((toast) => toast.id !== id)), 4000)
  }, [])

  const enqueue = useCallback((task: () => Promise<void>, onSuccess?: () => void) => {
    pending.current += 1
    setSaving(true)
    const run = writeQueue.current.then(task)
    writeQueue.current = run.catch(() => undefined)
    run
      .then(() => {
        setError(null)
        onSuccess?.()
      })
      .catch((err: unknown) => {
        const message = messageOf(err, 'Unable to save changes')
        setError(message)
        setToasts((prev) => [...prev, { id: uid(), type: 'error', message }])
      })
      .finally(() => {
        pending.current = Math.max(0, pending.current - 1)
        if (pending.current === 0) setSaving(false)
      })
  }, [])

  const persist = useCallback((ops: RepositoryOp[], successMessage?: string) => {
    if (!ops.length) return
    enqueue(() => repository.apply(ops), successMessage ? () => notify(successMessage) : undefined)
  }, [enqueue, notify])

  // Follow the Supabase session instead of checking once on mount.
  useEffect(() => {
    if (!supabaseAuth) {
      setAuthReady(true)
      return
    }
    let active = true
    void supabaseAuth.getSession().then(({ data: session }) => {
      if (!active) return
      setUser(session.session?.user ?? null)
      setAuthReady(true)
    })
    const { data: subscription } = supabaseAuth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') setPasswordRecovery(false)
    })
    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  const loadData = useCallback(async (activeUser: User | null) => {
    if (supabaseConfigured && !activeUser) {
      updateData(() => emptyData())
      setLoading(false)
      return
    }
    const cached = repository.loadCached(activeUser?.id)
    if (cached) {
      updateData(() => cached)
      setLoading(false)
    }
    try {
      const loaded = await repository.load()
      updateData(() => loaded)
      setError(null)
    } catch (err: unknown) {
      const message = messageOf(err, 'Unable to load data')
      if (cached) {
        setToasts((prev) => [...prev, { id: uid(), type: 'error', message: `${message} Showing the last saved copy.` }])
      } else {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }, [updateData])

  useEffect(() => {
    if (!authReady) return
    let active = true
    setLoading(true)
    void (async () => {
      if (!active) return
      await loadData(user)
    })()
    return () => { active = false }
  }, [authReady, user?.id, loadData])

  useEffect(() => {
    if (!saving) return
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [saving])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabaseAuth) return { error: 'Cloud sync is not configured.' }
    try {
      const { error: authError } = await supabaseAuth.signInWithPassword({ email, password })
      return { error: authError ? authError.message : null }
    } catch (authError) {
      return { error: messageOf(authError, 'Unable to sign in.') }
    }
  }, [])

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabaseAuth) return { error: 'Cloud sync is not configured.', needsEmailConfirmation: false }
    try {
      const { data: authData, error: authError } = await supabaseAuth.signUp({ email, password })
      return {
        error: authError ? authError.message : null,
        needsEmailConfirmation: !authError && !authData.session,
      }
    } catch (authError) {
      return { error: messageOf(authError, 'Unable to create the account.'), needsEmailConfirmation: false }
    }
  }, [])

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!supabaseAuth) return { error: 'Cloud sync is not configured.' }
    try {
      const { error: authError } = await supabaseAuth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      })
      return { error: authError ? authError.message : null }
    } catch (authError) {
      return { error: messageOf(authError, 'Unable to send the reset email.') }
    }
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    if (!supabaseAuth) return { error: 'Cloud sync is not configured.' }
    try {
      const { error: authError } = await supabaseAuth.updateUser({ password })
      return { error: authError ? authError.message : null }
    } catch (authError) {
      return { error: messageOf(authError, 'Unable to update the password.') }
    }
  }, [])

  const clearPasswordRecovery = useCallback(() => setPasswordRecovery(false), [])

  const signOut = useCallback(async () => {
    if (!supabaseAuth) return
    const signedOutId = user?.id
    await supabaseAuth.signOut()
    repository.clearCache(signedOutId)
    setUser(null)
    setPasswordRecovery(false)
    updateData(() => emptyData())
  }, [updateData, user?.id])

  const reload = useCallback(async () => {
    setLoading(true)
    await loadData(user)
  }, [loadData, user])

  const dismissToast = useCallback((id: string) => setToasts((prev) => prev.filter((toast) => toast.id !== id)), [])
  const requestConfirm = useCallback((message: string, onConfirm: () => void) => setConfirmation({ message, onConfirm }), [])
  const closeConfirm = useCallback(() => setConfirmation(null), [])
  const openTransactionForm = useCallback((transaction?: Transaction, defaults?: Partial<Transaction>) => setTransactionForm({ open: true, transaction, defaults }), [])
  const closeTransactionForm = useCallback(() => setTransactionForm({ open: false }), [])

  const addTransaction = useCallback((value: NewTransaction) => {
    const row: Transaction = { ...value, id: uid(), createdAt: new Date().toISOString(), source: value.source ?? 'manual' }
    updateData((current) => ({ ...current, transactions: [row, ...current.transactions] }))
    persist([{ kind: 'upsert', entity: 'transactions', rows: [row] }], 'Transaction added')
    return row
  }, [notify, persist, updateData])

  const addTransactions = useCallback((values: NewTransaction[]) => {
    if (!values.length) return 0
    const rows: Transaction[] = values.map((value) => ({
      ...value,
      id: uid(),
      createdAt: new Date().toISOString(),
      source: value.source ?? 'manual',
    }))
    updateData((current) => ({ ...current, transactions: [...rows, ...current.transactions] }))
    persist(
      [{ kind: 'upsert', entity: 'transactions', rows }],
      rows.length === 1 ? 'Imported 1 transaction' : `Imported ${rows.length} transactions`,
    )
    return rows.length
  }, [notify, persist, updateData])

  const updateTransaction = useCallback((id: string, value: NewTransaction) => {
    const existing = dataRef.current.transactions.find((row) => row.id === id)
    const row: Transaction = {
      ...value,
      id,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      source: value.source ?? existing?.source ?? 'manual',
    }
    updateData((current) => ({ ...current, transactions: current.transactions.map((entry) => (entry.id === id ? row : entry)) }))
    persist([{ kind: 'upsert', entity: 'transactions', rows: [row] }], 'Transaction updated')
  }, [notify, persist, updateData])

  const deleteTransaction = useCallback((id: string) => {
    updateData((current) => ({
      ...current,
      transactions: current.transactions.filter((row) => row.id !== id),
      receipts: current.receipts.filter((row) => row.transactionId !== id),
    }))
    persist([{ kind: 'delete', entity: 'transactions', ids: [id] }], 'Transaction deleted')
  }, [notify, persist, updateData])

  const addCategory = useCallback((value: NewCategory) => {
    const row: Category = { ...value, id: uid() }
    updateData((current) => ({ ...current, categories: [...current.categories, row] }))
    persist([{ kind: 'upsert', entity: 'categories', rows: [row] }], 'Category created')
  }, [notify, persist, updateData])

  const updateCategory = useCallback((id: string, value: NewCategory) => {
    const current = dataRef.current
    const row: Category = { ...value, id }
    // Retyping a category must retype the transactions that use it.
    const changed = current.transactions.filter((entry) => entry.categoryId === id && entry.type !== 'transfer' && (entry.type !== value.type || entry.scope !== value.scope))
    const retyped = changed.map((entry) => ({ ...entry, type: value.type, scope: value.scope }))
    updateData((previous) => ({
      ...previous,
      categories: previous.categories.map((entry) => (entry.id === id ? row : entry)),
      transactions: previous.transactions.map((entry) => {
        const match = retyped.find((updated) => updated.id === entry.id)
        return match ?? entry
      }),
    }))
    persist([
      { kind: 'upsert', entity: 'categories', rows: [row] },
      { kind: 'upsert', entity: 'transactions', rows: retyped },
    ], 'Category updated')
  }, [notify, persist, updateData])

  const deleteCategory = useCallback((id: string) => {
    const current = dataRef.current
    const affectedTransactions = current.transactions.filter((entry) => entry.categoryId === id)
    const affectedBudgets = current.budgets.filter((entry) => entry.categoryId === id)
    const affectedRecurring = current.recurring.filter((entry) => entry.categoryId === id)
    updateData((previous) => ({
      ...previous,
      categories: previous.categories.filter((entry) => entry.id !== id),
      transactions: previous.transactions.map((entry) => (entry.categoryId === id ? { ...entry, categoryId: null } : entry)),
      budgets: previous.budgets.map((entry) => (entry.categoryId === id ? { ...entry, categoryId: null } : entry)),
      recurring: previous.recurring.map((entry) => (entry.categoryId === id ? { ...entry, categoryId: null } : entry)),
    }))
    persist([
      { kind: 'upsert', entity: 'transactions', rows: affectedTransactions.map((entry) => ({ ...entry, categoryId: null })) },
      { kind: 'upsert', entity: 'budgets', rows: affectedBudgets.map((entry) => ({ ...entry, categoryId: null })) },
      { kind: 'upsert', entity: 'recurring', rows: affectedRecurring.map((entry) => ({ ...entry, categoryId: null })) },
      { kind: 'delete', entity: 'categories', ids: [id] },
    ], 'Category deleted')
  }, [notify, persist, updateData])

  const addAccount = useCallback((value: NewAccount) => {
    const row: Account = { ...value, id: uid() }
    updateData((current) => ({ ...current, accounts: [...current.accounts, row] }))
    persist([{ kind: 'upsert', entity: 'accounts', rows: [row] }], 'Account created')
  }, [notify, persist, updateData])

  const updateAccount = useCallback((id: string, value: NewAccount) => {
    const row: Account = { ...value, id }
    updateData((current) => ({ ...current, accounts: current.accounts.map((entry) => (entry.id === id ? row : entry)) }))
    persist([{ kind: 'upsert', entity: 'accounts', rows: [row] }], 'Account updated')
  }, [notify, persist, updateData])

  const deleteAccount = useCallback((id: string) => {
    updateData((current) => {
      const dropped = new Set(
        current.transactions.filter((entry) => entry.accountId === id || entry.toAccountId === id).map((entry) => entry.id),
      )
      return {
        ...current,
        accounts: current.accounts.filter((entry) => entry.id !== id),
        transactions: current.transactions.filter((entry) => !dropped.has(entry.id)),
        recurring: current.recurring.filter((entry) => entry.accountId !== id),
        receipts: current.receipts.filter((entry) => !dropped.has(entry.transactionId)),
      }
    })
    // The database cascades the linked transactions, receipts and recurring rules.
    persist([{ kind: 'delete', entity: 'accounts', ids: [id] }], 'Account deleted')
  }, [notify, persist, updateData])

  const addBudget = useCallback((value: NewBudget) => {
    const row: Budget = { ...value, id: uid() }
    updateData((current) => ({ ...current, budgets: [...current.budgets, row] }))
    persist([{ kind: 'upsert', entity: 'budgets', rows: [row] }], 'Budget created')
  }, [notify, persist, updateData])

  const updateBudget = useCallback((id: string, value: NewBudget) => {
    const row: Budget = { ...value, id }
    updateData((current) => ({ ...current, budgets: current.budgets.map((entry) => (entry.id === id ? row : entry)) }))
    persist([{ kind: 'upsert', entity: 'budgets', rows: [row] }], 'Budget updated')
  }, [notify, persist, updateData])

  const deleteBudget = useCallback((id: string) => {
    updateData((current) => ({ ...current, budgets: current.budgets.filter((entry) => entry.id !== id) }))
    persist([{ kind: 'delete', entity: 'budgets', ids: [id] }], 'Budget deleted')
  }, [notify, persist, updateData])

  const addRecurring = useCallback((value: NewRecurring) => {
    const row: Recurring = { ...value, id: uid() }
    updateData((current) => ({ ...current, recurring: [...current.recurring, row] }))
    persist([{ kind: 'upsert', entity: 'recurring', rows: [row] }], 'Recurring transaction created')
  }, [notify, persist, updateData])

  const updateRecurring = useCallback((id: string, value: NewRecurring) => {
    const row: Recurring = { ...value, id }
    updateData((current) => ({ ...current, recurring: current.recurring.map((entry) => (entry.id === id ? row : entry)) }))
    persist([{ kind: 'upsert', entity: 'recurring', rows: [row] }], 'Recurring transaction updated')
  }, [notify, persist, updateData])

  const deleteRecurring = useCallback((id: string) => {
    updateData((current) => ({ ...current, recurring: current.recurring.filter((entry) => entry.id !== id) }))
    persist([{ kind: 'delete', entity: 'recurring', ids: [id] }], 'Recurring transaction deleted')
  }, [notify, persist, updateData])

  const toggleRecurring = useCallback((id: string) => {
    const existing = dataRef.current.recurring.find((entry) => entry.id === id)
    if (!existing) return
    const row: Recurring = { ...existing, isActive: !existing.isActive }
    updateData((current) => ({ ...current, recurring: current.recurring.map((entry) => (entry.id === id ? row : entry)) }))
    persist([{ kind: 'upsert', entity: 'recurring', rows: [row] }], 'Recurring status updated')
  }, [notify, persist, updateData])

  const postRecurring = useCallback((id: string) => {
    const rule = dataRef.current.recurring.find((entry) => entry.id === id)
    if (!rule || !rule.isActive) return
    const externalId = `recurring:${rule.id}:${rule.nextRunDate}`
    // The daily database job writes the same external id, so posting here cannot duplicate it.
    if (dataRef.current.transactions.some((entry) => entry.externalId === externalId)) {
      notify('That occurrence is already posted')
      return
    }
    const entry: Transaction = {
      id: uid(), name: rule.name, amount: rule.amount, type: rule.type, scope: rule.scope,
      categoryId: rule.categoryId, accountId: rule.accountId, toAccountId: null,
      paymentMethod: 'Automatic', date: rule.nextRunDate, merchant: '', notes: rule.notes,
      source: 'recurring', externalId, createdAt: new Date().toISOString(),
    }
    const nextRule: Recurring = { ...rule, nextRunDate: advanceRecurring(rule, rule.nextRunDate) }
    updateData((current) => ({
      ...current,
      transactions: [entry, ...current.transactions],
      recurring: current.recurring.map((row) => (row.id === id ? nextRule : row)),
    }))
    persist([
      { kind: 'upsert', entity: 'recurring', rows: [nextRule] },
      { kind: 'upsert', entity: 'transactions', rows: [entry] },
    ], 'Recurring entry posted')
  }, [notify, persist, updateData])

  const addReceipt = useCallback(async (transactionId: string, file: File) => {
    const problem = validateReceiptFile(file)
    if (problem) {
      notify(problem, 'error')
      throw new Error(problem)
    }
    pending.current += 1
    setSaving(true)
    try {
      const receipt = await repository.uploadReceipt({ id: uid(), transactionId, file })
      updateData((current) => ({ ...current, receipts: [...current.receipts, receipt] }))
      notify('Receipt attached')
    } catch (err) {
      const message = messageOf(err, 'Could not attach that receipt')
      setError(message)
      notify(message, 'error')
      throw err
    } finally {
      pending.current = Math.max(0, pending.current - 1)
      if (pending.current === 0) setSaving(false)
    }
  }, [notify, updateData])

  const removeReceipt = useCallback((receiptId: string) => {
    const receipt = dataRef.current.receipts.find((row) => row.id === receiptId)
    if (!receipt) return
    updateData((current) => ({ ...current, receipts: current.receipts.filter((row) => row.id !== receiptId) }))
    enqueue(() => repository.deleteReceipt(receipt), () => notify('Receipt removed'))
  }, [enqueue, notify, updateData])

  const receiptLink = useCallback(async (receipt: Receipt) => {
    try {
      return await repository.receiptUrl(receipt)
    } catch (err) {
      const message = messageOf(err, 'Could not open that receipt')
      notify(message, 'error')
      return null
    }
  }, [notify])

  const transfer = useCallback(({ fromId, toId, amount, date, name, notes, scope }: { fromId: string; toId: string; amount: number; date: string; name: string; notes: string; scope: 'business' | 'personal' }) => {
    const entry: Transaction = {
      id: uid(), name: name || 'Account transfer', amount, type: 'transfer', scope,
      categoryId: null, accountId: fromId, toAccountId: toId, paymentMethod: 'Bank Transfer',
      date, merchant: '', notes, source: 'manual', createdAt: new Date().toISOString(),
    }
    updateData((current) => ({ ...current, transactions: [entry, ...current.transactions] }))
    persist([{ kind: 'upsert', entity: 'transactions', rows: [entry] }], 'Transfer recorded')
  }, [notify, persist, updateData])

  const clearDemoData = useCallback(() => {
    const current = dataRef.current
    updateData((previous) => ({
      ...previous,
      demoData: false,
      transactions: previous.transactions.filter((entry) => !entry.isDemo),
      categories: previous.categories.filter((entry) => !entry.isDemo),
      accounts: previous.accounts.filter((entry) => !entry.isDemo),
      budgets: previous.budgets.filter((entry) => !entry.isDemo),
      recurring: previous.recurring.filter((entry) => !entry.isDemo),
    }))
    persist([
      { kind: 'delete', entity: 'transactions', ids: current.transactions.filter((entry) => entry.isDemo).map((entry) => entry.id) },
      { kind: 'delete', entity: 'budgets', ids: current.budgets.filter((entry) => entry.isDemo).map((entry) => entry.id) },
      { kind: 'delete', entity: 'recurring', ids: current.recurring.filter((entry) => entry.isDemo).map((entry) => entry.id) },
      { kind: 'delete', entity: 'accounts', ids: current.accounts.filter((entry) => entry.isDemo).map((entry) => entry.id) },
      { kind: 'delete', entity: 'categories', ids: current.categories.filter((entry) => entry.isDemo).map((entry) => entry.id) },
    ], 'Demo data cleared')
  }, [notify, persist, updateData])

  const replaceAll = useCallback((next: AppData) => {
    updateData(() => next)
    enqueue(() => repository.replace(next), () => notify('Workspace replaced'))
  }, [enqueue, notify, updateData])

  const resetAll = useCallback(() => {
    if (supabaseConfigured) {
      updateData(() => emptyData())
      enqueue(() => repository.clear(), () => notify('Workspace cleared'))
      return
    }
    const seeded = createSeedData()
    updateData(() => seeded)
    enqueue(() => repository.replace(seeded), () => notify('Workspace reset with fresh demo data'))
  }, [enqueue, notify, updateData])

  const updateSettings = useCallback((patch: Partial<Pick<AppData, 'currency' | 'businessName'>>) => {
    updateData((current) => ({ ...current, ...patch }))
    enqueue(() => repository.apply([{ kind: 'settings', patch }]), () => notify('Settings saved'))
  }, [enqueue, notify, updateData])

  const value = useMemo<AppContextValue>(() => ({
    data, loading, saving, error, repositoryName: repository.name,
    user, authReady, signIn, signUp, requestPasswordReset, updatePassword,
    passwordRecovery, clearPasswordRecovery, signOut, reload,
    toasts, notify, dismissToast, confirmation, requestConfirm, closeConfirm,
    transactionForm, openTransactionForm, closeTransactionForm,
    addTransaction, updateTransaction, deleteTransaction, addTransactions,
    addCategory, updateCategory, deleteCategory,
    addAccount, updateAccount, deleteAccount,
    addBudget, updateBudget, deleteBudget,
    addRecurring, updateRecurring, deleteRecurring, toggleRecurring, postRecurring,
    addReceipt, removeReceipt, receiptLink,
    transfer, clearDemoData, resetAll, replaceAll, updateSettings,
  }), [
    data, loading, saving, error, user, authReady, signIn, signUp,
    requestPasswordReset, updatePassword, passwordRecovery, clearPasswordRecovery, signOut, reload,
    toasts, notify, dismissToast, confirmation, requestConfirm, closeConfirm,
    transactionForm, openTransactionForm, closeTransactionForm,
    addTransaction, updateTransaction, deleteTransaction, addTransactions,
    addCategory, updateCategory, deleteCategory,
    addAccount, updateAccount, deleteAccount,
    addBudget, updateBudget, deleteBudget,
    addRecurring, updateRecurring, deleteRecurring, toggleRecurring, postRecurring,
    addReceipt, removeReceipt, receiptLink,
    transfer, clearDemoData, resetAll, replaceAll, updateSettings,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
