import { useMemo, useState, type ReactNode } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { TooltipContentProps } from 'recharts'
import { Download, FileSpreadsheet } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { buildSummary, expenseBreakdown, filterTransactions, monthlySeries } from '../lib/selectors'
import { csvEscape, formatMoney, getDateRange, monthsBetween, todayISO } from '../lib/format'
import type { DateRange } from '../types'
import { DateRangeControl } from '../components/DateRangeControl'
import { Button, Card, PageHeader } from '../components/ui'

const axis = { fontSize: 11, fill: '#94a3b8' }

export function ReportsPage() {
  const { data, notify } = useApp()
  const [range, setRange] = useState<DateRange>(() => getDateRange('year'))
  const scoped = useMemo(() => filterTransactions(data.transactions, { start: range.start, end: range.end }), [data.transactions, range])
  const summary = useMemo(() => buildSummary(data, scoped), [data, scoped])
  const months = range.preset === 'all' ? undefined : monthsBetween(range.start, range.end)
  const series = useMemo(() => monthlySeries(scoped, months?.length || 12, undefined, months), [scoped, months?.length])
  const breakdown = useMemo(() => expenseBreakdown(scoped, data.categories), [scoped, data.categories])

  const tooltip = ({ active, payload, label }: TooltipContentProps) => {
    if (!active || !payload?.length) return null
    return <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"><p className="mb-1 font-semibold text-slate-700">{String(label ?? '')}</p>{payload.map((p, i) => <p key={i} className="flex items-center gap-2 text-slate-600"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{String(p.name ?? '')}: <b>{formatMoney(Number(p.value ?? 0), data.currency)}</b></p>)}</div>
  }

  const download = (filename: string, rows: string[][]) => {
    const blob = new Blob([rows.map((r) => r.map(csvEscape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    notify('Report exported')
  }

  const exportReport = () => download(`forge-report-${todayISO()}.csv`, [
    ['Forge Finance report'], ['Period', range.start, range.end], [],
    ['Metric', 'Amount'],
    ['Total income', String(summary.totalIncome)], ['Total expenses', String(summary.totalExpenses)],
    ['Net savings', String(summary.netSavings)], ['Business profit', String(summary.businessProfit)],
    ['Business income', String(summary.businessIncome)], ['Business expenses', String(summary.businessExpenses)],
    ['Personal income', String(summary.personalIncome)], ['Personal expenses', String(summary.personalExpenses)],
    ['Outstanding payments', String(summary.outstandingPayments)], [],
    ['Month', 'Income', 'Expenses', 'Net savings', 'Business profit', 'Personal expenses', 'Cumulative cash'],
    ...series.map((s) => [s.month, String(s.income), String(s.expenses), String(s.net), String(s.businessProfit), String(s.personalExpenses), String(s.cumulative)]),
    [], ['Category', 'Amount'], ...breakdown.map((b) => [b.name, String(b.value)]),
  ])

  const exportTransactions = () => download(`forge-report-transactions-${todayISO()}.csv`, [
    ['Date', 'Name', 'Type', 'Scope', 'Category', 'Account', 'Amount', 'Merchant', 'Notes'],
    ...scoped.map((t) => [t.date, t.name, t.type, t.scope, data.categories.find((c) => c.id === t.categoryId)?.name ?? '', data.accounts.find((a) => a.id === t.accountId)?.name ?? '', String(t.amount), t.merchant, t.notes]),
  ])

  const chartCard = (title: string, subtitle: string, children: ReactNode) => (
    <Card className="p-5"><h3 className="font-semibold text-slate-900">{title}</h3><p className="mb-4 text-xs text-slate-500">{subtitle}</p><div className="h-60">{children}</div></Card>
  )

  return (
    <div className="animate-fade">
      <PageHeader title="Reports & Analytics" description="Analyse performance across both sides of your financial life." actions={<>
        <DateRangeControl range={range} onChange={setRange} />
        <Button variant="outline" onClick={exportTransactions} disabled={!scoped.length}><Download size={15} /> Entries</Button>
        <Button onClick={exportReport}><FileSpreadsheet size={15} /> Export report</Button>
      </>} />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5"><p className="text-xs text-slate-500">Net savings</p><p className="mt-1 text-xl font-semibold tabular-nums text-emerald-600">{formatMoney(summary.netSavings, data.currency)}</p></Card>
        <Card className="p-5"><p className="text-xs text-slate-500">Business profit</p><p className="mt-1 text-xl font-semibold tabular-nums">{formatMoney(summary.businessProfit, data.currency)}</p></Card>
        <Card className="p-5"><p className="text-xs text-slate-500">Personal expenses</p><p className="mt-1 text-xl font-semibold tabular-nums text-rose-600">{formatMoney(summary.personalExpenses, data.currency)}</p></Card>
        <Card className="p-5"><p className="text-xs text-slate-500">Outstanding payments</p><p className="mt-1 text-xl font-semibold tabular-nums text-amber-600">{formatMoney(summary.outstandingPayments, data.currency)}</p></Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {chartCard('Monthly income', 'Income received per month', <ResponsiveContainer width="100%" height="100%"><BarChart data={series}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} /><Tooltip content={tooltip} /><Bar dataKey="income" name="Income" fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={26} /></BarChart></ResponsiveContainer>)}
        {chartCard('Monthly expenses', 'Expenses paid per month', <ResponsiveContainer width="100%" height="100%"><BarChart data={series}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} /><Tooltip content={tooltip} /><Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={26} /></BarChart></ResponsiveContainer>)}
        {chartCard('Net savings', 'Income minus expenses', <ResponsiveContainer width="100%" height="100%"><LineChart data={series}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} /><Tooltip content={tooltip} /><Line type="monotone" dataKey="net" name="Net savings" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} /></LineChart></ResponsiveContainer>)}
        {chartCard('Business profit', 'Business income minus business expenses', <ResponsiveContainer width="100%" height="100%"><LineChart data={series}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} /><Tooltip content={tooltip} /><Line type="monotone" dataKey="businessProfit" name="Business profit" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} /></LineChart></ResponsiveContainer>)}
        {chartCard('Cash flow', 'Cumulative net cash position', <ResponsiveContainer width="100%" height="100%"><AreaChart data={series}><defs><linearGradient id="reportFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={0.3} /><stop offset="100%" stopColor="#2563eb" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} /><Tooltip content={tooltip} /><Area type="monotone" dataKey="cumulative" name="Cash flow" stroke="#2563eb" strokeWidth={2} fill="url(#reportFill)" /></AreaChart></ResponsiveContainer>)}
        {chartCard('Personal expenses', 'Personal spending over time', <ResponsiveContainer width="100%" height="100%"><AreaChart data={series}><defs><linearGradient id="personalFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f97316" stopOpacity={0.28} /><stop offset="100%" stopColor="#f97316" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} /><Tooltip content={tooltip} /><Area type="monotone" dataKey="personalExpenses" name="Personal expenses" stroke="#f97316" strokeWidth={2} fill="url(#personalFill)" /></AreaChart></ResponsiveContainer>)}
        {chartCard('Category breakdown', 'Expenses grouped by category', breakdown.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={breakdown.slice(0, 8)} dataKey="value" nameKey="name" innerRadius={50} outerRadius={82} paddingAngle={2} stroke="none">{breakdown.slice(0, 8).map((b) => <Cell key={b.name} fill={b.color} />)}</Pie><Tooltip content={tooltip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 10 }} /></PieChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-sm text-slate-400">No expenses in this period</div>)}
        {chartCard('Income & spending trends', 'Side-by-side comparison', <ResponsiveContainer width="100%" height="100%"><LineChart data={series}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} /><Tooltip content={tooltip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 10 }} /><Line type="monotone" dataKey="income" name="Income" stroke="#22c55e" strokeWidth={2} dot={false} /><Line type="monotone" dataKey="expenses" name="Expenses" stroke="#f43f5e" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer>)}
      </div>
    </div>
  )
}
