import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Account, AppData, Budget, Category, Recurring, Transaction } from '../types'
import { createSeedData, emptyData } from './seed'

/** Entities that are persisted per row instead of as one whole-state blob. */
export type EntityName = 'transactions' | 'categories' | 'accounts' | 'budgets' | 'recurring'

export type RepositoryOp =
  | { kind: 'upsert'; entity: EntityName; rows: object[] }
  | { kind: 'delete'; entity: EntityName; ids: string[] }
  | { kind: 'settings'; patch: Partial<Pick<AppData, 'currency' | 'businessName'>> }

export interface DataRepository {
  readonly name: 'local' | 'supabase'
  load(): Promise<AppData>
  /** Synchronous snapshot for instant paint while the network request runs. */
  loadCached(userId?: string): AppData | null
  apply(ops: RepositoryOp[]): Promise<void>
  /** Replace the whole workspace, used by reset and backup restore. */
  replace(data: AppData): Promise<void>
  /** Drop the offline snapshot, used on sign out. */
  clearCache(userId?: string): void
  /** Erase every row owned by the signed-in user. */
  clear(): Promise<void>
}

const KEY = 'forge-finance:data:v1'
const CACHE_PREFIX = 'forge-finance:cache:v1:'

const ENTITY_KEY: Record<EntityName, keyof AppData> = {
  transactions: 'transactions',
  categories: 'categories',
  accounts: 'accounts',
  budgets: 'budgets',
  recurring: 'recurring',
}

const TABLE: Record<EntityName, string> = {
  transactions: 'transactions',
  categories: 'categories',
  accounts: 'accounts',
  budgets: 'budgets',
  recurring: 'recurring_transactions',
}

/** Parents first on write, children first on delete. */
const WRITE_ORDER: EntityName[] = ['categories', 'accounts', 'budgets', 'recurring', 'transactions']
const DELETE_ORDER: EntityName[] = ['transactions', 'budgets', 'recurring', 'accounts', 'categories']

function mergeRows<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const byId = new Map(current.map((row) => [row.id, row]))
  incoming.forEach((row) => byId.set(row.id, row))
  return Array.from(byId.values())
}

function localDelete(data: AppData, entity: EntityName, ids: string[]): AppData {
  const removed = new Set(ids)
  switch (entity) {
    case 'transactions':
      return { ...data, transactions: data.transactions.filter((row) => !removed.has(row.id)) }
    case 'accounts':
      return {
        ...data,
        accounts: data.accounts.filter((row) => !removed.has(row.id)),
        transactions: data.transactions.filter((row) => !removed.has(row.accountId) && !(row.toAccountId && removed.has(row.toAccountId))),
        recurring: data.recurring.filter((row) => !removed.has(row.accountId)),
      }
    case 'categories':
      return {
        ...data,
        categories: data.categories.filter((row) => !removed.has(row.id)),
        transactions: data.transactions.map((row) => (row.categoryId && removed.has(row.categoryId) ? { ...row, categoryId: null } : row)),
        budgets: data.budgets.map((row) => (row.categoryId && removed.has(row.categoryId) ? { ...row, categoryId: null } : row)),
        recurring: data.recurring.map((row) => (row.categoryId && removed.has(row.categoryId) ? { ...row, categoryId: null } : row)),
      }
    case 'budgets':
      return { ...data, budgets: data.budgets.filter((row) => !removed.has(row.id)) }
    case 'recurring':
      return { ...data, recurring: data.recurring.filter((row) => !removed.has(row.id)) }
  }
}

export class LocalRepository implements DataRepository {
  readonly name = 'local' as const

  async load(): Promise<AppData> {
    const stored = this.read()
    if (stored) return stored
    try {
      const seeded = createSeedData()
      await this.save(seeded)
      return seeded
    } catch (error) {
      console.warn('Forge Finance: falling back to demo data', error)
      return createSeedData()
    }
  }

  loadCached(): AppData | null {
    return null
  }

  clearCache(): void {
    // Local mode has no separate cache.
  }

  /** Reads the stored workspace without ever seeding a new one. */
  private read(): AppData | null {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw) as AppData
      if (!parsed || !Array.isArray(parsed.transactions)) throw new Error('Invalid stored data')
      return { ...emptyData(), ...parsed }
    } catch (error) {
      console.warn('Forge Finance: ignoring unreadable local data', error)
      return null
    }
  }

  async apply(ops: RepositoryOp[]): Promise<void> {
    let data = this.read() ?? emptyData()
    for (const op of ops) {
      if (op.kind === 'settings') {
        data = { ...data, ...op.patch }
        continue
      }
      const key = ENTITY_KEY[op.entity]
      if (op.kind === 'upsert') {
        const rows = op.rows as unknown as Array<{ id: string }>
        const current = data[key] as unknown as Array<{ id: string }>
        // Each entity holds a distinct row type, so the cast is scoped to this merge.
        ;(data as unknown as Record<string, unknown>)[key] = mergeRows(current, rows)
      } else {
        data = localDelete(data, op.entity, op.ids)
      }
    }
    await this.save(data)
  }

  async replace(data: AppData): Promise<void> {
    await this.save(data)
  }

  async clear(): Promise<void> {
    localStorage.removeItem(KEY)
  }

  private async save(data: AppData): Promise<void> {
    localStorage.setItem(KEY, JSON.stringify(data))
  }
}

function toSnake(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    if (value === undefined) continue
    // Local-only flags and server-managed timestamps must not be written.
    if (key === 'isDemo' || key === 'updatedAt') continue
    out[key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`)] = value
  }
  return out
}

function fromSnake<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    if (key === 'user_id') continue
    out[key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase())] = value
  }
  return out as T
}

/** Reflects supabase/migrations. Enabled only when env vars are present. */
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
    // getSession reads the stored session without a network round trip.
    const { data: session } = await this.client.auth.getSession()
    if (session.session?.user) return session.session.user.id
    const { data, error } = await this.client.auth.getUser()
    if (error || !data.user) throw new Error('Please sign in to sync your data.')
    return data.user.id
  }

  loadCached(userId?: string): AppData | null {
    if (!userId) return null
    try {
      const raw = localStorage.getItem(`${CACHE_PREFIX}${userId}`)
      if (!raw) return null
      const parsed = JSON.parse(raw) as AppData
      if (!parsed || !Array.isArray(parsed.transactions)) return null
      return { ...emptyData(), ...parsed }
    } catch {
      return null
    }
  }

  clearCache(userId?: string): void {
    if (!userId) return
    try {
      localStorage.removeItem(`${CACHE_PREFIX}${userId}`)
    } catch {
      // Ignore storage failures; the server remains the source of truth.
    }
  }

  private writeCache(userId: string, data: AppData): void {
    try {
      localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(data))
    } catch {
      // A full quota must never break a successful save.
    }
  }

  async load(): Promise<AppData> {
    const userId = await this.currentUserId()
    const [transactions, categories, accounts, budgets, recurring, profile] = await Promise.all([
      this.table('transactions'),
      this.table('categories'),
      this.table('accounts'),
      this.table('budgets'),
      this.table('recurring_transactions'),
      this.client.from('profiles').select('currency, business_name').eq('id', userId).maybeSingle(),
    ])
    if (profile.error) throw profile.error
    const data: AppData = {
      ...emptyData(),
      transactions: transactions.map((row) => fromSnake<Transaction>(row)),
      categories: categories.map((row) => fromSnake<Category>(row)),
      accounts: accounts.map((row) => fromSnake<Account>(row)),
      budgets: budgets.map((row) => fromSnake<Budget>(row)),
      recurring: recurring.map((row) => fromSnake<Recurring>(row)),
      currency: profile.data?.currency ?? 'INR',
      businessName: profile.data?.business_name ?? 'Forge Media',
      demoData: false,
    }
    this.writeCache(userId, data)
    return data
  }

  private async table(name: string): Promise<Array<Record<string, unknown>>> {
    const { data, error } = await this.client.from(name).select('*')
    if (error) throw error
    return (data ?? []) as Array<Record<string, unknown>>
  }

  async apply(ops: RepositoryOp[]): Promise<void> {
    const userId = await this.currentUserId()
    const settings = ops.filter((op) => op.kind === 'settings')
    const writes = ops.filter((op) => op.kind === 'upsert')
    const deletes = ops.filter((op) => op.kind === 'delete')

    for (const op of settings) {
      if (op.kind !== 'settings') continue
      const patch: Record<string, unknown> = { id: userId }
      if (op.patch.currency !== undefined) patch.currency = op.patch.currency
      if (op.patch.businessName !== undefined) patch.business_name = op.patch.businessName
      const { error } = await this.client.from('profiles').upsert(patch, { onConflict: 'id' })
      if (error) throw error
    }

    for (const entity of WRITE_ORDER) {
      for (const op of writes) {
        if (op.kind !== 'upsert' || op.entity !== entity || !op.rows.length) continue
        const rows = op.rows.map((row) => ({ ...toSnake(row as Record<string, unknown>), user_id: userId }))
        const { error } = await this.client.from(TABLE[entity]).upsert(rows, { onConflict: 'id' })
        if (error) throw error
      }
    }

    for (const entity of DELETE_ORDER) {
      for (const op of deletes) {
        if (op.kind !== 'delete' || op.entity !== entity || !op.ids.length) continue
        const { error } = await this.client.from(TABLE[entity]).delete().in('id', op.ids).eq('user_id', userId)
        if (error) throw error
      }
    }
  }

  async replace(data: AppData): Promise<void> {
    await this.clear()
    await this.apply(snapshotOps(data))
  }

  async clear(): Promise<void> {
    const userId = await this.currentUserId()
    for (const entity of DELETE_ORDER) {
      const { error } = await this.client.from(TABLE[entity]).delete().eq('user_id', userId)
      if (error) throw error
    }
  }
}

/** Turns a whole workspace into the row operations that recreate it. */
export function snapshotOps(data: AppData): RepositoryOp[] {
  return [
    { kind: 'settings', patch: { currency: data.currency, businessName: data.businessName } },
    ...WRITE_ORDER.map((entity) => ({
      kind: 'upsert' as const,
      entity,
      rows: data[ENTITY_KEY[entity]] as unknown as object[],
    })),
  ]
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && key)
export const repository: DataRepository = supabaseConfigured && url && key ? new SupabaseRepository(url, key) : new LocalRepository()
export const supabaseAuth = repository.name === 'supabase' ? (repository as SupabaseRepository).auth : null
