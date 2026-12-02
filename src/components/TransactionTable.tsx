import { ArrowRightLeft, Paperclip, Pencil, Trash2 } from 'lucide-react'
import type { Account, Category, Transaction } from '../types'
import { formatDate, formatMoney } from '../lib/format'
import { useApp } from '../context/AppDataContext'
import { Badge, EmptyState, IconButton } from './ui'

export function TransactionTable({ rows, categories, accounts, currency = 'INR', compact = false }: {
  rows: Transaction[]; categories: Category[]; accounts: Account[]; currency?: string; compact?: boolean
}) {
  const { data, openTransactionForm, requestConfirm, deleteTransaction } = useApp()

  if (!rows.length) {
    return (
      <EmptyState
        icon={<ArrowRightLeft size={20} />}
        title={compact ? 'No entries yet' : 'No matching entries'}
        description={compact ? 'Add an entry to see it here.' : 'Try adjusting your search or filters, or add a new entry.'}
        action={compact ? undefined : <button className="text-[12.5px] font-medium text-stamp hover:underline" onClick={() => openTransactionForm()}>+ Add entry</button>}
      />
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${compact ? 'min-w-[480px]' : 'min-w-[760px]'} text-left`}>
        <thead>
          <tr className="border-b border-rule-strong text-[10px] font-medium text-ink-3">
            <th className="px-4 py-2 font-medium">Date</th>
            <th className="px-4 py-2 font-medium">Entry</th>
            {!compact ? <th className="px-4 py-2 font-medium">Category</th> : null}
            {!compact ? <th className="px-4 py-2 font-medium">Account</th> : null}
            {!compact ? <th className="px-4 py-2 font-medium">Type</th> : null}
            <th className="px-4 py-2 text-right font-medium">Amount</th>
            {!compact ? <th className="px-4 py-2 text-right font-medium">Actions</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((t, i) => {
            const category = categories.find((c) => c.id === t.categoryId)
            const account = accounts.find((a) => a.id === t.accountId)
            const destination = accounts.find((a) => a.id === t.toAccountId)
            const positive = t.type === 'income'
            const receiptCount = data.receipts.filter((receipt) => receipt.transactionId === t.id).length
            const outstanding = t.paymentMethod === 'Pending'
            return (
              <tr key={t.id} className="animate-page group border-b border-rule transition-colors hover:bg-ink/[0.025]" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
                <td className="mono whitespace-nowrap px-4 py-2.5 text-[10.5px] text-ink-3">{formatDate(t.date).replace(/ \d{4}$/, '')}</td>
                <td className="px-4 py-2.5">
                  <p className="text-[12.5px] font-medium text-ink">{t.name}</p>
                  <p className="text-[10.5px] text-ink-3">
                    {t.merchant || (t.type === 'transfer' ? `To ${destination?.name ?? 'account'}` : t.paymentMethod)}
                    {t.isDemo ? ' · demo' : ''}
                    {receiptCount ? ` · ${receiptCount} receipt${receiptCount === 1 ? '' : 's'}` : ''}
                    {outstanding ? <span className="ml-1.5 rounded-[4px] border border-stamp/25 bg-stamp-soft px-1 py-px text-[9.5px] font-medium text-stamp">awaiting</span> : null}
                  </p>
                </td>
                {!compact ? (
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-2">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: category?.color ?? '#7b7266' }} />
                      {category?.name ?? (t.type === 'transfer' ? 'Transfer' : 'Uncategorized')}
                    </span>
                  </td>
                ) : null}
                {!compact ? <td className="px-4 py-2.5 text-[12px] text-ink-2">{account?.name ?? '—'}</td> : null}
                {!compact ? (
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={positive ? 'green' : t.type === 'expense' ? 'slate' : 'blue'}>{t.type}</Badge>
                      <Badge tone={t.scope === 'business' ? 'violet' : 'slate'}>{t.scope}</Badge>
                    </div>
                  </td>
                ) : null}
                <td className={`mono whitespace-nowrap px-4 py-2.5 text-right text-[12.5px] font-medium ${positive ? 'text-moss' : t.type === 'expense' ? 'text-ink' : 'text-ink-2'}`}>
                  {positive ? '+' : t.type === 'expense' ? '−' : ''}{formatMoney(t.amount, currency)}
                </td>
                {!compact ? (
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-0.5 opacity-50 transition-opacity group-hover:opacity-100">
                      {receiptCount ? (
                        <IconButton label={`Open ${receiptCount} receipt${receiptCount === 1 ? '' : 's'}`} onClick={() => openTransactionForm(t)}><Paperclip size={14} /></IconButton>
                      ) : null}
                      <IconButton label="Edit entry" onClick={() => openTransactionForm(t)}><Pencil size={14} /></IconButton>
                      <IconButton label="Delete entry" className="hover:!bg-stamp-soft hover:!text-stamp" onClick={() => requestConfirm(`Delete “${t.name}”? This cannot be undone.`, () => deleteTransaction(t.id))}><Trash2 size={14} /></IconButton>
                    </div>
                  </td>
                ) : null}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
