import type { Account, AppData, Budget, Category, Recurring, Summary, Transaction, TransactionFilters } from '../types'
import { currentMonth, monthKeys } from './format'

export function inRange(date: string, start?: string, end?: string): boolean {
  const value = date.slice(0, 10)
  if (start && value < start) return false
  if (end && value > end) return false
  return true
}

export function filterTransactions(transactions: Transaction[], filters: TransactionFilters = {}): Transaction[] {
  const { search = '', type = 'all', scope = 'all', categoryId = 'all', accountId = 'all', start, end, sort = 'date_desc' } = filters
  const needle = search.trim().toLowerCase()
  const rows = transactions.filter((t) => {
    if (type !== 'all' && t.type !== type) return false
    if (scope !== 'all' && t.scope !== scope) return false
    if (categoryId !== 'all' && t.categoryId !== categoryId) return false
    if (accountId !== 'all' && t.accountId !== accountId && t.toAccountId !== accountId) return false
    if (!inRange(t.date, start, end)) return false
    if (needle) {
      const haystack = [t.name, t.merchant, t.notes, t.paymentMethod].join(' ').toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  })
  return rows.sort((a, b) => {
    switch (sort) {
      case 'date_asc': return a.date.localeCompare(b.date)
      case 'amount_desc': return b.amount - a.amount
      case 'amount_asc': return a.amount - b.amount
      case 'name_asc': return a.name.localeCompare(b.name)
      default: return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    }
  })
}

export function accountBalance(account: Account, transactions: Transaction[]): number {
  let balance = account.openingBalance
  transactions.forEach((t) => {
    if (t.accountId === account.id) {
      balance += t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : -t.amount
    }
    if (t.toAccountId === account.id && t.type === 'transfer') balance += t.amount
  })
  return balance
}

/** Income that has been billed but not received yet, in either scope. */
export function isPendingIncome(t: Transaction): boolean {
  return t.type === 'income' && (t.paymentMethod === 'Pending' || /pending|outstanding/i.test(t.notes))
}

/** Business income awaiting payment from a client. */
export function isOutstandingIncome(t: Transaction): boolean {
  return t.scope === 'business' && isPendingIncome(t)
}

export function buildSummary(data: AppData, transactions: Transaction[]): Summary {
  let totalIncome = 0
  let totalExpenses = 0
  let businessIncome = 0
  let businessExpenses = 0
  let personalIncome = 0
  let personalExpenses = 0
  let businessOutstanding = 0
  let personalOutstanding = 0

  transactions.forEach((t) => {
    if (t.type === 'transfer') return
    const business = t.scope === 'business'
    if (t.type === 'income') {
      totalIncome += t.amount
      if (business) businessIncome += t.amount
      else personalIncome += t.amount
      if (isPendingIncome(t)) {
        if (business) businessOutstanding += t.amount
        else personalOutstanding += t.amount
      }
    } else {
      totalExpenses += t.amount
      if (business) businessExpenses += t.amount
      else personalExpenses += t.amount
    }
  })

  const opening = data.accounts.reduce((sum, a) => sum + a.openingBalance, 0)
  const businessOpening = data.accounts.filter((a) => a.scope === 'business').reduce((sum, a) => sum + a.openingBalance, 0)
  const personalOpening = data.accounts.filter((a) => a.scope === 'personal').reduce((sum, a) => sum + a.openingBalance, 0)

  // Cash balances only count income that has actually been received.
  const outstandingPayments = businessOutstanding
  const incomeReceived = totalIncome - businessOutstanding - personalOutstanding
  const businessIncomeReceived = businessIncome - businessOutstanding
  const personalIncomeReceived = personalIncome - personalOutstanding

  return {
    totalBalance: opening + incomeReceived - totalExpenses,
    totalIncome,
    totalExpenses,
    netSavings: totalIncome - totalExpenses,
    businessBalance: businessOpening + businessIncomeReceived - businessExpenses,
    personalBalance: personalOpening + personalIncomeReceived - personalExpenses,
    businessIncome,
    businessExpenses,
    personalIncome,
    personalExpenses,
    businessProfit: businessIncome - businessExpenses,
    outstandingPayments,
    incomeReceived,
    cashBalance: opening + incomeReceived - totalExpenses,
  }
}

export interface ClientBill {
  client: string
  total: number
  count: number
  oldest: string
  daysOutstanding: number
  bills: Transaction[]
}

/** Outstanding client invoices, grouped by client, biggest first. */
export function clientBills(transactions: Transaction[]): ClientBill[] {
  const map = new Map<string, ClientBill>()
  transactions.forEach((t) => {
    if (!isOutstandingIncome(t)) return
    const client = (t.merchant.trim() || t.name.trim() || 'Unnamed client')
    const key = client.toLowerCase()
    const entry = map.get(key) ?? { client, total: 0, count: 0, oldest: t.date, daysOutstanding: 0, bills: [] }
    entry.total += t.amount
    entry.count += 1
    if (t.date < entry.oldest) entry.oldest = t.date
    entry.bills.push(t)
    map.set(key, entry)
  })

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const list = [...map.values()]
  list.forEach((entry) => {
    entry.daysOutstanding = Math.max(0, Math.floor((today.getTime() - parseLocalDate(entry.oldest).getTime()) / 86_400_000))
    entry.bills.sort((a, b) => a.date.localeCompare(b.date))
  })
  return list.sort((a, b) => b.total - a.total)
}

/** Individual outstanding bills, oldest first — the order you chase payment in. */
export function outstandingBills(transactions: Transaction[]): Transaction[] {
  return transactions.filter(isOutstandingIncome).sort((a, b) => a.date.localeCompare(b.date))
}

export interface MonthPoint {
  month: string
  label: string
  income: number
  expenses: number
  net: number
  businessProfit: number
  personalExpenses: number
  cumulative: number
  received: number
}

export function monthlySeries(transactions: Transaction[], count = 6, endMonth = currentMonth(), monthList?: string[]): MonthPoint[] {
  const keys = monthList ?? monthKeys(count, endMonth)
  let cumulative = 0
  return keys.map((month) => {
    let income = 0
    let expenses = 0
    let received = 0
    let businessIncome = 0
    let businessExpenses = 0
    let personalExpenses = 0
    transactions.forEach((t) => {
      if (t.type === 'transfer' || !t.date.startsWith(month)) return
      if (t.type === 'income') {
        income += t.amount
        if (!isPendingIncome(t)) received += t.amount
        if (t.scope === 'business') businessIncome += t.amount
      } else {
        expenses += t.amount
        if (t.scope === 'business') businessExpenses += t.amount
        else personalExpenses += t.amount
      }
    })
    const net = income - expenses
    // Cash flow tracks money actually received, not billed-but-unpaid invoices.
    cumulative += received - expenses
    return {
      month,
      label: new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
      income,
      expenses,
      net,
      businessProfit: businessIncome - businessExpenses,
      personalExpenses,
      cumulative,
      received,
    }
  })
}

export function expenseBreakdown(transactions: Transaction[], categories: Category[], scope?: 'business' | 'personal') {
  const map = new Map<string, { name: string; value: number; color: string }>()
  transactions.forEach((t) => {
    if (t.type !== 'expense') return
    if (scope && t.scope !== scope) return
    const category = categories.find((c) => c.id === t.categoryId)
    const key = category?.id ?? 'uncategorized'
    const entry = map.get(key) ?? { name: category?.name ?? 'Uncategorized', value: 0, color: category?.color ?? '#94a3b8' }
    entry.value += t.amount
    map.set(key, entry)
  })
  return [...map.values()].sort((a, b) => b.value - a.value)
}

export function budgetSpend(budget: Budget, transactions: Transaction[]): number {
  return transactions.reduce((sum, t) => {
    if (t.type !== 'expense' || t.scope !== budget.scope || !t.date.startsWith(budget.month)) return sum
    if (budget.categoryId && t.categoryId !== budget.categoryId) return sum
    return sum + t.amount
  }, 0)
}

const pad = (value: number) => String(value).padStart(2, '0')

/** Format a Date as YYYY-MM-DD in local time, without the UTC shift. */
export function localDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Parse a YYYY-MM-DD string as local midnight. */
export function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

export function advanceRecurring(recurring: Recurring, from?: string): string {
  const base = from ? parseLocalDate(from) : new Date()
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  switch (recurring.frequency) {
    case 'daily':
      date.setDate(date.getDate() + 1)
      break
    case 'weekly':
      date.setDate(date.getDate() + 7)
      break
    case 'monthly':
    case 'yearly': {
      // Clamp to the last day of the target month instead of overflowing into the next one.
      const day = date.getDate()
      const target = new Date(date.getFullYear(), date.getMonth() + (recurring.frequency === 'yearly' ? 12 : 1), 1)
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
      target.setDate(Math.min(day, lastDay))
      return localDateString(target)
    }
  }
  return localDateString(date)
}
