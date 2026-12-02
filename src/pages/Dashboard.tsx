import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TooltipContentProps } from 'recharts'
import { ArrowRight, Paperclip, Plus } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { buildSummary, clientBills, expenseBreakdown, filterTransactions, monthlySeries } from '../lib/selectors'
import { formatDate, formatMoney, getDateRange } from '../lib/format'
import type { DateRange } from '../types'
import type { PageId } from '../components/Layout'
import { DateRangeControl } from '../components/DateRangeControl'
import { AnimatedMoney, Button, Card, cn } from '../components/ui'

const axisStyle = { fontSize: 11, fill: '#7b7266' }
const RULE = '#e4ddd1'

function MoneyStat({ label, value, currency, hint, tone }: { label: string; value: number; currency: string; hint?: string; tone?: 'ink' | 'moss' | 'stamp' }) {
  const hintTone = tone === 'moss' ? 'text-moss' : tone === 'stamp' ? 'text-stamp' : 'text-ink-3'
  return (
    <div className="px-4 py-3.5">
      <p className="text-[11px] text-ink-3">{label}</p>
      <p className="mt-1.5 text-[17px] font-medium tracking-[-0.01em] text-ink"><AnimatedMoney value={value} currency={currency} /></p>
      {hint ? <p className={cn('mt-1 text-[10.5px]', hintTone)}>{hint}</p> : null}
    </div>
  )
}

function periodTitle(range: DateRange): string {
  const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  if (range.preset === 'all') return 'Overview'
  if (range.preset === 'month' || (range.start.slice(0, 7) === range.end.slice(0, 7))) {
    const d = new Date(`${range.end.slice(0, 7)}-01T00:00:00`)
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  }
  if (range.preset === 'lastMonth') {
    const d = new Date(`${range.start}T00:00:00`)
    return `${d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`
  }
  if (range.preset === 'year') return range.start.slice(0, 4)
  return `${fmt(range.start)} – ${fmt(range.end)}`
}

function periodEyebrow(range: DateRange): string {
  if (range.preset === 'all') return 'All time'
  return `${range.start} → ${range.end}`
}

export function Dashboard({ onNavigate }: { onNavigate: (p: PageId) => void }) {
  const { data, loading, openTransactionForm, clearDemoData, requestConfirm } = useApp()
  const [range, setRange] = useState<DateRange>(() => getDateRange('month'))
  const currency = data.currency

  const scoped = useMemo(() => filterTransactions(data.transactions, { start: range.start, end: range.end }), [data.transactions, range])
  const summary = useMemo(() => buildSummary(data, scoped), [data, scoped])
  const allSummary = useMemo(() => buildSummary(data, data.transactions), [data])
  const series = useMemo(() => monthlySeries(data.transactions, 6), [data.transactions])
  const bills = useMemo(() => clientBills(data.transactions), [data.transactions])
  const breakdown = useMemo(() => expenseBreakdown(scoped, data.categories).slice(0, 5), [scoped, data.categories])
  const recent = useMemo(() => filterTransactions(scoped, { sort: 'date_desc' }).slice(0, 5), [scoped])
  const receiptCounts = useMemo(() => {
    const map = new Map<string, number>()
    data.receipts.forEach((r) => map.set(r.transactionId, (map.get(r.transactionId) ?? 0) + 1))
    return map
  }, [data.receipts])

  const tooltip = ({ active, payload, label }: TooltipContentProps) => {
    if (!active || !payload?.length) return null
    return (
      <div className="rounded-md border border-rule-strong bg-sheet px-2.5 py-1.5 text-[11px]">
        <p className="mb-1 font-medium text-ink">{String(label ?? '')}</p>
        {payload.map((p, i) => (
          <p key={i} className="flex items-center gap-1.5 text-ink-2">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
            {String(p.name ?? '')}: <span className="mono font-medium text-ink">{formatMoney(Number(p.value ?? 0), currency)}</span>
          </p>
        ))}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="animate-fade space-y-5">
        <div className="h-8 w-52 animate-pulse rounded bg-ink/[0.08]" />
        <div className="grid grid-cols-2 gap-px rounded-[8px] border border-rule bg-rule lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-[86px] animate-pulse bg-sheet" />)}
        </div>
        <div className="h-72 animate-pulse rounded-[8px] bg-sheet" />
      </div>
    )
  }

  const maxBill = bills[0]?.total ?? 1
  const maxCategory = breakdown[0]?.value ?? 1
  const showBills = bills.length > 0

  return (
    <div className="animate-page">
      <div className="mb-5 flex flex-col gap-4 border-b border-rule pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mono mb-1.5">{periodEyebrow(range)}</p>
          <h1 className="text-[25px] font-medium leading-tight tracking-[-0.015em] text-ink">{periodTitle(range)}</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">What clients owe you, what came in, and what the work cost.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeControl range={range} onChange={setRange} />
          <Button onClick={() => openTransactionForm()}><Plus size={14} /> Add entry</Button>
        </div>
      </div>

      {data.demoData ? (
        <div className="mb-5 flex flex-col gap-3 rounded-[8px] border border-clay/25 bg-clay-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] leading-relaxed text-[#5f4820]"><span className="font-medium">Demo workspace.</span> All sample numbers below are illustrative, not real financial data.</p>
          <Button size="sm" variant="outline" onClick={() => requestConfirm('Remove all demo transactions, categories, accounts, budgets and recurring entries? Your own entries will be kept.', clearDemoData)}>Clear demo data</Button>
        </div>
      ) : null}

      {/* Stat strip — one sheet, hairline dividers, no shadows. */}
      <div className="stagger grid grid-cols-2 divide-x divide-rule divide-y divide-rule overflow-hidden rounded-[8px] border border-rule bg-sheet lg:grid-cols-4 lg:divide-y-0">
        <MoneyStat label="Cash on hand" value={allSummary.cashBalance} currency={currency} hint="Received − paid out" />
        <MoneyStat label="Received in range" value={summary.incomeReceived} currency={currency} hint={`${summary.totalIncome ? formatMoney(summary.totalIncome, currency, true) : '₹0'} billed`} tone="moss" />
        <MoneyStat label="Awaiting from clients" value={allSummary.outstandingPayments} currency={currency} hint={bills.length ? `${bills.length} client${bills.length === 1 ? '' : 's'} · ${bills.reduce((s, b) => s + b.count, 0)} open bills` : 'Nothing outstanding'} tone={allSummary.outstandingPayments > 0 ? 'stamp' : 'ink'} />
        <MoneyStat label="Paid out in range" value={summary.totalExpenses} currency={currency} hint={`${scoped.length} entr${scoped.length === 1 ? 'y' : 'ies'} in range`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.85fr_1fr]">
        {/* Cash flow */}
        <Card className="p-4">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h3 className="text-[12px] font-semibold tracking-[-0.005em] text-ink">Net cash flow</h3>
            <span className="eyebrow mono">Received − paid out · last 6 months</span>
          </div>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={RULE} vertical={false} />
                <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} />
                <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={54} tickFormatter={(v: number) => formatMoney(v, currency, true)} />
                <Tooltip content={tooltip} cursor={{ stroke: RULE }} />
                <Area type="monotone" dataKey="cumulative" name="Net cash flow" stroke="#1f1b16" strokeWidth={1.5} fill="rgba(31,27,22,0.05)" isAnimationActive animationDuration={800} dot={{ r: 2, fill: '#fdfbf7', stroke: '#1f1b16', strokeWidth: 1.2 }} activeDot={{ r: 3.5, fill: '#a8442c', stroke: 'none' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Awaiting payment / where it went */}
        <Card className="p-4">
          {showBills ? (
            <>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h3 className="text-[12px] font-semibold tracking-[-0.005em] text-ink">Awaiting payment</h3>
                <button onClick={() => onNavigate('bills')} className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-stamp hover:underline">
                  Client bills <ArrowRight size={11} />
                </button>
              </div>
              <p className="mono mb-3 text-[13px] font-medium text-ink">{formatMoney(allSummary.outstandingPayments, currency)}</p>
              <div className="stagger space-y-2.5">
                {bills.slice(0, 4).map((b) => (
                  <div key={b.client}>
                    <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                      <span className="min-w-0 truncate text-ink-2">{b.client}</span>
                      <span className="mono shrink-0 text-[11px] text-ink">{formatMoney(b.total, currency, true)}</span>
                    </div>
                    <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-ink/[0.07]">
                      <div className="animate-bar h-full rounded-full bg-stamp" style={{ width: `${Math.max(4, Math.round((b.total / maxBill) * 100))}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-ink-3">{b.count} open bill{b.count === 1 ? '' : 's'} · oldest {b.daysOutstanding} day{b.daysOutstanding === 1 ? '' : 's'}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h3 className="text-[12px] font-semibold tracking-[-0.005em] text-ink">Where it went</h3>
                <span className="eyebrow mono">{formatMoney(summary.totalExpenses, currency, true)}</span>
              </div>
              {breakdown.length ? (
                <div className="stagger space-y-2.5">
                  {breakdown.map((b) => (
                    <div key={b.name}>
                      <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                        <span className="min-w-0 truncate text-ink-2">{b.name}</span>
                        <span className="mono shrink-0 text-[11px] text-ink">{formatMoney(b.value, currency, true)}</span>
                      </div>
                      <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-ink/[0.07]">
                        <div className="animate-bar h-full rounded-full" style={{ width: `${Math.max(4, Math.round((b.value / maxCategory) * 100))}%`, background: b.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-[12px] text-ink-3">No payments out in this range.</p>
              )}
            </>
          )}
        </Card>
      </div>

      {/* Ledger */}
      <Card className="mt-4 overflow-hidden">
        <div className="flex items-baseline justify-between gap-3 border-b border-rule px-4 py-3">
          <h3 className="text-[12px] font-semibold tracking-[-0.005em] text-ink">Recent entries</h3>
          <button onClick={() => onNavigate('transactions')} className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-stamp hover:underline">
            All entries <ArrowRight size={11} />
          </button>
        </div>
        {recent.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="border-b border-rule-strong text-[10px] font-medium text-ink-3">
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Entry</th>
                  <th className="px-4 py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((t, i) => {
                  const category = data.categories.find((c) => c.id === t.categoryId)
                  const receipts = receiptCounts.get(t.id) ?? 0
                  const positive = t.type === 'income'
                  return (
                    <tr
                      key={t.id}
                      onClick={() => openTransactionForm(t)}
                      className="animate-page cursor-pointer border-b border-rule transition-colors hover:bg-ink/[0.025]"
                      style={{ animationDelay: `${i * 40}ms` }}
                    >
                      <td className="mono whitespace-nowrap px-4 py-2.5 text-[10.5px] text-ink-3">{formatDate(t.date).replace(/ \d{4}$/, '')}</td>
                      <td className="px-4 py-2.5">
                        <span className="text-[12.5px] text-ink">{t.name}</span>
                        <span className="text-[10.5px] text-ink-3">{' · '}{t.type === 'transfer' ? 'Transfer' : category?.name ?? 'Uncategorized'}</span>
                        {t.paymentMethod === 'Pending' ? <span className="ml-1.5 rounded-[4px] border border-stamp/25 bg-stamp-soft px-1 py-px text-[9.5px] font-medium text-stamp">awaiting</span> : null}
                        {receipts ? <Paperclip size={10} className="ml-1 inline text-ink-3" /> : null}
                      </td>
                      <td className={cn('mono whitespace-nowrap px-4 py-2.5 text-right text-[12.5px] font-medium', positive ? 'text-moss' : t.type === 'expense' ? 'text-ink' : 'text-ink-2')}>
                        {positive ? '+' : t.type === 'expense' ? '−' : ''}{formatMoney(t.amount, currency)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-4 py-10 text-center">
            <p className="text-[12.5px] text-ink-3">No entries in this range.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => openTransactionForm()}><Plus size={13} /> Add your first entry</Button>
          </div>
        )}
        {/* Stamped total — the ledger's signature. */}
        <div className="flex items-center justify-between border-t border-ink/30 px-4 py-3 [border-bottom:3px_double] [border-bottom-color:rgba(31,27,22,0.45)]">
          <span className="text-[11px] font-medium text-ink-2">Carried forward</span>
          <span className="animate-stamp mono rounded-[3px] border-[1.5px] border-stamp px-2 py-1 text-[12px] font-medium text-stamp">
            {formatMoney(allSummary.cashBalance, currency)}
          </span>
        </div>
      </Card>
    </div>
  )
}

