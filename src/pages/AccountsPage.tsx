import { useMemo, useState, type FormEvent } from 'react'
import { ArrowLeftRight, Banknote, CreditCard, Landmark, Pencil, Plus, Smartphone, Trash2, Wallet } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { accountBalance } from '../lib/selectors'
import { formatMoney, todayISO } from '../lib/format'
import type { Account, AccountType, Scope } from '../types'
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Modal, PageHeader, Select, Textarea } from '../components/ui'

const typeIcons = { cash: Banknote, bank: Landmark, upi: Smartphone, credit_card: CreditCard, savings: Wallet }
const blank = (): Omit<Account, 'id'> => ({ name: '', type: 'bank', scope: 'personal', openingBalance: 0, description: '' })

export function AccountsPage() {
  const { data, addAccount, updateAccount, deleteAccount, transfer, requestConfirm } = useApp()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [form, setForm] = useState(blank())
  const [error, setError] = useState('')
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferForm, setTransferForm] = useState({ fromId: '', toId: '', amount: 0, date: todayISO(), name: '', notes: '', scope: 'personal' as Scope })
  const [transferError, setTransferError] = useState('')

  const balances = useMemo(() => new Map(data.accounts.map((a) => [a.id, accountBalance(a, data.transactions)])), [data.accounts, data.transactions])
  const total = [...balances.values()].reduce((sum, v) => sum + v, 0)

  const startCreate = () => { setEditing(null); setForm(blank()); setError(''); setFormOpen(true) }
  const startEdit = (a: Account) => { setEditing(a); setForm({ name: a.name, type: a.type, scope: a.scope, openingBalance: a.openingBalance, description: a.description }); setError(''); setFormOpen(true) }

  const submitAccount = (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Account name is required'); return }
    if (!Number.isFinite(form.openingBalance)) { setError('Enter a valid opening balance'); return }
    const value = { ...form, name: form.name.trim(), description: form.description.trim() }
    if (editing) updateAccount(editing.id, value)
    else addAccount(value)
    setFormOpen(false)
  }

  const openTransfer = () => {
    setTransferForm({ fromId: data.accounts[0]?.id ?? '', toId: data.accounts[1]?.id ?? '', amount: 0, date: todayISO(), name: '', notes: '', scope: data.accounts[0]?.scope === 'business' ? 'business' : 'personal' })
    setTransferError('')
    setTransferOpen(true)
  }

  const submitTransfer = (e: FormEvent) => {
    e.preventDefault()
    if (!transferForm.fromId || !transferForm.toId) { setTransferError('Select both accounts'); return }
    if (transferForm.fromId === transferForm.toId) { setTransferError('Source and destination must be different'); return }
    if (!(transferForm.amount > 0)) { setTransferError('Amount must be greater than zero'); return }
    if (!transferForm.date) { setTransferError('Select a date'); return }
    transfer({ ...transferForm, name: transferForm.name.trim() || 'Account transfer' })
    setTransferOpen(false)
  }

  return (
    <div className="animate-fade">
      <PageHeader title="Accounts" description="Track cash, banks, UPI, cards and savings in one place." actions={<>
        <Button variant="outline" onClick={openTransfer} disabled={data.accounts.length < 2}><ArrowLeftRight size={16} /> Transfer</Button>
        <Button onClick={startCreate}><Plus size={16} /> New account</Button>
      </>} />
      <Card className="mb-5 flex items-center justify-between p-5"><div><p className="text-xs text-slate-500">Balance across all accounts</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{formatMoney(total, data.currency)}</p></div><Badge tone="blue">{data.accounts.length} accounts</Badge></Card>

      {data.accounts.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.accounts.map((a) => {
            const Icon = typeIcons[a.type]
            const balance = balances.get(a.id) ?? 0
            return (
              <Card key={a.id} className="p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${a.scope === 'business' ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-blue-600'}`}><Icon size={19} /></div>
                    <div><p className="font-semibold text-slate-800">{a.name}</p><p className="text-xs capitalize text-slate-400">{a.type.replace('_', ' ')}</p></div>
                  </div>
                  <div className="flex gap-0.5">
                    <IconButton label={`Edit ${a.name}`} onClick={() => startEdit(a)}><Pencil size={15} /></IconButton>
                    <IconButton label={`Delete ${a.name}`} className="hover:!bg-rose-50 hover:!text-rose-600" onClick={() => requestConfirm(`Delete account “${a.name}”? Its transactions will also be removed.`, () => deleteAccount(a.id))}><Trash2 size={15} /></IconButton>
                  </div>
                </div>
                <p className={`mt-5 text-2xl font-semibold tabular-nums ${balance < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{formatMoney(balance, data.currency)}</p>
                <p className="mt-1 text-xs text-slate-400">Opening {formatMoney(a.openingBalance, data.currency)}</p>
                {a.description ? <p className="mt-3 line-clamp-2 text-xs text-slate-500">{a.description}</p> : null}
                <div className="mt-4 flex gap-2"><Badge tone={a.scope === 'business' ? 'violet' : 'slate'}>{a.scope}</Badge>{a.isDemo ? <Badge>demo</Badge> : null}</div>
              </Card>
            )
          })}
        </div>
      ) : <Card><EmptyState icon={<Wallet size={22} />} title="No accounts yet" description="Create an account to start tracking balances." action={<Button onClick={startCreate}><Plus size={14} /> New account</Button>} /></Card>}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit account' : 'New account'} footer={<><Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" form="account-form">{editing ? 'Save changes' : 'Create account'}</Button></>}>
        <form id="account-form" onSubmit={submitAccount} className="space-y-4">
          <Field label="Account name" error={error}><Input autoFocus value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError('') }} placeholder="e.g. HDFC Business Account" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Account type"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AccountType })}><option value="cash">Cash</option><option value="bank">Bank Account</option><option value="upi">UPI</option><option value="credit_card">Credit Card</option><option value="savings">Savings Account</option></Select></Field>
            <Field label="Scope"><Select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as Scope | 'both' })}><option value="personal">Personal</option><option value="business">Business</option><option value="both">Shared</option></Select></Field>
          </div>
          <Field label="Opening balance"><Input type="number" step="0.01" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: Number(e.target.value) })} /></Field>
          <Field label="Description"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional" /></Field>
        </form>
      </Modal>

      <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title="Transfer between accounts" subtitle="Transfers never count as income or expense." footer={<><Button variant="outline" onClick={() => setTransferOpen(false)}>Cancel</Button><Button type="submit" form="transfer-form">Record transfer</Button></>}>
        <form id="transfer-form" onSubmit={submitTransfer} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="From"><Select value={transferForm.fromId} onChange={(e) => setTransferForm({ ...transferForm, fromId: e.target.value })}>{data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
            <Field label="To"><Select value={transferForm.toId} onChange={(e) => setTransferForm({ ...transferForm, toId: e.target.value })}>{data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Amount" error={transferError && !transferForm.amount ? transferError : ''}><Input type="number" min="0.01" step="0.01" value={transferForm.amount || ''} onChange={(e) => setTransferForm({ ...transferForm, amount: Number(e.target.value) })} /></Field>
            <Field label="Date"><Input type="date" value={transferForm.date} onChange={(e) => setTransferForm({ ...transferForm, date: e.target.value })} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Scope"><Select value={transferForm.scope} onChange={(e) => setTransferForm({ ...transferForm, scope: e.target.value as Scope })}><option value="personal">Personal</option><option value="business">Business</option></Select></Field>
            <Field label="Reference"><Input value={transferForm.name} onChange={(e) => setTransferForm({ ...transferForm, name: e.target.value })} placeholder="Optional" /></Field>
          </div>
          {transferError ? <p className="text-xs text-rose-600">{transferError}</p> : null}
          <Field label="Notes"><Textarea value={transferForm.notes} onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })} placeholder="Optional" /></Field>
        </form>
      </Modal>
    </div>
  )
}
