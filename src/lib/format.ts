import type { DateRange, RangePreset } from '../types'

/** Always a UUID v4: the Supabase tables use uuid primary keys. */
export const uid = (): string => {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = crypto.getRandomValues(new Uint8Array(16))
      bytes[6] = (bytes[6] & 0x0f) | 0x40
      bytes[8] = (bytes[8] & 0x3f) | 0x80
      const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    }
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16)
  })
}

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
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  let str = String(value ?? '')
  // Spreadsheet formula injection: a leading = + - @ or control char runs as a formula.
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}
