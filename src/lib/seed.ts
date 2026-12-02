import type { Account, AppData, Budget, Category, Recurring, Scope, Transaction } from '../types'
import { currentMonth, monthKeys, uid } from './format'

const businessExpense = [
  ['Software & Subscriptions', 'Software', '#6366f1'],
  ['Equipment & Hardware', 'Laptop', '#0ea5e9'],
  ['Employee Salaries', 'Users', '#14b8a6'],
  ['Freelancers', 'UserRound', '#f59e0b'],
  ['Production Expenses', 'Clapperboard', '#ec4899'],
  ['Advertising & Marketing', 'Megaphone', '#8b5cf6'],
  ['Travel & Fuel', 'Plane', '#f97316'],
  ['Client Expenses', 'Handshake', '#22c55e'],
  ['Office Expenses', 'Building2', '#64748b'],
  ['Miscellaneous', 'Shapes', '#a855f7'],
] as const

const businessIncome = [
  ['Social Media Management', 'Share2', '#3b82f6'],
  ['Video Editing', 'Video', '#8b5cf6'],
  ['Content Production', 'PenLine', '#ec4899'],
  ['Digital Marketing', 'Target', '#0ea5e9'],
  ['Advertising Services', 'Megaphone', '#f59e0b'],
  ['Website Development', 'Code2', '#14b8a6'],
  ['Other Services', 'Sparkles', '#64748b'],
] as const

const personalExpense = [
  ['Groceries', 'ShoppingCart', '#22c55e'],
  ['Food & Snacks', 'Coffee', '#f97316'],
  ['Petrol & Transport', 'Car', '#0ea5e9'],
  ['Gym', 'Dumbbell', '#6366f1'],
  ['Diet & Food', 'Salad', '#84cc16'],
  ['Shopping', 'ShoppingBag', '#ec4899'],
  ['Personal Subscriptions', 'Repeat2', '#8b5cf6'],
  ['Entertainment', 'Clapperboard', '#f43f5e'],
  ['Bills', 'ReceiptText', '#64748b'],
  ['Miscellaneous', 'Shapes', '#a855f7'],
] as const

const personalIncome = [
  ['Salary', 'Wallet', '#3b82f6'],
  ['Freelance', 'Laptop', '#14b8a6'],
  ['Investments', 'TrendingUp', '#22c55e'],
  ['Other Income', 'Sparkles', '#64748b'],
] as const

function buildCategories(): Category[] {
  const rows: Category[] = [
    ...businessExpense.map(([name, icon, color]) => ({ id: uid(), name, icon, color, type: 'expense' as const, scope: 'business' as const, isDemo: true })),
    ...businessIncome.map(([name, icon, color]) => ({ id: uid(), name, icon, color, type: 'income' as const, scope: 'business' as const, isDemo: true })),
    ...personalExpense.map(([name, icon, color]) => ({ id: uid(), name, icon, color, type: 'expense' as const, scope: 'personal' as const, isDemo: true })),
    ...personalIncome.map(([name, icon, color]) => ({ id: uid(), name, icon, color, type: 'income' as const, scope: 'personal' as const, isDemo: true })),
  ]
  return rows
}

function buildAccounts(): Account[] {
  return [
    { id: uid(), name: 'Forge Business Bank', type: 'bank', scope: 'business', openingBalance: 180000, description: 'Primary business current account', isDemo: true },
    { id: uid(), name: 'Business Cash', type: 'cash', scope: 'business', openingBalance: 12000, description: 'Petty cash for business expenses', isDemo: true },
    { id: uid(), name: 'Personal Bank', type: 'bank', scope: 'personal', openingBalance: 95000, description: 'Salary and personal bills', isDemo: true },
    { id: uid(), name: 'UPI Wallet', type: 'upi', scope: 'personal', openingBalance: 5000, description: 'Everyday UPI payments', isDemo: true },
    { id: uid(), name: 'Credit Card', type: 'credit_card', scope: 'personal', openingBalance: 0, description: 'Rewards credit card', isDemo: true },
    { id: uid(), name: 'Savings Account', type: 'savings', scope: 'personal', openingBalance: 240000, description: 'Long term savings', isDemo: true },
  ]
}

export function createSeedData(): AppData {
  const categories = buildCategories()
  const accounts = buildAccounts()
  const transactions: Transaction[] = []
  const months = monthKeys(6)

  const add = (
    name: string,
    amount: number,
    type: Transaction['type'],
    scope: Scope,
    categoryName: string,
    accountName: string,
    date: string,
    merchant = '',
    notes = '',
  ) => {
    const category = categories.find((c) => c.name === categoryName && c.scope === scope && c.type === (type === 'income' ? 'income' : 'expense'))
    const account = accounts.find((a) => a.name === accountName)!
    transactions.push({
      id: uid(),
      name,
      amount,
      type,
      scope,
      categoryId: category?.id ?? null,
      accountId: account.id,
      toAccountId: null,
      paymentMethod: account.type === 'upi' ? 'UPI' : account.type === 'cash' ? 'Cash' : account.type === 'credit_card' ? 'Credit Card' : 'Bank Transfer',
      date,
      merchant,
      notes,
      isDemo: true,
      createdAt: new Date().toISOString(),
    })
  }

  months.forEach((month, index) => {
    const recent = index === months.length - 1
    const d = (day: number) => `${month}-${String(Math.min(day, 26)).padStart(2, '0')}`
    // Business income
    add('Social media retainer - Aura Studio', 42000 + index * 1500, 'income', 'business', 'Social Media Management', 'Forge Business Bank', d(3), 'Aura Studio', 'Monthly retainer')
    add('Video editing project', 28500 + index * 900, 'income', 'business', 'Video Editing', 'Forge Business Bank', d(8), 'Northline Co.', 'Two long-form videos')
    add('Campaign management', 18000 + index * 1200, 'income', 'business', 'Digital Marketing', 'Forge Business Bank', d(14), 'Bloom Retail', 'Q campaign')
    if (index % 2 === 0) add('Website build - final milestone', 55000, 'income', 'business', 'Website Development', 'Forge Business Bank', d(20), 'Kite Labs', 'Project handover')
    // Business expenses
    add('Adobe & Figma subscriptions', 5400, 'expense', 'business', 'Software & Subscriptions', 'Forge Business Bank', d(5), 'Adobe', 'Creative cloud')
    add('Editor freelance payout', 12500 + index * 500, 'expense', 'business', 'Freelancers', 'Forge Business Bank', d(9), 'R. Mehta', 'Editing support')
    add('Team salaries', 62000, 'expense', 'business', 'Employee Salaries', 'Forge Business Bank', d(10), 'Forge Media', 'Monthly payroll')
    add('Meta ads spend', 9500 + index * 700, 'expense', 'business', 'Advertising & Marketing', 'Forge Business Bank', d(12), 'Meta', 'Client campaign')
    add('Studio supplies', 3200, 'expense', 'business', 'Office Expenses', 'Business Cash', d(16), 'Local vendor', '')
    add('Client meeting travel', 2400 + index * 200, 'expense', 'business', 'Travel & Fuel', 'Business Cash', d(18), '', 'Fuel and parking')
    // Personal income
    add('Monthly salary', 115000, 'income', 'personal', 'Salary', 'Personal Bank', d(1), 'Employer', 'Net salary')
    if (index % 3 === 0) add('Design freelance', 15000, 'income', 'personal', 'Freelance', 'Personal Bank', d(17), 'Side project', 'Weekend work')
    // Personal expenses
    add('Weekly groceries', 4200 + index * 150, 'expense', 'personal', 'Groceries', 'UPI Wallet', d(4), 'Supermarket', '')
    add('Coffee and lunch', 1800, 'expense', 'personal', 'Food & Snacks', 'UPI Wallet', d(6), '', '')
    add('Petrol', 3000 + index * 100, 'expense', 'personal', 'Petrol & Transport', 'Credit Card', d(11), 'Fuel station', '')
    add('Gym membership', 2500, 'expense', 'personal', 'Gym', 'Personal Bank', d(12), '', '')
    add('Shopping', 5600 + index * 400, 'expense', 'personal', 'Shopping', 'Credit Card', d(19), '', '')
    add('Electricity and internet', 4800, 'expense', 'personal', 'Bills', 'Personal Bank', d(21), '', '')
    add('Streaming subscriptions', 1200, 'expense', 'personal', 'Personal Subscriptions', 'Credit Card', d(22), '', '')
    if (recent) add('Dinner with friends', 2350, 'expense', 'personal', 'Entertainment', 'UPI Wallet', d(24), '', '')
  })

  // Transfers are recorded separately and are never counted as income or expense.
  transactions.push({
    id: uid(), name: 'Transfer to savings', amount: 25000, type: 'transfer', scope: 'personal',
    categoryId: null, accountId: accounts.find((a) => a.name === 'Personal Bank')!.id,
    toAccountId: accounts.find((a) => a.name === 'Savings Account')!.id,
    paymentMethod: 'Bank Transfer', date: `${months[months.length - 1]}-15`, notes: 'Monthly savings', merchant: '', isDemo: true, createdAt: new Date().toISOString(),
  })

  const budgets: Budget[] = [
    { id: uid(), name: 'Business operating costs', categoryId: null, scope: 'business', amount: 120000, month: currentMonth(), alertThreshold: 80, isDemo: true },
    { id: uid(), name: 'Personal household', categoryId: null, scope: 'personal', amount: 45000, month: currentMonth(), alertThreshold: 80, isDemo: true },
    { id: uid(), name: 'Groceries', categoryId: categories.find((c) => c.name === 'Groceries')!.id, scope: 'personal', amount: 6000, month: currentMonth(), alertThreshold: 90, isDemo: true },
  ]

  const recurring: Recurring[] = [
    { id: uid(), name: 'Adobe Creative Cloud', amount: 5400, type: 'expense', scope: 'business', categoryId: categories.find((c) => c.name === 'Software & Subscriptions')!.id, accountId: accounts[0].id, frequency: 'monthly', startDate: `${months[0]}-05`, nextRunDate: `${months[months.length - 1]}-05`, isActive: true, notes: 'Team licenses', isDemo: true },
    { id: uid(), name: 'Monthly salary', amount: 115000, type: 'income', scope: 'personal', categoryId: categories.find((c) => c.name === 'Salary')!.id, accountId: accounts[2].id, frequency: 'monthly', startDate: `${months[0]}-01`, nextRunDate: `${months[months.length - 1]}-01`, isActive: true, notes: '', isDemo: true },
    { id: uid(), name: 'Gym membership', amount: 2500, type: 'expense', scope: 'personal', categoryId: categories.find((c) => c.name === 'Gym')!.id, accountId: accounts[2].id, frequency: 'monthly', startDate: `${months[0]}-12`, nextRunDate: `${months[months.length - 1]}-12`, isActive: true, notes: '', isDemo: true },
  ]

  return { version: 1, transactions, categories, accounts, budgets, recurring, receipts: [], demoData: true, currency: 'INR', businessName: 'Forge Media' }
}

export function emptyData(): AppData {
  return { version: 1, transactions: [], categories: [], accounts: [], budgets: [], recurring: [], receipts: [], demoData: false, currency: 'INR', businessName: 'Forge Media' }
}
