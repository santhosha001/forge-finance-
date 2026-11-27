import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowLeftRight, BarChart3, CalendarClock, CircleDollarSign, Download, FolderTree, Grid2X2,
  LayoutDashboard, Menu, Plus, ReceiptText, Settings, TrendingDown, TrendingUp, Wallet, X,
} from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { Button, IconButton } from './ui'

export type PageId = 'dashboard' | 'transactions' | 'income' | 'expenses' | 'budgets' | 'categories' | 'accounts' | 'recurring' | 'reports' | 'settings'

export const navGroups: Array<{ label: string; items: Array<{ id: PageId; label: string; icon: typeof LayoutDashboard }> }> = [
  { label: 'Overview', items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }, { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 }] },
  { label: 'Money', items: [
    { id: 'transactions', label: 'Transactions', icon: ReceiptText },
    { id: 'income', label: 'Income', icon: TrendingUp },
    { id: 'expenses', label: 'Expenses', icon: TrendingDown },
    { id: 'budgets', label: 'Budgets', icon: CircleDollarSign },
    { id: 'accounts', label: 'Accounts', icon: Wallet },
    { id: 'recurring', label: 'Recurring Transactions', icon: CalendarClock },
  ] },
  { label: 'Manage', items: [
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'settings', label: 'Settings', icon: Settings },
  ] },
]

export const pageTitles: Record<PageId, string> = {
  dashboard: 'Dashboard', transactions: 'Transactions', income: 'Income', expenses: 'Expenses',
  budgets: 'Budgets', categories: 'Categories', accounts: 'Accounts', recurring: 'Recurring Transactions',
  reports: 'Reports & Analytics', settings: 'Settings',
}

function SidebarContent({ page, onNavigate }: { page: PageId; onNavigate: (p: PageId) => void }) {
  const { data } = useApp()
  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="flex h-[72px] items-center gap-3 border-b border-white/10 px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-900/30">
          <ArrowLeftRight size={18} strokeWidth={2.5} />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-[0.14em] text-white">FORGE</p>
          <p className="text-[11px] tracking-[0.12em] text-slate-500">FINANCE</p>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {navGroups.map((group) => (
          <div key={group.label} className="mb-6">
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">{group.label}</p>
            <div className="space-y-1">
              {group.items.map(({ id, label, icon: Icon }) => (
                <button key={id} onClick={() => onNavigate(id)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${page === id ? 'bg-blue-600/15 font-medium text-blue-300 ring-1 ring-inset ring-blue-500/20' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                  <Icon size={17} strokeWidth={1.8} />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-bold text-white">FM</div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{data.businessName || 'Workspace'}</p>
            <p className="truncate text-[11px] text-slate-500">Personal + Business</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function BottomNav({ page, onNavigate, onMore }: { page: PageId; onNavigate: (p: PageId) => void; onMore: () => void }) {
  const { openTransactionForm } = useApp()
  const items = [
    { id: 'dashboard' as PageId, label: 'Home', icon: LayoutDashboard },
    { id: 'transactions' as PageId, label: 'Activity', icon: ReceiptText },
    { id: 'reports' as PageId, label: 'Reports', icon: BarChart3 },
  ]
  const active = 'text-blue-600'
  const idle = 'text-slate-400'
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Mobile navigation">
      <div className="relative mx-auto grid h-[66px] max-w-md grid-cols-5 items-center px-2">
        {items.slice(0, 2).map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => onNavigate(id)} className={`flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium ${page === id ? active : idle}`}>
            <Icon size={21} strokeWidth={page === id ? 2.4 : 1.8} />{label}
          </button>
        ))}
        <div className="relative h-full">
          <button onClick={() => openTransactionForm()} aria-label="Quick add transaction" className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-[70%] items-center justify-center rounded-full bg-slate-900 text-white shadow-lg shadow-slate-900/25 ring-4 ring-white transition active:scale-95">
            <Plus size={24} />
          </button>
          <span className="absolute inset-x-0 bottom-1 text-center text-[9px] font-medium text-slate-400">Add</span>
        </div>
        {items.slice(2).map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => onNavigate(id)} className={`flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium ${page === id ? active : idle}`}>
            <Icon size={21} strokeWidth={page === id ? 2.4 : 1.8} />{label}
          </button>
        ))}
        <button onClick={onMore} className={`flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium ${!['dashboard', 'transactions', 'reports'].includes(page) ? active : idle}`}>
          <Grid2X2 size={21} strokeWidth={1.8} />More
        </button>
      </div>
    </nav>
  )
}

export function Layout({ page, onNavigate, children }: { page: PageId; onNavigate: (p: PageId) => void; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { data, saving, openTransactionForm } = useApp()
  const { canInstall, install } = useInstallPrompt()

  useEffect(() => { setMobileOpen(false) }, [page])

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block">
        <SidebarContent page={page} onNavigate={onNavigate} />
      </aside>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-[270px] animate-drawer"><SidebarContent page={page} onNavigate={onNavigate} /></aside>
          <IconButton label="Close menu" onClick={() => setMobileOpen(false)} className="absolute right-4 top-4 z-50 !bg-white/10 !text-white"><X size={20} /></IconButton>
        </div>
      ) : null}
      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <IconButton label="Open menu" onClick={() => setMobileOpen(true)} className="lg:hidden"><Menu size={20} /></IconButton>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Workspace</p>
              <p className="truncate text-sm font-semibold text-slate-800">{pageTitles[page]}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {data.demoData ? <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200 sm:inline-flex">Demo data</span> : null}
            <span className="hidden text-xs text-slate-400 sm:inline">{saving ? 'Saving…' : 'All changes saved'}</span>
            {canInstall ? <IconButton label="Install app" onClick={() => void install()} className="sm:hidden"><Download size={18} /></IconButton> : null}
            {canInstall ? <Button variant="outline" size="sm" onClick={() => void install()} className="hidden sm:inline-flex"><Download size={15} /> Install app</Button> : null}
            <Button onClick={() => openTransactionForm()} size="sm"><Plus size={15} /> <span className="hidden sm:inline">Quick Add</span></Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 pb-28 md:px-8 md:py-7 lg:pb-7">{children}</main>
      </div>
      <BottomNav page={page} onNavigate={onNavigate} onMore={() => setMobileOpen(true)} />
    </div>
  )
}
