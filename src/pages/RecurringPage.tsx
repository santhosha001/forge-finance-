import { useState, type FormEvent } from 'react'
import { CalendarClock, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { formatDate, formatMoney, todayISO } from '../lib/format'
import type { EntryType, Frequency, Recurring, Scope } from '../types'
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Modal, PageHeader, Select, Textarea } from '../components/ui'

const blank = (): Omit<Recurring, 'id'> => ({
  name: '', amount: 0, type: 'expense', scope: 'personal', categoryId: null,
  accountId: '', frequency: 'monthly', startDate: todayISO(), nextRunDate: todayISO(),
  isActive: true, notes: '',
})

export function RecurringPage() {
  const { data, addRecurring, updateRecurring, deleteRecurring, toggleRecurring, postRecurring, requestConfirm } = useApp()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Recurring | null>(null)
  const [form, setForm] = useState(blank())
  const [error, setError] = useState('')

  const startCreate = () => { setEditing(null); setForm({ ...blank(), accountId: data.accounts[0]?.id ?? '' }); setError(''); setOpen(true) }
  const startEdit = (r: Recurring) => { setEditing(r); setForm({ name: r.name, amount: r.amount, type: r.type, scope: r.scope, categoryId: r.categoryId, accountId: r.accountId, frequency: r.frequency, startDate: r.startDate, nextRunDate: r.nextRunDate, isActive: r.isActive, notes: r.notes }); setError(''); setOpen(true) }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Name is required'); return }
    if (!(form.amount > 0)) { setError('Amount must be greater than zero'); return }
    if (!form.accountId) { setError('Select an account'); return }
    if (!form.nextRunDate) { setError('Select the next run date'); return }
    const value = { ...form, name: form.name.trim(), notes: form.notes.trim() }
    if (editing) updateRecurring(editing.id, value)
    else addRecurring(value)
    setOpen(false)
  }

  const categories = data.categories.filter((c) => c.scope === form.scope && c.type === form.type)
  const monthlyIncome = data.recurring.filter((r) => r.isActive && r.type === 'income' && r.frequency === 'monthly').reduce((s, r) => s + r.amount, 0)
  const monthlyExpense = data.recurring.filter((r) => r.isActive && r.type === 'expense' && r.frequency === 'monthly').reduce((s, r) => s + r.amount, 0)

  return (
    <div className="animate-fade">
      <PageHeader title="Recurring transactions" description="Automate regular income and expenses with daily, weekly, monthly or yearly schedules." actions={<Button onClick={startCreate}><Plus size={16} /> New rule</Button>} />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="p-5"><p className="text-xs text-slate-500">Active rules</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.recurring.filter((r) => r.isActive).length}</p></Card>
        <Card className="p-5"><p className="text-xs text-slate-500">Monthly income (monthly rules)</p><p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">{formatMoney(monthlyIncome, data.currency)}</p></Card>
        <Card className="p-5"><p className="text-xs text-slate-500">Monthly expenses (monthly rules)</p><p className="mt-1 text-2xl font-semibold tabular-nums text-rose-600">{formatMoney(monthlyExpense, data.currency)}</p></Card>
      </div>

      {data.recurring.length ? (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500"><th className="px-5 py-3">Name</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Frequency</th><th className="px-5 py-3">Next run</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.recurring.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3"><p className="font-medium text-slate-800">{r.name}</p><p className="text-xs text-slate-400">{data.accounts.find((a) => a.id === r.accountId)?.name ?? '—'}{r.notes ? ` · ${r.notes}` : ''}</p></td>
                  <td className="px-5 py-3"><div className="flex gap-1"><Badge tone={r.type === 'income' ? 'green' : 'rose'}>{r.type}</Badge><Badge tone={r.scope === 'business' ? 'violet' : 'slate'}>{r.scope}</Badge></div></td>
                  <td className="px-5 py-3 font-semibold tabular-nums">{formatMoney(r.amount, data.currency)}</td>
                  <td className="px-5 py-3 capitalize text-slate-600">{r.frequency}</td>
                  <td className="px-5 py-3 text-slate-600">{formatDate(r.nextRunDate)}</td>
                  <td className="px-5 py-3"><button onClick={() => toggleRecurring(r.id)} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${r.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{r.isActive ? 'Active' : 'Paused'}</button></td>
                  <td className="px-5 py-3"><div className="flex justify-end gap-0.5">
                    <IconButton label={`Post ${r.name} now`} title="Post now and advance next run date" onClick={() => requestConfirm(`Post “${r.name}” as a ${r.type} transaction dated ${r.nextRunDate}?`, () => postRecurring(r.id))}><Play size={15} /></IconButton>
                    <IconButton label={`Edit ${r.name}`} onClick={() => startEdit(r)}><Pencil size={15} /></IconButton>
                    <IconButton label={`Delete ${r.name}`} className="hover:!bg-rose-50 hover:!text-rose-600" onClick={() => requestConfirm(`Delete recurring rule “${r.name}”?`, () => deleteRecurring(r.id))}><Trash2 size={15} /></IconButton>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : <Card><EmptyState icon={<CalendarClock size={22} />} title="No recurring rules" description="Add a rule for salary, subscriptions or regular business costs." action={<Button onClick={startCreate}><Plus size={14} /> New rule</Button>} /></Card>}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit recurring rule' : 'New recurring rule'} footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="recurring-form">{editing ? 'Save changes' : 'Create rule'}</Button></>}>
        <form id="recurring-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={error} className="sm:col-span-2"><Input autoFocus value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError('') }} placeholder="e.g. Gym membership" /></Field>
          <Field label="Amount"><Input type="number" min="0.01" step="0.01" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></Field>
          <Field label="Frequency"><Select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as Frequency })}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select></Field>
          <Field label="Type"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as EntryType, categoryId: null })}><option value="expense">Expense</option><option value="income">Income</option></Select></Field>
          <Field label="Scope"><Select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as Scope, categoryId: null })}><option value="personal">Personal</option><option value="business">Business</option></Select></Field>
          <Field label="Category"><Select value={form.categoryId ?? ''} onChange={(e) => setForm({ ...form, categoryId: e.target.value || null })}><option value="">No category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Account"><Select value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}><option value="">Select account</option>{data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Field label="Start date"><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
          <Field label="Next run date"><Input type="date" value={form.nextRunDate} onChange={(e) => setForm({ ...form, nextRunDate: e.target.value })} /></Field>
          <Field label="Status"><Select value={form.isActive ? 'active' : 'paused'} onChange={(e) => setForm({ ...form, isActive: e.target.value === 'active' })}><option value="active">Active</option><option value="paused">Paused</option></Select></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional" /></Field>
        </form>
      </Modal>
    </div>
  )
}
