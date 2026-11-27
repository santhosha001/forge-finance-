import { useMemo, useState, type FormEvent } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { budgetSpend } from '../lib/selectors'
import { currentMonth, formatMoney, monthKeys } from '../lib/format'
import type { Budget, Scope } from '../types'
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Modal, PageHeader, Select } from '../components/ui'

const blank = (month: string): Omit<Budget, 'id'> => ({ name: '', categoryId: null, scope: 'personal', amount: 0, month, alertThreshold: 80 })

export function BudgetsPage() {
  const { data, addBudget, updateBudget, deleteBudget, requestConfirm } = useApp()
  const [month, setMonth] = useState(currentMonth())
  const [scope, setScope] = useState<Scope | 'all'>('all')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)
  const [form, setForm] = useState(blank(month))
  const [error, setError] = useState('')

  const rows = useMemo(() => data.budgets.filter((b) => b.month === month && (scope === 'all' || b.scope === scope)), [data.budgets, month, scope])
  const enriched = rows.map((b) => ({ budget: b, spent: budgetSpend(b, data.transactions) }))
  const totalBudget = enriched.reduce((s, r) => s + r.budget.amount, 0)
  const totalSpent = enriched.reduce((s, r) => s + r.spent, 0)
  const chartData = enriched.map((r) => ({ name: r.budget.name.length > 14 ? `${r.budget.name.slice(0, 14)}…` : r.budget.name, budget: r.budget.amount, spent: r.spent }))

  const startCreate = () => { setEditing(null); setForm({ ...blank(month), scope: scope === 'all' ? 'personal' : scope }); setError(''); setOpen(true) }
  const startEdit = (b: Budget) => { setEditing(b); setForm({ name: b.name, categoryId: b.categoryId, scope: b.scope, amount: b.amount, month: b.month, alertThreshold: b.alertThreshold }); setError(''); setOpen(true) }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Budget name is required'); return }
    if (!(form.amount > 0)) { setError('Budget amount must be greater than zero'); return }
    const value = { ...form, name: form.name.trim() }
    if (editing) updateBudget(editing.id, value)
    else addBudget(value)
    setOpen(false)
  }

  return (
    <div className="animate-fade">
      <PageHeader title="Budgets" description="Plan monthly spending for business, personal and individual categories." actions={<Button onClick={startCreate}><Plus size={16} /> New budget</Button>} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Select className="w-auto" value={month} onChange={(e) => setMonth(e.target.value)}>{monthKeys(12).reverse().map((m) => <option key={m} value={m}>{m}</option>)}</Select>
        <Select className="w-auto" value={scope} onChange={(e) => setScope(e.target.value as Scope | 'all')}><option value="all">All scopes</option><option value="business">Business</option><option value="personal">Personal</option></Select>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="p-5"><p className="text-xs text-slate-500">Total budgeted</p><p className="mt-1 text-2xl font-semibold tabular-nums">{formatMoney(totalBudget, data.currency)}</p></Card>
        <Card className="p-5"><p className="text-xs text-slate-500">Spent so far</p><p className="mt-1 text-2xl font-semibold tabular-nums text-rose-600">{formatMoney(totalSpent, data.currency)}</p></Card>
        <Card className="p-5"><p className="text-xs text-slate-500">Remaining</p><p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">{formatMoney(totalBudget - totalSpent, data.currency)}</p></Card>
      </div>

      {chartData.length ? (
        <Card className="mb-5 p-5">
          <h3 className="mb-4 font-semibold text-slate-900">Budget vs actual</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} /><YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} /><Tooltip formatter={(v) => formatMoney(Number(v), data.currency)} contentStyle={{ fontSize: 12 }} /><Bar dataKey="budget" name="Budget" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={28} /><Bar dataKey="spent" name="Spent" radius={[4, 4, 0, 0]} maxBarSize={28}>{chartData.map((r, i) => <Cell key={i} fill={r.spent > r.budget ? '#f43f5e' : '#2563eb'} />)}</Bar></BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      ) : null}

      {enriched.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {enriched.map(({ budget: b, spent }) => {
            const pct = b.amount ? Math.round((spent / b.amount) * 100) : 0
            const over = pct > 100
            const alert = pct >= b.alertThreshold
            return (
              <Card key={b.id} className="p-5">
                <div className="flex items-start justify-between">
                  <div><p className="font-semibold text-slate-800">{b.name}</p><p className="mt-0.5 text-xs text-slate-400">{b.month} · {b.scope}</p></div>
                  <div className="flex gap-0.5">
                    <IconButton label={`Edit ${b.name}`} onClick={() => startEdit(b)}><Pencil size={15} /></IconButton>
                    <IconButton label={`Delete ${b.name}`} className="hover:!bg-rose-50 hover:!text-rose-600" onClick={() => requestConfirm(`Delete budget “${b.name}”?`, () => deleteBudget(b.id))}><Trash2 size={15} /></IconButton>
                  </div>
                </div>
                <div className="mt-5 flex items-end justify-between"><div><p className="text-xl font-semibold tabular-nums text-slate-900">{formatMoney(spent, data.currency)}</p><p className="text-xs text-slate-400">of {formatMoney(b.amount, data.currency)}</p></div><Badge tone={over ? 'rose' : alert ? 'amber' : 'green'}>{pct}%</Badge></div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full transition-all ${over ? 'bg-rose-500' : alert ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                <div className="mt-3 flex items-center justify-between text-xs"><span className={over ? 'font-medium text-rose-600' : 'text-slate-500'}>{over ? `${formatMoney(spent - b.amount, data.currency)} over budget` : `${formatMoney(b.amount - spent, data.currency)} remaining`}</span>{alert ? <span className="inline-flex items-center gap-1 font-medium text-amber-600"><AlertTriangle size={12} /> Alert at {b.alertThreshold}%</span> : null}</div>
              </Card>
            )
          })}
        </div>
      ) : <Card><EmptyState icon={<Target size={22} />} title="No budgets for this period" description="Create a monthly budget to track spending against a target." action={<Button onClick={startCreate}><Plus size={14} /> New budget</Button>} /></Card>}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit budget' : 'New budget'} footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="budget-form">{editing ? 'Save changes' : 'Create budget'}</Button></>}>
        <form id="budget-form" onSubmit={submit} className="space-y-4">
          <Field label="Budget name" error={error}><Input autoFocus value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError('') }} placeholder="e.g. Monthly household" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Scope"><Select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as Scope, categoryId: null })}><option value="personal">Personal</option><option value="business">Business</option></Select></Field>
            <Field label="Month"><Input type="month" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} /></Field>
          </div>
          <Field label="Category" hint="Leave blank to budget all categories in this scope"><Select value={form.categoryId ?? ''} onChange={(e) => setForm({ ...form, categoryId: e.target.value || null })}><option value="">All categories</option>{data.categories.filter((c) => c.scope === form.scope && c.type === 'expense').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Monthly amount"><Input type="number" min="1" step="0.01" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></Field>
          <Field label="Alert threshold (%)"><Input type="number" min="1" max="200" value={form.alertThreshold} onChange={(e) => setForm({ ...form, alertThreshold: Number(e.target.value) })} /></Field>
        </form>
      </Modal>
    </div>
  )
}
