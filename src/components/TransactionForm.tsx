import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../context/AppDataContext'
import type { Transaction, TransactionType } from '../types'
import { todayISO } from '../lib/format'
import { Button, Field, Input, Modal, Select, Textarea } from './ui'
import { PendingReceipts, ReceiptsField } from './ReceiptsField'

const paymentMethods = ['Bank Transfer', 'UPI', 'Cash', 'Credit Card', 'Debit Card', 'Automatic', 'Pending']

const blank = (): Omit<Transaction, 'id' | 'createdAt'> => ({
  name: '', amount: 0, type: 'expense', scope: 'personal', categoryId: null,
  accountId: '', toAccountId: null, paymentMethod: 'UPI', date: todayISO(),
  notes: '', merchant: '',
})

export function TransactionForm() {
  const { transactionForm, closeTransactionForm, data, addTransaction, updateTransaction, addReceipt } = useApp()
  const [form, setForm] = useState(blank())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [savingFiles, setSavingFiles] = useState(false)

  useEffect(() => {
    if (!transactionForm.open) return
    const source = transactionForm.transaction
    const defaults = transactionForm.defaults ?? {}
    setForm(source ? {
      name: source.name, amount: source.amount, type: source.type, scope: source.scope,
      categoryId: source.categoryId, accountId: source.accountId, toAccountId: source.toAccountId,
      paymentMethod: source.paymentMethod, date: source.date, notes: source.notes, merchant: source.merchant,
    } : { ...blank(), ...defaults, accountId: defaults.accountId ?? data.accounts[0]?.id ?? '' })
    setErrors({})
    setPendingFiles([])
  }, [transactionForm.open, transactionForm.transaction, transactionForm.defaults, data.accounts])

  const categories = data.categories.filter((c) =>
    c.scope === form.scope && c.type === (form.type === 'income' ? 'income' : 'expense'))

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (savingFiles) return
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = 'Enter a transaction name'
    if (!Number.isFinite(form.amount) || form.amount <= 0) next.amount = 'Amount must be greater than zero'
    if (!form.accountId) next.accountId = 'Select an account'
    if (!form.date) next.date = 'Select a date'
    if (form.type === 'transfer' && (!form.toAccountId || form.toAccountId === form.accountId)) next.toAccountId = 'Choose a different destination account'
    if (form.type !== 'transfer' && !form.categoryId) next.categoryId = 'Select a category'
    setErrors(next)
    if (Object.keys(next).length) return

    const entry = {
      ...form,
      name: form.name.trim(),
      merchant: form.merchant.trim(),
      notes: form.notes.trim(),
      categoryId: form.type === 'transfer' ? null : form.categoryId,
      toAccountId: form.type === 'transfer' ? form.toAccountId : null,
    }
    let targetId = transactionForm.transaction?.id
    if (targetId) updateTransaction(targetId, entry)
    else targetId = addTransaction(entry).id

    if (pendingFiles.length) {
      setSavingFiles(true)
      for (const file of pendingFiles) {
        // A rejected file must not block the transaction that is already saved.
        await addReceipt(targetId, file).catch(() => undefined)
      }
      setSavingFiles(false)
    }
    closeTransactionForm()
  }

  return (
    <Modal
      open={transactionForm.open}
      onClose={closeTransactionForm}
      title={transactionForm.transaction ? 'Edit entry' : 'Add entry'}
      subtitle="Changes appear instantly across your ledger, bills and reports."
      width="max-w-2xl"
      footer={<>
        <Button type="button" variant="outline" onClick={closeTransactionForm} disabled={savingFiles}>Cancel</Button>
        <Button type="submit" form="transaction-form" disabled={savingFiles}>
          {savingFiles ? 'Attaching receipts…' : transactionForm.transaction ? 'Save changes' : 'Add entry'}
        </Button>
      </>}
    >
      <form id="transaction-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label={form.type === 'income' ? 'Bill / payment name' : 'Entry name'} error={errors.name} className="sm:col-span-2">
          <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder={form.type === 'income' ? 'e.g. Invoice 042 — April edit' : 'e.g. Adobe Creative Cloud'} autoFocus />
        </Field>
        <Field label="Amount" error={errors.amount}>
          <Input type="number" min="0.01" step="0.01" value={form.amount || ''} onChange={(e) => set('amount', Number(e.target.value))} placeholder="0.00" />
        </Field>
        <Field label="Type">
          <Select value={form.type} onChange={(e) => { const type = e.target.value as TransactionType; setForm((p) => ({ ...p, type, categoryId: null })); setErrors({}) }}>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="transfer">Transfer</option>
          </Select>
        </Field>
        <Field label="Scope">
          <Select value={form.scope} onChange={(e) => { setForm((p) => ({ ...p, scope: e.target.value as 'business' | 'personal', categoryId: null })); setErrors({}) }}>
            <option value="personal">Personal</option>
            <option value="business">Business</option>
          </Select>
        </Field>
        <Field label="Category" error={errors.categoryId}>
          <Select value={form.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value || null)} disabled={form.type === 'transfer'}>
            <option value="">{form.type === 'transfer' ? 'Not applicable for transfers' : 'Select category'}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Account" error={errors.accountId}>
          <Select value={form.accountId} onChange={(e) => set('accountId', e.target.value)}>
            <option value="">Select account</option>
            {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        {form.type === 'transfer' ? (
          <Field label="Transfer to" error={errors.toAccountId}>
            <Select value={form.toAccountId ?? ''} onChange={(e) => set('toAccountId', e.target.value)}>
              <option value="">Select destination</option>
              {data.accounts.filter((a) => a.id !== form.accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
        ) : (
          <Field label="Payment method">
            <Select value={form.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value)}>
              {paymentMethods.map((m) => <option key={m} value={m}>{m}{m === 'Pending' ? (form.type === 'income' ? ' — not yet received' : ' — outstanding') : ''}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Date" error={errors.date}>
          <Input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label={form.type === 'income' ? 'Client' : form.type === 'expense' ? 'Paid to' : 'Merchant / recipient'}>
          <Input value={form.merchant} onChange={(e) => set('merchant', e.target.value)} placeholder={form.type === 'income' ? 'e.g. Meridian Studio' : 'Optional'} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Optional details" />
        </Field>
        {transactionForm.transaction ? (
          <ReceiptsField transactionId={transactionForm.transaction.id} />
        ) : (
          <PendingReceipts files={pendingFiles} onChange={setPendingFiles} />
        )}
        {form.type === 'transfer' ? <p className="sm:col-span-2 rounded-lg bg-stamp-soft px-3 py-2 text-xs text-stamp">Transfers move money between accounts and are excluded from income, expenses, profit and cash flow.</p> : null}
      </form>
    </Modal>
  )
}
