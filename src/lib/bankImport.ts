import type { EntryType } from '../types'

/** A single normalised line from a bank statement. */
export interface StatementRow {
  /** ISO date, YYYY-MM-DD. */
  date: string
  description: string
  amount: number
  type: EntryType
  reference: string
}

export type ColumnKey = 'date' | 'description' | 'debit' | 'credit' | 'amount' | 'type' | 'reference' | 'balance'

export interface ParsedStatement {
  headers: string[]
  rows: StatementRow[]
  /** How many raw lines could not be read. */
  skipped: number
  mapping: Partial<Record<ColumnKey, number>>
  /** True when the file separated money into debit and credit columns. */
  splitColumns: boolean
  /** True when at least one row carried a sign, a Dr/Cr suffix or a type column. */
  hasDirection: boolean
}

const ALIASES: Record<ColumnKey, string[]> = {
  date: ['date', 'txn date', 'transaction date', 'tran date', 'value date', 'value dt', 'posting date', 'date of transaction', 'book date'],
  description: ['description', 'narration', 'particulars', 'transaction remarks', 'remarks', 'details', 'transaction details', 'narrative', 'transaction description'],
  debit: ['debit', 'withdrawal', 'withdrawal amt', 'withdrawal amount', 'withdrawal amt inr', 'debit amount', 'dr', 'dr amount', 'paid out', 'debits'],
  credit: ['credit', 'deposit', 'deposit amt', 'deposit amount', 'deposit amt inr', 'credit amount', 'cr', 'cr amount', 'paid in', 'credits'],
  amount: ['amount', 'transaction amount', 'amt', 'amount inr', 'amount inr'],
  type: ['type', 'transaction type', 'dr cr', 'cr dr', 'dr/cr', 'debit/credit'],
  reference: ['ref no', 'reference', 'chq ref no', 'cheque no', 'chq no', 'ref no cheque no', 'utr', 'transaction id', 'reference number', 'instrument id', 'chqno', 'ref no./cheque no.'],
  balance: ['balance', 'closing balance', 'running balance', 'available balance', 'balance inr'],
}

function normaliseHeader(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 40).join('\n')
  const counts = [
    { char: ',', count: (sample.match(/,/g) ?? []).length },
    { char: '\t', count: (sample.match(/\t/g) ?? []).length },
    { char: ';', count: (sample.match(/;/g) ?? []).length },
  ]
  return counts.sort((a, b) => b.count - a.count)[0].char
}

/** RFC 4180-ish parser: quoted fields, escaped quotes and embedded newlines. */
export function parseDelimited(text: string, delimiter = detectDelimiter(text)): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
      continue
    }
    if (char === '"') quoted = true
    else if (char === delimiter) {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char !== '\r') {
      field += char
    }
  }
  if (field.length || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''))
}

function matchHeader(header: string, key: ColumnKey): boolean {
  const clean = normaliseHeader(header)
  if (!clean) return false
  // Exact matches keep "Withdrawal Amt." on the debit column instead of the generic amount column.
  return ALIASES[key].includes(clean)
}

/** Find the header row and map its columns. */
export function detectColumns(rows: string[][]): { headerIndex: number; mapping: Partial<Record<ColumnKey, number>> } {
  let best = { headerIndex: -1, mapping: {} as Partial<Record<ColumnKey, number>>, score: 0 }
  const limit = Math.min(rows.length, 25)

  for (let index = 0; index < limit; index += 1) {
    const cells = rows[index]
    const mapping: Partial<Record<ColumnKey, number>> = {}
    cells.forEach((cell, position) => {
      (Object.keys(ALIASES) as ColumnKey[]).forEach((key) => {
        if (mapping[key] !== undefined) return
        if (matchHeader(cell, key)) mapping[key] = position
      })
    })
    const score = Object.keys(mapping).length
    const hasDate = mapping.date !== undefined
    if (hasDate && score > best.score) best = { headerIndex: index, mapping, score }
  }

  return { headerIndex: best.headerIndex, mapping: best.mapping }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function buildDate(year: number, month: number, day: number): string | null {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  if (year < 100) year += year > 70 ? 1900 : 2000
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const probe = new Date(year, month - 1, day)
  if (probe.getMonth() !== month - 1 || probe.getDate() !== day) return null
  return `${year}-${pad(month)}-${pad(day)}`
}

/** Accepts dd/mm/yyyy, dd-mm-yy, yyyy-mm-dd, dd MMM yyyy and 02-Dec-2026. */
export function parseStatementDate(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null

  const iso = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (iso) return buildDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))

  const dmy = value.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/)
  if (dmy) {
    // Indian bank exports are day-first; a month-first date is still accepted when day-first is impossible.
    const year = Number(dmy[3])
    const first = Number(dmy[1])
    const second = Number(dmy[2])
    return buildDate(year, second, first) ?? buildDate(year, first, second)
  }

  const named = value.match(/^(\d{1,2})[\s-]([A-Za-z]{3,})[\s-](\d{2,4})/)
  if (named) {
    const month = MONTHS.indexOf(named[2].slice(0, 3).toLowerCase()) + 1
    if (month) return buildDate(Number(named[3]), month, Number(named[1]))
  }

  const namedFirst = value.match(/^([A-Za-z]{3,})\s+(\d{1,2}),?\s+(\d{2,4})/)
  if (namedFirst) {
    const month = MONTHS.indexOf(namedFirst[1].slice(0, 3).toLowerCase()) + 1
    if (month) return buildDate(Number(namedFirst[3]), month, Number(namedFirst[2]))
  }

  return null
}

/** Reads ₹1,234.50, 1,234.50 Cr, (250.00) and -250. */
export function parseAmount(raw: string): { amount: number; direction: 'debit' | 'credit' | null } | null {
  if (!raw) return null
  const value = raw.replace(/[₹$,\s]/g, '').replace(/INR/gi, '')
  if (!value) return null

  const negative = /^\(.*\)$/.test(value) || /^-/.test(value)
  const suffix = value.match(/(cr|dr)$/i)?.[1].toLowerCase() ?? null
  const numeric = Number(value.replace(/[()]/g, '').replace(/(cr|dr)$/i, ''))
  if (!Number.isFinite(numeric)) return null

  const amount = Math.abs(numeric)
  if (amount === 0) return null
  return {
    amount,
    direction: suffix === 'cr' ? 'credit' : suffix === 'dr' ? 'debit' : negative ? 'debit' : null,
  }
}

function cell(cells: string[], index: number | undefined): string {
  if (index === undefined) return ''
  return (cells[index] ?? '').trim()
}

/** Turn raw CSV text into statement rows, keeping only lines that parse. */
export function parseStatement(text: string, overrides?: Partial<Record<ColumnKey, number>>): ParsedStatement {
  const table = parseDelimited(text)
  const detected = detectColumns(table)
  const mapping = { ...detected.mapping, ...(overrides ?? {}) }
  const start = detected.headerIndex >= 0 ? detected.headerIndex + 1 : 0
  const rows: StatementRow[] = []
  let skipped = 0
  let hasDirection = false

  for (let index = start; index < table.length; index += 1) {
    const cells = table[index]
    const date = parseStatementDate(cell(cells, mapping.date))
    if (!date) {
      skipped += 1
      continue
    }

    const description = cell(cells, mapping.description) || 'Bank transaction'
    const reference = cell(cells, mapping.reference)
    const debit = parseAmount(cell(cells, mapping.debit))
    const credit = parseAmount(cell(cells, mapping.credit))
    const single = parseAmount(cell(cells, mapping.amount))
    const typeCell = cell(cells, mapping.type).toLowerCase()

    let amount = 0
    let type: EntryType = 'expense'

    if (debit || credit) {
      hasDirection = true
      if (debit && !credit) {
        amount = debit.amount
        type = 'expense'
      } else if (credit && !debit) {
        amount = credit.amount
        type = 'income'
      } else if (debit && credit) {
        // Some exports repeat the same figure in both columns; the larger side wins.
        amount = Math.max(debit.amount, credit.amount)
        type = credit.amount > debit.amount ? 'income' : 'expense'
      }
    } else if (single) {
      amount = single.amount
      if (single.direction) {
        hasDirection = true
        type = single.direction === 'credit' ? 'income' : 'expense'
      } else if (/cr\b|credit|deposit/.test(typeCell)) {
        hasDirection = true
        type = 'income'
      } else if (/dr\b|debit|withdraw/.test(typeCell)) {
        hasDirection = true
        type = 'expense'
      }
    }

    if (!amount) {
      skipped += 1
      continue
    }

    rows.push({ date, description, amount, type, reference })
  }

  return {
    headers: detected.headerIndex >= 0 ? table[detected.headerIndex] : [],
    rows,
    skipped,
    mapping,
    splitColumns: mapping.debit !== undefined || mapping.credit !== undefined,
    hasDirection,
  }
}

/** Stable id so importing the same statement twice changes nothing. */
export function statementKey(accountId: string, row: StatementRow): string {
  if (row.reference) return `bank:${accountId}:${row.reference.replace(/\s+/g, '')}`
  return `bank:${accountId}:${row.date}:${row.amount.toFixed(2)}:${hash(row.description)}`
}

function hash(value: string): string {
  let result = 5381
  for (let index = 0; index < value.length; index += 1) result = ((result << 5) + result + value.charCodeAt(index)) | 0
  return (result >>> 0).toString(36)
}
