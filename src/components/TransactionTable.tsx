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
    return <EmptyState icon={<ArrowRightLeft size={22} />} title={compact ? 'No transactions yet' : 'No matching transactions'} description={compact ? 'Add a transaction to see it here.' : 'Try adjusting your search or filters, or add a new transaction.'} action={compact ? undefined : <button className="text-sm font-semibold text-blue-600 hover:text-blue-700" onClick={() => openTransactionForm()}>+ Add transaction</button>} />
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
            <th className="px-5 py-3 font-semibold">Date</th>
            <th className="px-5 py-3 font-semibold">Transaction</th>
            <th className="px-5 py-3 font-semibold">Category</th>
            <th className="px-5 py-3 font-semibold">Account</th>
            <th className="px-5 py-3 font-semibold">Type</th>
            <th className="px-5 py-3 text-right font-semibold">Amount</th>
            <th className="px-5 py-3 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((t) => {
            const category = categories.find((c) => c.id === t.categoryId)
            const account = accounts.find((a) => a.id === t.accountId)
            const destination = accounts.find((a) => a.id === t.toAccountId)
            const positive = t.type === 'income'
            const receiptCount = data.receipts.filter((receipt) => receipt.transactionId === t.id).length
            return (
              <tr key={t.id} className="group transition-colors hover:bg-slate-50/70">
                <td className="whitespace-nowrap px-5 py-3 text-slate-500">{formatDate(t.date)}</td>
                <td className="px-5 py-3">
                  <p className="font-medium text-slate-800">{t.name}</p>
                  <p className="text-xs text-slate-400">
                    {t.merchant || (t.type === 'transfer' ? `To ${destination?.name ?? 'account'}` : t.paymentMethod)}
                    {t.isDemo ? ' · demo' : ''}
                    {receiptCount ? ` · ${receiptCount} receipt${receiptCount === 1 ? '' : 's'}` : ''}
                  </p>
                </td>
                <td className="px-5 py-3"><span className="inline-flex items-center gap-1.5 text-slate-600"><span className="h-2 w-2 rounded-full" style={{ background: category?.color ?? '#94a3b8' }} />{category?.name ?? (t.type === 'transfer' ? 'Transfer' : 'Uncategorized')}</span></td>
                <td className="px-5 py-3 text-slate-600">{account?.name ?? '—'}</td>
                <td className="px-5 py-3">
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={positive ? 'green' : t.type === 'expense' ? 'rose' : 'blue'}>{t.type}</Badge>
                    <Badge tone={t.scope === 'business' ? 'violet' : 'slate'}>{t.scope}</Badge>
                  </div>
                </td>
                <td className={`whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums ${positive ? 'text-emerald-600' : t.type === 'expense' ? 'text-slate-800' : 'text-blue-600'}`}>
                  {positive ? '+' : t.type === 'expense' ? '−' : ''}{formatMoney(t.amount, currency)}
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
                    {receiptCount ? (
                      <IconButton label={`Open ${receiptCount} receipt${receiptCount === 1 ? '' : 's'}`} onClick={() => openTransactionForm(t)}><Paperclip size={15} /></IconButton>
                    ) : null}
                    <IconButton label="Edit transaction" onClick={() => openTransactionForm(t)}><Pencil size={15} /></IconButton>
                    <IconButton label="Delete transaction" className="hover:!bg-rose-50 hover:!text-rose-600" onClick={() => requestConfirm(`Delete “${t.name}”? This cannot be undone.`, () => deleteTransaction(t.id))}><Trash2 size={15} /></IconButton>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
