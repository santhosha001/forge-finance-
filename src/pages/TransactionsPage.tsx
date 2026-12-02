import { useMemo, useState } from 'react'
import { Download, Plus, RotateCcw, Search, SlidersHorizontal, Upload } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { buildSummary, filterTransactions } from '../lib/selectors'
import { csvEscape, formatMoney, todayISO } from '../lib/format'
import type { TransactionFilters } from '../types'
import { TransactionTable } from '../components/TransactionTable'
import { ImportStatementModal } from '../components/ImportStatementModal'
import { Button, Card, Field, Input, PageHeader, Select } from '../components/ui'

const initialFilters: TransactionFilters = { search: '', type: 'all', scope: 'all', categoryId: 'all', accountId: 'all', start: '', end: '', sort: 'date_desc' }

export function TransactionsPage({ mode = 'all' }: { mode?: 'all' | 'income' | 'expense' }) {
  const { data, openTransactionForm, notify } = useApp()
  const [filters, setFilters] = useState<TransactionFilters>({ ...initialFilters, type: mode === 'all' ? 'all' : mode })
  const [visible, setVisible] = useState(12)
  const [importOpen, setImportOpen] = useState(false)

  const set = <K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setVisible(12)
  }

  const rows = useMemo(() => filterTransactions(data.transactions, filters), [data.transactions, filters])
  const totals = useMemo(() => buildSummary(data, filterTransactions(data.transactions, { ...filters, type: mode === 'all' ? 'all' : mode })), [data, filters, mode])
  const dateError = filters.start && filters.end && filters.start > filters.end ? 'Start date must be before end date' : ''
  const title = mode === 'income' ? 'Income ledger' : mode === 'expense' ? 'Expense ledger' : 'Transactions'
  const description = mode === 'income' ? 'All incoming business and personal payments.' : mode === 'expense' ? 'All outgoing business and personal payments.' : 'Search, filter and manage every movement of money.'

  const exportCsv = () => {
    const headers = ['Date', 'Name', 'Type', 'Scope', 'Category', 'Account', 'To account', 'Payment method', 'Merchant', 'Amount', 'Notes']
    const lines = rows.map((t) => [t.date, t.name, t.type, t.scope, data.categories.find((c) => c.id === t.categoryId)?.name ?? '', data.accounts.find((a) => a.id === t.accountId)?.name ?? '', data.accounts.find((a) => a.id === t.toAccountId)?.name ?? '', t.paymentMethod, t.merchant, t.amount, t.notes].map(csvEscape).join(','))
    const blob = new Blob([[headers.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `forge-${mode}-${todayISO()}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
    notify(`Exported ${rows.length} transactions`)
  }

  return (
    <div className="animate-fade">
      <PageHeader title={title} description={description} actions={<>
        <Button variant="outline" onClick={() => setImportOpen(true)}><Upload size={15} /> Import statement</Button>
        <Button variant="outline" onClick={exportCsv} disabled={!rows.length}><Download size={15} /> Export CSV</Button>
        <Button onClick={() => openTransactionForm(undefined, { type: mode === 'expense' ? 'expense' : 'income', scope: 'personal' })}><Plus size={16} /> Add {mode === 'all' ? 'transaction' : mode}</Button>
      </>} />

      <ImportStatementModal open={importOpen} onClose={() => setImportOpen(false)} />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs text-slate-500">Matching income</p><p className="mt-1 text-xl font-semibold text-emerald-600 tabular-nums">{formatMoney(totals.totalIncome, data.currency)}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Matching expenses</p><p className="mt-1 text-xl font-semibold text-rose-600 tabular-nums">{formatMoney(totals.totalExpenses, data.currency)}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Matching entries</p><p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">{rows.length}</p></Card>
      </div>

      <Card className="mb-5 p-4">
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400"><SlidersHorizontal size={14} /> Filters</div>
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Field label="Search" className="md:col-span-1">
            <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><Input className="pl-9" placeholder="Name, merchant, notes" value={filters.search} onChange={(e) => set('search', e.target.value)} /></div>
          </Field>
          <Field label="Type"><Select value={filters.type} disabled={mode !== 'all'} onChange={(e) => set('type', e.target.value as TransactionFilters['type'])}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></Select></Field>
          <Field label="Scope"><Select value={filters.scope} onChange={(e) => set('scope', e.target.value as TransactionFilters['scope'])}><option value="all">Business & personal</option><option value="business">Business</option><option value="personal">Personal</option></Select></Field>
          <Field label="Category"><Select value={filters.categoryId} onChange={(e) => set('categoryId', e.target.value)}><option value="all">All categories</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.scope === 'business' ? 'B' : 'P'} · {c.name}</option>)}</Select></Field>
          <Field label="Account"><Select value={filters.accountId} onChange={(e) => set('accountId', e.target.value)}><option value="all">All accounts</option>{data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Field label="Sort by"><Select value={filters.sort} onChange={(e) => set('sort', e.target.value as TransactionFilters['sort'])}><option value="date_desc">Newest first</option><option value="date_asc">Oldest first</option><option value="amount_desc">Highest amount</option><option value="amount_asc">Lowest amount</option><option value="name_asc">Name A–Z</option></Select></Field>
          <Field label="From date"><Input type="date" value={filters.start} onChange={(e) => set('start', e.target.value)} /></Field>
          <Field label="To date" error={dateError}><Input type="date" value={filters.end} onChange={(e) => set('end', e.target.value)} /></Field>
          <div className="flex items-end pb-2"><Button variant="ghost" onClick={() => { setFilters({ ...initialFilters, type: mode === 'all' ? 'all' : mode }); setVisible(12) }}><RotateCcw size={14} /> Reset</Button></div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="font-semibold text-slate-900">{dateError ? 'Invalid date range' : `${rows.length} transaction${rows.length === 1 ? '' : 's'}`}</h3>
          {rows.length > visible ? <button className="text-xs font-semibold text-blue-600 hover:text-blue-700" onClick={() => setVisible((v) => v + 12)}>Show more</button> : null}
        </div>
        {dateError ? <div className="px-5 py-10 text-center text-sm text-rose-600">{dateError}</div> : <TransactionTable rows={rows.slice(0, visible)} categories={data.categories} accounts={data.accounts} currency={data.currency} />}
      </Card>
    </div>
  )
}
