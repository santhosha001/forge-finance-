import { useMemo, useState, type FormEvent } from 'react'
import { FolderTree, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { getIcon, iconNames } from '../lib/icons'
import type { Category, EntryType, Scope } from '../types'
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Modal, PageHeader, Select } from '../components/ui'

const colors = ['#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#f59e0b', '#22c55e', '#14b8a6', '#0ea5e9', '#64748b', '#a855f7']

const blank = (): Omit<Category, 'id'> => ({ name: '', type: 'expense', scope: 'personal', color: '#3b82f6', icon: 'Shapes' })

export function CategoriesPage() {
  const { data, addCategory, updateCategory, deleteCategory, requestConfirm } = useApp()
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<Scope | 'all'>('all')
  const [type, setType] = useState<EntryType | 'all'>('all')
  const [editing, setEditing] = useState<Category | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(blank())
  const [error, setError] = useState('')

  const rows = useMemo(() => data.categories.filter((c) =>
    (!search || c.name.toLowerCase().includes(search.toLowerCase())) &&
    (scope === 'all' || c.scope === scope) && (type === 'all' || c.type === type)), [data.categories, search, scope, type])

  const startCreate = () => { setEditing(null); setForm(blank()); setError(''); setOpen(true) }
  const startEdit = (c: Category) => { setEditing(c); setForm({ name: c.name, type: c.type, scope: c.scope, color: c.color, icon: c.icon }); setError(''); setOpen(true) }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Category name is required'); return }
    if (data.categories.some((c) => c.name.toLowerCase() === form.name.trim().toLowerCase() && c.scope === form.scope && c.type === form.type && c.id !== editing?.id)) {
      setError('A category with this name already exists for that scope and type'); return
    }
    const value = { ...form, name: form.name.trim() }
    if (editing) updateCategory(editing.id, value)
    else addCategory(value)
    setOpen(false)
  }

  return (
    <div className="animate-fade">
      <PageHeader title="Categories" description="Organise transactions with your own business and personal categories." actions={<Button onClick={startCreate}><Plus size={16} /> New category</Button>} />
      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><Input className="pl-9" placeholder="Search categories" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Select className="sm:w-44" value={scope} onChange={(e) => setScope(e.target.value as Scope | 'all')}><option value="all">All scopes</option><option value="business">Business</option><option value="personal">Personal</option></Select>
          <Select className="sm:w-44" value={type} onChange={(e) => setType(e.target.value as EntryType | 'all')}><option value="all">All types</option><option value="expense">Expense</option><option value="income">Income</option></Select>
        </div>
      </Card>

      {rows.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((c) => {
            const Icon = getIcon(c.icon)
            const used = data.transactions.filter((t) => t.categoryId === c.id).length
            return (
              <Card key={c.id} className="p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${c.color}18`, color: c.color }}><Icon size={19} /></div>
                    <div><p className="font-semibold text-slate-800">{c.name}</p><p className="text-xs text-slate-400">{used} transaction{used === 1 ? '' : 's'}</p></div>
                  </div>
                  <div className="flex gap-0.5">
                    <IconButton label={`Edit ${c.name}`} onClick={() => startEdit(c)}><Pencil size={15} /></IconButton>
                    <IconButton label={`Delete ${c.name}`} className="hover:!bg-rose-50 hover:!text-rose-600" onClick={() => requestConfirm(`Delete category “${c.name}”? Transactions using it will become uncategorised.`, () => deleteCategory(c.id))}><Trash2 size={15} /></IconButton>
                  </div>
                </div>
                <div className="mt-4 flex gap-2"><Badge tone={c.scope === 'business' ? 'violet' : 'slate'}>{c.scope}</Badge><Badge tone={c.type === 'income' ? 'green' : 'rose'}>{c.type}</Badge>{c.isDemo ? <Badge>demo</Badge> : null}</div>
              </Card>
            )
          })}
        </div>
      ) : <Card><EmptyState icon={<FolderTree size={22} />} title="No categories found" description="Create a category or adjust your filters." action={<Button onClick={startCreate}><Plus size={14} /> New category</Button>} /></Card>}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit category' : 'New category'} subtitle="Categories are available in transaction forms immediately." footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="category-form">{editing ? 'Save changes' : 'Create category'}</Button></>}>
        <form id="category-form" onSubmit={submit} className="space-y-4">
          <Field label="Name" error={error}><Input autoFocus value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError('') }} placeholder="e.g. Cloud Software" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Scope"><Select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as Scope })}><option value="personal">Personal</option><option value="business">Business</option></Select></Field>
            <Field label="Type"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as EntryType })}><option value="expense">Expense</option><option value="income">Income</option></Select></Field>
          </div>
          <Field label="Colour">
            <div className="flex flex-wrap items-center gap-2">
              {colors.map((color) => <button type="button" key={color} aria-label={`Choose colour ${color}`} onClick={() => setForm({ ...form, color })} className={`h-7 w-7 rounded-full ring-offset-2 transition ${form.color === color ? 'ring-2 ring-slate-900' : ''}`} style={{ background: color }} />)}
              <input type="color" aria-label="Custom colour" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5" />
            </div>
          </Field>
          <Field label="Icon">
            <div className="grid max-h-36 grid-cols-8 gap-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {iconNames.map((name) => {
                const Icon = getIcon(name)
                return <button type="button" key={name} title={name} aria-label={name} onClick={() => setForm({ ...form, icon: name })} className={`flex h-8 w-8 items-center justify-center rounded-md transition ${form.icon === name ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'}`}><Icon size={16} /></button>
              })}
            </div>
          </Field>
        </form>
      </Modal>
    </div>
  )
}
