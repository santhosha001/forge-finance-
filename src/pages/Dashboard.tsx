import { useMemo, useState } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { TooltipContentProps } from 'recharts'
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, PiggyBank, Plus, ReceiptText, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { buildSummary, expenseBreakdown, filterTransactions, monthlySeries } from '../lib/selectors'
import { formatMoney, getDateRange } from '../lib/format'
import type { DateRange } from '../types'
import type { PageId } from '../components/Layout'
import { DateRangeControl } from '../components/DateRangeControl'
import { TransactionTable } from '../components/TransactionTable'
import { Button, Card, PageHeader } from '../components/ui'

function StatCard({ label, value, icon: Icon, tone, hint }: { label: string; value: string; icon: typeof Wallet; tone: 'blue' | 'green' | 'rose' | 'slate' | 'violet' | 'amber'; hint?: string }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-600', green: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600', slate: 'bg-slate-100 text-slate-700',
    violet: 'bg-violet-50 text-violet-600', amber: 'bg-amber-50 text-amber-600',
  }
  return (
    <Card className="p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
          {hint ? <p className="mt-1 text-[11px] text-slate-400">{hint}</p> : null}
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={19} /></div>
      </div>
    </Card>
  )
}

const axisStyle = { fontSize: 11, fill: '#94a3b8' }

export function Dashboard({ onNavigate }: { onNavigate: (p: PageId) => void }) {
  const { data, loading, openTransactionForm, clearDemoData, requestConfirm } = useApp()
  const [range, setRange] = useState<DateRange>(() => getDateRange('month'))
  const currency = data.currency

  const scoped = useMemo(() => filterTransactions(data.transactions, { start: range.start, end: range.end }), [data.transactions, range])
  const summary = useMemo(() => buildSummary(data, scoped), [data, scoped])
  const series = useMemo(() => monthlySeries(scoped, 6), [scoped])
  const breakdown = useMemo(() => expenseBreakdown(scoped, data.categories).slice(0, 7), [scoped, data.categories])
  const recent = useMemo(() => filterTransactions(scoped, { sort: 'date_desc' }).slice(0, 6), [scoped])

  const tooltip = ({ active, payload, label }: TooltipContentProps) => {
    if (!active || !payload?.length) return null
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
        <p className="mb-1 font-semibold text-slate-700">{String(label ?? '')}</p>
        {payload.map((p, i) => <p key={i} className="flex items-center gap-2 text-slate-600"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{String(p.name ?? '')}: <span className="font-semibold">{formatMoney(Number(p.value ?? 0), currency)}</span></p>)}
      </div>
    )
  }

  if (loading) return <div className="animate-fade space-y-6"><div className="h-8 w-48 animate-pulse rounded bg-slate-200" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />)}</div></div>

  return (
    <div className="animate-fade">
      <PageHeader title="Financial overview" description="A single view of your business and personal money." actions={<>
        <DateRangeControl range={range} onChange={setRange} />
        <Button onClick={() => openTransactionForm()}><Plus size={16} /> Quick Add</Button>
      </>} />

      {data.demoData ? (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-amber-900"><span className="font-semibold">Demo workspace.</span> All sample numbers below are illustrative, not real financial data. Add your own entries or clear the sample data.</div>
          <Button size="sm" variant="outline" onClick={() => requestConfirm('Remove all demo transactions, categories, accounts, budgets and recurring entries? Your own entries will be kept.', clearDemoData)}>Clear demo data</Button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total balance" value={formatMoney(summary.totalBalance, currency)} icon={Wallet} tone="blue" hint="Opening balances + net activity" />
        <StatCard label="Total income" value={formatMoney(summary.totalIncome, currency)} icon={TrendingUp} tone="green" hint="Selected date range" />
        <StatCard label="Total expenses" value={formatMoney(summary.totalExpenses, currency)} icon={TrendingDown} tone="rose" hint="Selected date range" />
        <StatCard label="Net savings" value={formatMoney(summary.netSavings, currency)} icon={PiggyBank} tone="violet" hint="Income − expenses" />
        <StatCard label="Business balance" value={formatMoney(summary.businessBalance, currency)} icon={BriefcaseBusiness} tone="amber" hint={data.businessName} />
        <StatCard label="Personal balance" value={formatMoney(summary.personalBalance, currency)} icon={ReceiptText} tone="slate" hint="Personal accounts + activity" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between"><div><h3 className="font-semibold text-slate-900">Income vs Expenses</h3><p className="text-xs text-slate-500">Last 6 months</p></div><span className="text-xs text-slate-400">Monthly</span></div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} barGap={4}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} /><YAxis tick={axisStyle} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, currency, true)} /><Tooltip content={tooltip} cursor={{ fill: '#f1f5f9' }} /><Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="income" name="Income" fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={22} /><Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={22} /></BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <div className="mb-4"><h3 className="font-semibold text-slate-900">Cash Flow</h3><p className="text-xs text-slate-500">Cumulative net movement over 6 months</p></div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}><defs><linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={0.25} /><stop offset="100%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} /><YAxis tick={axisStyle} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, currency, true)} /><Tooltip content={tooltip} /><Area type="monotone" dataKey="cumulative" name="Cumulative cash" stroke="#2563eb" strokeWidth={2} fill="url(#cashFill)" /></AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <div className="mb-4"><h3 className="font-semibold text-slate-900">Expense Categories</h3><p className="text-xs text-slate-500">Where your spending goes</p></div>
          <div className="h-64">
            {breakdown.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={breakdown} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={2} stroke="none">{breakdown.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip content={tooltip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} /></PieChart>
              </ResponsiveContainer>
            ) : <div className="flex h-full items-center justify-center text-sm text-slate-400">No expenses in this range</div>}
          </div>
        </Card>
        <Card className="p-5">
          <div className="mb-4"><h3 className="font-semibold text-slate-900">Monthly Spending Trends</h3><p className="text-xs text-slate-500">Business vs personal expenses</p></div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} /><YAxis tick={axisStyle} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, currency, true)} /><Tooltip content={tooltip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} /><Line type="monotone" dataKey="personalExpenses" name="Personal" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} /><Line type="monotone" dataKey="businessProfit" name="Business profit" stroke="#0ea5e9" strokeWidth={2} dot={{ r: 3 }} /></LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div><h3 className="font-semibold text-slate-900">Recent transactions</h3><p className="text-xs text-slate-500">Latest activity in the selected range</p></div>
          <button onClick={() => onNavigate('transactions')} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700">View all <ArrowRight size={14} /></button>
        </div>
        <TransactionTable rows={recent} categories={data.categories} accounts={data.accounts} currency={currency} compact />
        {!recent.length ? <div className="border-t border-slate-100 px-5 py-4 text-center"><Button variant="outline" size="sm" onClick={() => openTransactionForm()}><ArrowUpRight size={14} /> Add your first transaction</Button></div> : null}
      </Card>
    </div>
  )
}
