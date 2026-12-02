import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, FileSpreadsheet, Upload } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import type { EntryType, Scope } from '../types'
import { formatMoney } from '../lib/format'
import {
  parseStatement,
  statementKey,
  type ColumnKey,
  type ParsedStatement,
  type StatementRow,
} from '../lib/bankImport'
import { Badge, Button, Field, Modal, Select } from './ui'

interface Draft extends StatementRow {
  key: string
  selected: boolean
  duplicate: boolean
  categoryId: string | null
}

const COLUMN_LABELS: Array<{ key: ColumnKey; label: string }> = [
  { key: 'date', label: 'Date' },
  { key: 'description', label: 'Description' },
  { key: 'debit', label: 'Debit' },
  { key: 'credit', label: 'Credit' },
  { key: 'amount', label: 'Amount' },
  { key: 'reference', label: 'Reference' },
]

const CATEGORY_HINTS: Array<{ match: RegExp; names: string[] }> = [
  { match: /salary|payroll|stipend/i, names: ['salary'] },
  { match: /rent|landlord/i, names: ['rent', 'housing'] },
  { match: /electric|water bill|gas bill|broadband|internet|recharge|mobile bill/i, names: ['bills', 'utilities'] },
  { match: /swiggy|zomato|restaurant|cafe|coffee|food/i, names: ['food', 'dining', 'meals'] },
  { match: /uber|ola|fuel|petrol|diesel|metro|irctc|parking/i, names: ['transport', 'travel'] },
  { match: /amazon|flipkart|myntra|ajio|store|shopping/i, names: ['shopping', 'supplies'] },
  { match: /netflix|spotify|prime video|subscription|adobe|google/i, names: ['subscriptions', 'software'] },
  { match: /emi|loan|interest debit/i, names: ['loan', 'emi'] },
  { match: /insurance|premium/i, names: ['insurance'] },
]

export function ImportStatementModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, addTransactions } = useApp()
  const inputRef = useRef<HTMLInputElement>(null)
  const [accountId, setAccountId] = useState('')
  const [scope, setScope] = useState<Scope>('personal')
  const [fileName, setFileName] = useState('')
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<ParsedStatement | null>(null)
  const [overrides, setOverrides] = useState<Partial<Record<ColumnKey, number>>>({})
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [error, setError] = useState('')

  const categories = useMemo(
    () => data.categories.filter((category) => category.scope === scope),
    [data.categories, scope],
  )

  useEffect(() => {
    if (!open) return
    setAccountId((current) => current || data.accounts[0]?.id || '')
    setScope(data.accounts[0]?.scope === 'personal' ? 'personal' : 'business')
    setFileName('')
    setText('')
    setParsed(null)
    setOverrides({})
    setDrafts([])
    setError('')
  }, [open, data.accounts])

  const suggest = (row: StatementRow, type: EntryType): string | null => {
    const hint = CATEGORY_HINTS.find((rule) => rule.match.test(row.description))
    if (!hint) return null
    const pool = data.categories.filter((category) => category.scope === scope && category.type === type)
    return pool.find((category) => hint.names.some((name) => category.name.toLowerCase().includes(name)))?.id ?? null
  }

  const buildDrafts = (result: ParsedStatement, targetAccount: string) => {
    const existing = new Set(
      data.transactions.map((entry) => entry.externalId).filter((value): value is string => Boolean(value)),
    )
    const seen = new Set<string>()
    const next: Draft[] = result.rows.map((row) => {
      const key = statementKey(targetAccount, row)
      const duplicate = existing.has(key) || seen.has(key)
      seen.add(key)
      return { ...row, key, duplicate, selected: !duplicate, categoryId: suggest(row, row.type) }
    })
    setDrafts(next)
  }

  useEffect(() => {
    if (!text) return
    const result = parseStatement(text, overrides)
    setParsed(result)
    buildDrafts(result, accountId)
    // Rebuilding on every account or scope change keeps duplicate marks and categories accurate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, overrides, accountId, scope])

  const loadFile = async (file: File | undefined) => {
    if (!file) return
    setError('')
    try {
      const content = await file.text()
      if (!content.trim()) {
        setError('That file is empty.')
        return
      }
      setFileName(file.name)
      setText(content)
      setOverrides({})
    } catch {
      setError('Could not read that file.')
    }
  }

  const selected = drafts.filter((draft) => draft.selected)
  const duplicateCount = drafts.filter((draft) => draft.duplicate).length
  const totalIn = selected.filter((draft) => draft.type === 'income').reduce((sum, draft) => sum + draft.amount, 0)
  const totalOut = selected.filter((draft) => draft.type === 'expense').reduce((sum, draft) => sum + draft.amount, 0)

  const updateDraft = (index: number, patch: Partial<Draft>) => {
    setDrafts((current) => current.map((draft, position) => (position === index ? { ...draft, ...patch } : draft)))
  }

  const importRows = () => {
    if (!accountId) {
      setError('Choose the account this statement belongs to.')
      return
    }
    if (!selected.length) {
      setError('Select at least one transaction to import.')
      return
    }
    addTransactions(selected.map((draft) => ({
      name: draft.description.slice(0, 120),
      amount: draft.amount,
      type: draft.type,
      scope,
      categoryId: draft.categoryId,
      accountId,
      toAccountId: null,
      paymentMethod: 'Bank Transfer',
      date: draft.date,
      notes: '',
      merchant: '',
      source: 'import',
      externalId: draft.key,
    })))
    onClose()
  }

  const reset = () => {
    setFileName('')
    setText('')
    setParsed(null)
    setDrafts([])
    setOverrides({})
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import bank statement"
      subtitle={fileName ? `${fileName} · ${drafts.length} lines read` : 'CSV exports from HDFC, ICICI, SBI, Axis and most other banks.'}
      width="max-w-5xl"
      footer={
        parsed ? (
          <>
            <Button type="button" variant="ghost" onClick={reset}>Choose another file</Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="button" onClick={importRows} disabled={!selected.length}>
              Import {selected.length} transaction{selected.length === 1 ? '' : 's'}
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="button" onClick={() => inputRef.current?.click()}><Upload size={15} /> Choose CSV</Button>
          </>
        )
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.txt,text/csv,text/plain"
        className="sr-only"
        onChange={(event) => void loadFile(event.target.files?.[0])}
      />

      {error ? <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p> : null}

      {!parsed ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account" hint="Every imported line is added to this account.">
            <Select value={accountId} onChange={(event) => setAccountId(event.target.value)}>
              <option value="">Select account</option>
              {data.accounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Scope">
            <Select value={scope} onChange={(event) => setScope(event.target.value as Scope)}>
              <option value="business">Business</option>
              <option value="personal">Personal</option>
            </Select>
          </Field>
          <div className="sm:col-span-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center">
            <FileSpreadsheet size={22} className="mx-auto text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-800">Drop in your bank CSV</p>
            <p className="mt-1 text-xs text-slate-500">Nothing is imported until you review the lines and confirm.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => inputRef.current?.click()}>
              Choose file
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            {COLUMN_LABELS.map((column) => (
              <Field key={column.key} label={column.label} className="w-36">
                <Select
                  value={parsed.mapping[column.key] ?? ''}
                  onChange={(event) => {
                    const position = event.target.value === '' ? undefined : Number(event.target.value)
                    setOverrides((current) => ({ ...current, [column.key]: position }))
                  }}
                >
                  <option value="">Not used</option>
                  {parsed.headers.map((header, position) => (
                    <option key={`${header}-${position}`} value={position}>{header || `Column ${position + 1}`}</option>
                  ))}
                </Select>
              </Field>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="slate">{drafts.length} lines</Badge>
            {duplicateCount ? <Badge tone="amber">{duplicateCount} already imported</Badge> : null}
            {parsed.skipped ? <Badge tone="amber">{parsed.skipped} skipped</Badge> : null}
            <span className="text-slate-500">In {formatMoney(totalIn, data.currency)}</span>
            <span className="text-slate-500">Out {formatMoney(totalOut, data.currency)}</span>
            <button
              type="button"
              className="ml-auto text-xs font-semibold text-blue-600 hover:text-blue-700"
              onClick={() => setDrafts((current) => current.map((draft) => ({ ...draft, selected: !draft.duplicate })))}
            >
              Select all new
            </button>
          </div>

          {!parsed.hasDirection ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              This file has no debit, credit or sign column, so every line was read as an expense. Check the Type column before importing.
            </p>
          ) : null}

          {!drafts.length ? (
            <p className="rounded-lg bg-amber-50 px-3 py-3 text-sm text-amber-800">
              <AlertTriangle size={14} className="mr-1 inline" />
              No rows could be read. Check that the date and amount columns are mapped above.
            </p>
          ) : (
            <div className="max-h-[380px] overflow-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">
                      <input
                        type="checkbox"
                        aria-label="Select all rows"
                        checked={selected.length === drafts.length && drafts.length > 0}
                        onChange={(event) => setDrafts((current) => current.map((draft) => ({ ...draft, selected: event.target.checked })))}
                      />
                    </th>
                    <th className="px-3 py-2 font-semibold">Date</th>
                    <th className="px-3 py-2 font-semibold">Description</th>
                    <th className="px-3 py-2 font-semibold">Type</th>
                    <th className="px-3 py-2 font-semibold">Category</th>
                    <th className="px-3 py-2 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {drafts.map((draft, index) => (
                    <tr key={draft.key} className={draft.selected ? '' : 'opacity-50'}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          aria-label={`Select ${draft.description}`}
                          checked={draft.selected}
                          onChange={(event) => updateDraft(index, { selected: event.target.checked })}
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-500">{draft.date}</td>
                      <td className="max-w-[280px] px-3 py-2">
                        <p className="truncate text-slate-800" title={draft.description}>{draft.description}</p>
                        {draft.duplicate ? <span className="text-[11px] text-amber-600">Already imported</span> : null}
                      </td>
                      <td className="px-3 py-2">
                        <Select
                          className="!w-28 !py-1 !text-xs"
                          value={draft.type}
                          onChange={(event) => updateDraft(index, {
                            type: event.target.value as EntryType,
                            categoryId: suggest(draft, event.target.value as EntryType),
                          })}
                        >
                          <option value="expense">Expense</option>
                          <option value="income">Income</option>
                        </Select>
                      </td>
                      <td className="px-3 py-2">
                        <Select
                          className="!w-40 !py-1 !text-xs"
                          value={draft.categoryId ?? ''}
                          onChange={(event) => updateDraft(index, { categoryId: event.target.value || null })}
                        >
                          <option value="">Uncategorized</option>
                          {categories.filter((category) => category.type === draft.type).map((category) => (
                            <option key={category.id} value={category.id}>{category.name}</option>
                          ))}
                        </Select>
                      </td>
                      <td className={`whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums ${draft.type === 'income' ? 'text-emerald-600' : 'text-slate-800'}`}>
                        {draft.type === 'income' ? '+' : '−'}{formatMoney(draft.amount, data.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!data.accounts.length ? (
            <p className="text-xs text-rose-600">Create an account first, then import a statement into it.</p>
          ) : null}
          {!data.categories.length ? (
            <p className="text-xs text-slate-500">Tip: add categories first so imported lines can be sorted automatically.</p>
          ) : null}
        </div>
      )}
    </Modal>
  )
}
