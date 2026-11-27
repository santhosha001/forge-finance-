import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Account, AppData, Budget, Category, Recurring, Transaction } from '../types'
import { createSeedData, emptyData } from './seed'

export interface DataRepository {
  readonly name: 'local' | 'supabase'
  load(): Promise<AppData>
  save(data: AppData): Promise<void>
  clear(): Promise<void>
}

const KEY = 'forge-finance:data:v1'

export class LocalRepository implements DataRepository {
  readonly name = 'local' as const

  async load(): Promise<AppData> {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) {
        const seeded = createSeedData()
        await this.save(seeded)
        return seeded
      }
      const parsed = JSON.parse(raw) as AppData
      if (!parsed || !Array.isArray(parsed.transactions)) throw new Error('Invalid stored data')
      return { ...emptyData(), ...parsed }
    } catch (error) {
      console.warn('Forge Finance: falling back to demo data', error)
      return createSeedData()
    }
  }

  async save(data: AppData): Promise<void> {
    localStorage.setItem(KEY, JSON.stringify(data))
  }

  async clear(): Promise<void> {
    localStorage.removeItem(KEY)
  }
}

/** Reflects the tables defined in supabase/schema.sql. Enabled only when env vars are present. */
export class SupabaseRepository implements DataRepository {
  readonly name = 'supabase' as const
  private client: SupabaseClient

  constructor(url: string, key: string) {
    this.client = createClient(url, key)
  }

  get auth() {
    return this.client.auth
  }

  private async currentUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getUser()
    if (error || !data.user) throw new Error('Please sign in to sync your data.')
    return data.user.id
  }

  private async table<T>(name: string): Promise<T[]> {
    const { data, error } = await this.client.from(name).select('*')
    if (error) throw error
    return (data ?? []) as T[]
  }

  async load(): Promise<AppData> {
    await this.currentUserId()
    const [transactions, categories, accounts, budgets, recurring] = await Promise.all([
      this.table<Record<string, unknown>>('transactions'),
      this.table<Record<string, unknown>>('categories'),
      this.table<Record<string, unknown>>('accounts'),
      this.table<Record<string, unknown>>('budgets'),
      this.table<Record<string, unknown>>('recurring_transactions'),
    ])
    const camel = <T>(row: Record<string, unknown>): T => {
      const out: Record<string, unknown> = { ...row }
      Object.keys(row).forEach((k) => {
        if (k.includes('_')) out[k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = row[k]
      })
      return out as T
    }
    return {
      ...emptyData(),
      transactions: transactions.map(camel<Transaction>),
      categories: categories.map(camel<Category>),
      accounts: accounts.map(camel<Account>),
      budgets: budgets.map(camel<Budget>),
      recurring: recurring.map(camel<Recurring>),
      demoData: false,
    }
  }

  async save(data: AppData): Promise<void> {
    const userId = await this.currentUserId()
    const snake = (row: Record<string, unknown>) => {
      const out: Record<string, unknown> = {}
      Object.entries(row).forEach(([k, v]) => {
        if (v !== undefined) out[k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = v
      })
      out.user_id = userId
      delete out.isDemo
      delete out.is_demo
      return out
    }
    const mappings: Array<[string, Record<string, unknown>[]]> = [
      ['transactions', data.transactions as unknown as Record<string, unknown>[]],
      ['categories', data.categories as unknown as Record<string, unknown>[]],
      ['accounts', data.accounts as unknown as Record<string, unknown>[]],
      ['budgets', data.budgets as unknown as Record<string, unknown>[]],
      ['recurring_transactions', data.recurring as unknown as Record<string, unknown>[]],
    ]
    for (const [table, rows] of mappings) {
      if (!rows.length) continue
      const { error } = await this.client.from(table).upsert(rows.map(snake), { onConflict: 'id' })
      if (error) throw error
    }
  }

  async clear(): Promise<void> {
    // Deletion is handled per page; this only clears the local cache mirror.
    localStorage.removeItem(KEY)
  }
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && key)
export const repository: DataRepository = supabaseConfigured && url && key ? new SupabaseRepository(url, key) : new LocalRepository()
export const supabaseAuth = repository instanceof SupabaseRepository ? repository.auth : null
