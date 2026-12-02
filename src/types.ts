export type Scope = 'business' | 'personal'
export type TransactionType = 'income' | 'expense' | 'transfer'
export type EntryType = 'income' | 'expense'
export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly'
export type AccountType = 'cash' | 'bank' | 'upi' | 'credit_card' | 'savings'
export type RangePreset = 'today' | 'week' | 'month' | 'lastMonth' | 'year' | 'custom' | 'all'
export type TransactionSource = 'manual' | 'recurring' | 'import'

export interface Category {
  id: string
  name: string
  type: EntryType
  scope: Scope
  color: string
  icon: string
  isDemo?: boolean
}

export interface Account {
  id: string
  name: string
  type: AccountType
  scope: Scope | 'both'
  openingBalance: number
  description: string
  isDemo?: boolean
}

export interface Transaction {
  id: string
  name: string
  amount: number
  type: TransactionType
  scope: Scope
  categoryId: string | null
  accountId: string
  toAccountId: string | null
  paymentMethod: string
  date: string
  notes: string
  merchant: string
  source?: TransactionSource
  /** Bank reference used to make statement imports idempotent. */
  externalId?: string | null
  isDemo?: boolean
  createdAt: string
  updatedAt?: string
}

export interface Receipt {
  id: string
  transactionId: string
  storagePath: string
  fileName: string
  mimeType: string
  sizeBytes: number
  createdAt: string
}

export interface Budget {
  id: string
  name: string
  categoryId: string | null
  scope: Scope
  amount: number
  month: string
  alertThreshold: number
  isDemo?: boolean
}

export interface Recurring {
  id: string
  name: string
  amount: number
  type: EntryType
  scope: Scope
  categoryId: string | null
  accountId: string
  frequency: Frequency
  startDate: string
  nextRunDate: string
  isActive: boolean
  notes: string
  isDemo?: boolean
}

export interface AppData {
  version: number
  transactions: Transaction[]
  categories: Category[]
  accounts: Account[]
  budgets: Budget[]
  recurring: Recurring[]
  receipts: Receipt[]
  demoData: boolean
  currency: string
  businessName: string
}

export interface DateRange {
  preset: RangePreset
  start: string
  end: string
}

export interface TransactionFilters {
  search?: string
  type?: TransactionType | 'all'
  scope?: Scope | 'all'
  categoryId?: string | 'all'
  accountId?: string | 'all'
  start?: string
  end?: string
  sort?: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc' | 'name_asc'
}

export interface Summary {
  totalBalance: number
  totalIncome: number
  totalExpenses: number
  netSavings: number
  businessBalance: number
  personalBalance: number
  businessIncome: number
  businessExpenses: number
  personalIncome: number
  personalExpenses: number
  businessProfit: number
  outstandingPayments: number
  /** Income excluding pending client bills. */
  incomeReceived: number
  /** Opening balances + received income − expenses. */
  cashBalance: number
}
