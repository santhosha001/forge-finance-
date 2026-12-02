import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TooltipContentProps } from 'recharts'
import { Download, FileSpreadsheet } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { buildSummary, expenseBreakdown, filterTransactions, monthlySeries } from '../lib/selectors'
import { csvEscape, formatMoney, getDateRange, monthsBetween, todayISO } from '../lib/format'
import type { DateRange } from '../types'
import { DateRangeControl } from '../components/DateRangeControl'
import { AnimatedMoney, Button, Card, PageHeader } from '../components/ui'

const axis = { fontSize: 11, fill: '#7b7266' }
const RULE = '#e4ddd1'
const MOSS = '#4a6b4f'
const STAMP = '#a8442c'
const INK = '#1f1b16'

function topClients(transactions: ReturnType<typeof filterTransactions>, count: number) {
  const map = new Map<string, number>()
  transactions.forEach((t) => {
    if (t.scope !== 'business' || t.type !== 'income' || t.paymentMethod === 'Pending') return
    const key = t.merchant.trim() || t.name.trim() || 'Unnamed'
    map.set(key, (map.get(key) ?? 0) + t.amount)
  })
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, count).map(([name, value]) => ({ name, value }))
}

export function ReportsPage() {
  const { data, notify } = useApp()
  const [range, setRange] = useState<DateRange>(() => getDateRange('year'))
  const scoped = useMemo(() => filterTransactions(data.transactions, { start: range.start, end: range.end }), [data.transactions, range])
  const summary = useMemo(() => buildSummary(data, scoped), [data, scoped])
  const months = range.preset === 'all' ? undefined : monthsBetween(range.start, range.end)
  const series = useMemo(() => monthlySeries(scoped, months?.length || 12, undefined, months), [scoped, months?.length])
  const breakdown = useMemo(() => expenseBreakdown(scoped, data.categories), [scoped, data.categories])
  const clients = useMemo(() => topClients(scoped, 8), [scoped])

  const tooltip = ({ active, payload, label }: TooltipContentProps) => {
    if (!active || !payload?.length) return null
    return (
      <div className="rounded-md border border-rule-strong bg-sheet px-2.5 py-1.5 text-[11px]">
        <p className="mb-1 font-medium text-ink">{String(label ?? '')}</p>
        {payload.map((p, i) => <p key={i} className="flex items-center gap-1.5 text-ink-2"><span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />{String(p.name ?? '')}: <b className="mono text-ink">{formatMoney(Number(p.value ?? 0), data.currency)}</b></p>)}
      </div>
    )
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
    ['Total income', String(summary.totalIncome)], ['Received', String(summary.incomeReceived)],
    ['Total expenses', String(summary.totalExpenses)], ['Net', String(summary.netSavings)],
    ['Business profit', String(summary.businessProfit)],
    ['Business income', String(summary.businessIncome)], ['Business expenses', String(summary.businessExpenses)],
    ['Personal income', String(summary.personalIncome)], ['Personal expenses', String(summary.personalExpenses)],
    ['Outstanding payments', String(summary.outstandingPayments)], [],
    ['Month', 'Income', 'Received', 'Expenses', 'Net savings', 'Business profit', 'Personal expenses', 'Cumulative net cash flow'],
    ...series.map((s) => [s.month, String(s.income), String(s.received), String(s.expenses), String(s.net), String(s.businessProfit), String(s.personalExpenses), String(s.cumulative)]),
    [], ['Category', 'Amount'], ...breakdown.map((b) => [b.name, String(b.value)]),
  ])

  const exportTransactions = () => download(`forge-report-transactions-${todayISO()}.csv`, [
    ['Date', 'Name', 'Type', 'Scope', 'Category', 'Account', 'Amount', 'Client / paid to', 'Payment', 'Notes'],
    ...scoped.map((t) => [t.date, t.name, t.type, t.scope, data.categories.find((c) => c.id === t.categoryId)?.name ?? '', data.accounts.find((a) => a.id === t.accountId)?.name ?? '', String(t.amount), t.merchant, t.paymentMethod, t.notes]),
  ])

  return (
    <div className="animate-page">
      <PageHeader
        title="Reports"
        eyebrow="Analysis"
        description="What clients billed, what they paid, and where the money went."
        actions={<>
          <DateRangeControl range={range} onChange={setRange} />
          <Button variant="outline" onClick={exportTransactions} disabled={!scoped.length}><Download size={14} /> Entries</Button>
          <Button onClick={exportReport}><FileSpreadsheet size={14} /> Export report</Button>
        </>}
      />

      <div className="stagger mb-4 grid grid-cols-2 divide-x divide-rule divide-y divide-rule overflow-hidden rounded-[8px] border border-rule bg-sheet lg:grid-cols-4 lg:divide-y-0">
        <Cardless label="Received" value={summary.incomeReceived} hint="from clients & others" currency={data.currency} />
        <Cardless label="Billed" value={summary.totalIncome} hint={`${formatMoney(summary.outstandingPayments, data.currency, true)} awaiting`} currency={data.currency} />
        <Cardless label="Paid out" value={summary.totalExpenses} hint="expenses in range" currency={data.currency} />
        <Cardless label="Net cash" value={summary.incomeReceived - summary.totalExpenses} hint="received − paid out" currency={data.currency} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-4">
          <div className="mb-3"><h3 className="text-[12px] font-semibold text-ink">Payments in vs out</h3><p className="text-[10.5px] text-ink-3">Per month · received basis</p></div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} barGap={3}>
                <CartesianGrid stroke={RULE} vertical={false} />
                <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
                <YAxis tick={axis} tickLine={false} axisLine={false} width={54} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} />
                <Tooltip content={tooltip} cursor={{ fill: 'rgba(31,27,22,0.04)' }} />
                <Bar dataKey="received" name="Received" fill={MOSS} radius={[2, 2, 0, 0]} maxBarSize={18} animationDuration={700} />
                <Bar dataKey="expenses" name="Paid out" fill={STAMP} radius={[2, 2, 0, 0]} maxBarSize={18} animationDuration={700} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3"><h3 className="text-[12px] font-semibold text-ink">Cash position</h3><p className="text-[10.5px] text-ink-3">Cumulative, received − paid out</p></div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid stroke={RULE} vertical={false} />
                <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
                <YAxis tick={axis} tickLine={false} axisLine={false} width={54} tickFormatter={(v: number) => formatMoney(v, data.currency, true)} />
                <Tooltip content={tooltip} cursor={{ fill: 'rgba(31,27,22,0.04)' }} />
                <Bar dataKey="cumulative" name="Cumulative cash" fill={INK} radius={[2, 2, 0, 0]} maxBarSize={18} animationDuration={700} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Where it went — ranked bars, not a pie */}
        <Card className="p-4">
          <div className="mb-3"><h3 className="text-[12px] font-semibold text-ink">Where it went</h3><p className="text-[10.5px] text-ink-3">Expense categories, ranked</p></div>
          {breakdown.length ? (
            <div className="space-y-2.5">
              {breakdown.slice(0, 8).map((b) => {
                const max = breakdown[0]?.value ?? 1
                return (
                  <div key={b.name}>
                    <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                      <span className="min-w-0 truncate text-ink-2">{b.name}</span>
                      <span className="mono shrink-0 text-[11px] text-ink">{formatMoney(b.value, data.currency)}</span>
                    </div>
                    <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-ink/[0.07]"><div className="animate-bar h-full rounded-full bg-stamp" style={{ width: `${Math.max(3, Math.round((b.value / max) * 100))}%` }} /></div>
                  </div>
                )
              })}
            </div>
          ) : <p className="py-10 text-center text-[12px] text-ink-3">No expenses in this period</p>}
        </Card>

        {/* Top clients */}
        <Card className="p-4">
          <div className="mb-3"><h3 className="text-[12px] font-semibold text-ink">Top clients</h3><p className="text-[10.5px] text-ink-3">Payments received, ranked</p></div>
          {clients.length ? (
            <div className="space-y-2.5">
              {clients.map((c) => {
                const max = clients[0]?.value ?? 1
                return (
                  <div key={c.name}>
                    <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                      <span className="min-w-0 truncate text-ink-2">{c.name}</span>
                      <span className="mono shrink-0 text-[11px] text-ink">{formatMoney(c.value, data.currency)}</span>
                    </div>
                    <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-ink/[0.07]"><div className="animate-bar h-full rounded-full bg-moss" style={{ width: `${Math.max(3, Math.round((c.value / max) * 100))}%` }} /></div>
                  </div>
                )
              })}
            </div>
          ) : <p className="py-10 text-center text-[12px] text-ink-3">No payments received in this period</p>}
        </Card>
      </div>
    </div>
  )
}

function Cardless({ label, value, hint, currency }: { label: string; value: number; hint?: string; currency: string }) {
  return (
    <div className="px-4 py-3.5">
      <p className="text-[11px] text-ink-3">{label}</p>
      <p className="mt-1.5 text-[17px] font-medium tracking-[-0.01em] text-ink"><AnimatedMoney value={value} currency={currency} /></p>
      {hint ? <p className="mt-1 text-[10.5px] text-ink-3">{hint}</p> : null}
    </div>
  )
}
