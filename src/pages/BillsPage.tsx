import { useMemo, useState, type ReactNode } from 'react'
import { Check, Download, Plus } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { clientBills, outstandingBills } from '../lib/selectors'
import { csvEscape, formatDate, formatMoney, todayISO } from '../lib/format'
import { AnimatedMoney, Badge, Button, Card, EmptyState, IconButton, PageHeader, cn } from '../components/ui'

type BillFilter = 'all' | 'overdue'

export function BillsPage() {
  const { data, updateTransaction, openTransactionForm, requestConfirm, notify } = useApp()
  const currency = data.currency
  const [filter, setFilter] = useState<BillFilter>('all')

  const bills = useMemo(() => outstandingBills(data.transactions), [data.transactions])
  const grouped = useMemo(() => clientBills(data.transactions), [data.transactions])
  const received = useMemo(() =>
    data.transactions
      .filter((t) => t.scope === 'business' && t.type === 'income' && t.paymentMethod !== 'Pending' && !/pending|outstanding/i.test(t.notes))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6),
  [data.transactions])

  const month = todayISO().slice(0, 7)
  const receivedThisMonth = data.transactions
    .filter((t) => t.scope === 'business' && t.type === 'income' && t.paymentMethod !== 'Pending' && !/pending|outstanding/i.test(t.notes) && t.date.startsWith(month))
    .reduce((s, t) => s + t.amount, 0)

  const outstanding = bills.reduce((s, t) => s + t.amount, 0)
  const overdue = bills.filter((t) => daysSince(t.date) > 15)
  const overdueTotal = overdue.reduce((s, t) => s + t.amount, 0)

  const visible = filter === 'overdue' ? overdue : bills

  const recordPayment = (t: (typeof bills)[number]) => {
    const { id, createdAt, ...rest } = t
    updateTransaction(id, { ...rest, paymentMethod: 'Bank Transfer' })
    notify(`Payment recorded for ${t.merchant.trim() || t.name}`)
  }

  const addBill = () => openTransactionForm(undefined, { type: 'income', scope: 'business', paymentMethod: 'Pending' })

  const exportBills = () => {
    const rows = [
      ['Client', 'Bill', 'Dated', 'Days outstanding', 'Amount'],
      ...bills.map((t) => [t.merchant || t.name, t.name, t.date, String(daysSince(t.date)), String(t.amount)]),
    ]
    const blob = new Blob([rows.map((r) => r.map(csvEscape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `forge-bills-${todayISO()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    notify(`Exported ${bills.length} bills`)
  }

  return (
    <div className="animate-page">
      <PageHeader
        title="Client bills"
        description="What clients owe you, and what has landed. Outstanding bills are income marked Pending; recording a payment clears it."
        eyebrow="Accounts receivable"
        actions={<>
          <Button variant="outline" size="sm" onClick={exportBills} disabled={!bills.length}><Download size={14} /> Export</Button>
          <Button size="sm" onClick={addBill}><Plus size={14} /> Add bill</Button>
        </>}
      />

      {/* Summary strip */}
      <div className="stagger mb-4 grid grid-cols-2 divide-x divide-rule divide-y divide-rule overflow-hidden rounded-[8px] border border-rule bg-sheet sm:grid-cols-4 sm:divide-y-0">
        <Sum label="Outstanding" value={<AnimatedMoney value={outstanding} currency={currency} />} hint={`${bills.length} open bill${bills.length === 1 ? '' : 's'}`} tone="stamp" />
        <Sum label="Overdue (15+ days)" value={<AnimatedMoney value={overdueTotal} currency={currency} />} hint={`${overdue.length} bill${overdue.length === 1 ? '' : 's'}`} tone={overdueTotal > 0 ? 'stamp' : 'ink'} />
        <Sum label="Received this month" value={<AnimatedMoney value={receivedThisMonth} currency={currency} />} hint={month} tone="moss" />
        <Sum label="Clients owed" value={grouped.length} hint={`${grouped.reduce((s, g) => s + g.count, 0)} bills`} />
      </div>

      {/* By client */}
      {grouped.length ? (
        <Card className="mb-4 p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="text-[12px] font-semibold text-ink">By client</h3>
            <span className="eyebrow mono">{grouped.length}</span>
          </div>
          <div className="stagger grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {grouped.map((g) => (
              <div key={g.client} className="rounded-md border border-rule bg-paper/50 px-3 py-2.5 transition-colors hover:border-ink/25">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-[12.5px] font-medium text-ink">{g.client}</span>
                  <span className="mono text-[12.5px] font-medium text-ink">{formatMoney(g.total, currency)}</span>
                </div>
                <p className="mt-0.5 text-[10.5px] text-ink-3">{g.count} open bill{g.count === 1 ? '' : 's'} · oldest {formatDate(g.oldest)} ({g.daysOutstanding}d)</p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Outstanding table */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3">
          <div className="flex items-center gap-3">
            <h3 className="text-[12px] font-semibold text-ink">Outstanding bills</h3>
            <span className="eyebrow mono">{visible.length}</span>
          </div>
          <div className="flex items-center gap-1 rounded-md border border-rule p-0.5">
            {(['all', 'overdue'] as BillFilter[]).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={cn('rounded px-2 py-1 text-[11px] font-medium transition-colors', filter === f ? 'bg-ink text-paper' : 'text-ink-3 hover:text-ink')}>
                {f === 'all' ? 'All' : 'Overdue'}
              </button>
            ))}
          </div>
        </div>

        {visible.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-rule-strong text-[10px] font-medium text-ink-3">
                  <th className="px-4 py-2 font-medium">Client</th>
                  <th className="px-4 py-2 font-medium">Bill</th>
                  <th className="px-4 py-2 font-medium">Dated</th>
                  <th className="px-4 py-2 font-medium">Outstanding for</th>
                  <th className="px-4 py-2 text-right font-medium">Amount</th>
                  <th className="px-4 py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t, i) => {
                  const days = daysSince(t.date)
                  const late = days > 15
                  return (
                    <tr key={t.id} className="animate-page border-b border-rule transition-colors hover:bg-ink/[0.025]" style={{ animationDelay: `${i * 35}ms` }}>
                      <td className="px-4 py-2.5 text-[12.5px] font-medium text-ink">{t.merchant.trim() || '—'}</td>
                      <td className="px-4 py-2.5 text-[12.5px] text-ink-2">{t.name}</td>
                      <td className="mono whitespace-nowrap px-4 py-2.5 text-[10.5px] text-ink-3">{formatDate(t.date)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-[11px]">
                        {late ? <Badge tone="rose">{days} days · overdue</Badge> : <span className="text-ink-3">{days} day{days === 1 ? '' : 's'}</span>}
                      </td>
                      <td className="mono whitespace-nowrap px-4 py-2.5 text-right text-[12.5px] font-medium text-ink">{formatMoney(t.amount, currency)}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="outline" size="sm" onClick={() => requestConfirm(`Mark ${formatMoney(t.amount, currency)} from ${t.merchant.trim() || t.name} as received? It clears from outstanding.`, () => recordPayment(t))}>
                            <Check size={13} /> Record payment
                          </Button>
                          <IconButton label="Edit bill" onClick={() => openTransactionForm(t)}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<Check size={20} />}
            title={filter === 'overdue' ? 'Nothing overdue' : 'No outstanding bills'}
            description={filter === 'overdue' ? 'No client is 15+ days past due. Nice work.' : 'Add a bill as income marked Pending, or record payment against one.'}
            action={filter === 'all' ? <Button size="sm" onClick={addBill}><Plus size={13} /> Add bill</Button> : undefined}
          />
        )}
      </Card>

      {/* Received */}
      {received.length ? (
        <Card className="mt-4 overflow-hidden">
          <div className="border-b border-rule px-4 py-3">
            <h3 className="text-[12px] font-semibold text-ink">Recently received</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <tbody>
                {received.map((t) => (
                  <tr key={t.id} className="border-b border-rule last:border-b-0">
                    <td className="mono whitespace-nowrap px-4 py-2.5 text-[10.5px] text-ink-3">{formatDate(t.date)}</td>
                    <td className="px-4 py-2.5 text-[12.5px] text-ink">{t.merchant.trim() || t.name}</td>
                    <td className="px-4 py-2.5 text-[11.5px] text-ink-3">{t.name}</td>
                    <td className="mono whitespace-nowrap px-4 py-2.5 text-right text-[12.5px] font-medium text-moss">+{formatMoney(t.amount, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  )
}

function daysSince(date: string): number {
  const d = new Date(`${date}T00:00:00`)
  if (Number.isNaN(d.getTime())) return 0
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return Math.max(0, Math.floor((today.getTime() - d.getTime()) / 86_400_000))
}

function Sum({ label, value, hint, tone = 'ink' }: { label: string; value: ReactNode; hint?: string; tone?: 'ink' | 'moss' | 'stamp' }) {
  return (
    <div className="px-4 py-3.5">
      <p className="text-[11px] text-ink-3">{label}</p>
      <p className={cn('mt-1.5 text-[17px] font-medium tracking-[-0.01em]', tone === 'moss' ? 'text-moss' : tone === 'stamp' ? 'text-stamp' : 'text-ink')}>{value}</p>
      {hint ? <p className="mt-1 text-[10.5px] text-ink-3">{hint}</p> : null}
    </div>
  )
}
