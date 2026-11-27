import type { DateRange, RangePreset } from '../types'

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

export const todayISO = () => new Date().toISOString().slice(0, 10)
export const currentMonth = () => todayISO().slice(0, 7)

export function formatMoney(value: number, currency = 'INR', compact = false): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      notation: compact ? 'compact' : 'standard',
      maximumFractionDigits: compact ? 1 : 2,
    }).format(value)
  } catch {
    return `${currency} ${value.toFixed(2)}`
  }
}

export function formatDate(value: string): string {
  if (!value) return '—'
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function formatMonth(value: string): string {
  const date = new Date(`${value}-01T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
}

function shift(date: Date, days: number): string {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function getDateRange(preset: RangePreset, customStart?: string, customEnd?: string): DateRange {
  const now = new Date()
  const iso = now.toISOString().slice(0, 10)
  const monthStart = `${iso.slice(0, 7)}-01`
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const prevStart = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, '0')}-01`
  const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().slice(0, 10)
  switch (preset) {
    case 'today':
      return { preset, start: iso, end: iso }
    case 'week':
      return { preset, start: shift(now, -6), end: iso }
    case 'month':
      return { preset, start: monthStart, end: iso }
    case 'lastMonth':
      return { preset, start: prevStart, end: prevEnd }
    case 'year':
      return { preset, start: `${now.getFullYear()}-01-01`, end: iso }
    case 'custom':
      return { preset, start: customStart || monthStart, end: customEnd || iso }
    case 'all':
    default:
      return { preset: 'all', start: '0000-01-01', end: '9999-12-31' }
  }
}

export function monthKeys(count: number, endMonth = currentMonth()): string[] {
  const [year, month] = endMonth.split('-').map(Number)
  const keys: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(year, month - 1 - i, 1)
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return keys
}

export function monthsBetween(start: string, end: string, max = 24): string[] {
  if (!start || !end || start > end) return []
  const s = new Date(`${start.slice(0, 7)}-01T00:00:00`)
  const e = new Date(`${end.slice(0, 7)}-01T00:00:00`)
  const keys: string[] = []
  let cursor = s
  while (cursor <= e && keys.length < max) {
    keys.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`)
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
  }
  return keys
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? '')
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}
