import { useEffect, useState, type ReactNode } from 'react'
import {
  BarChart3, CalendarClock, CircleDollarSign, Download, FileText, FolderTree, Grid2X2,
  LayoutDashboard, LogOut, Menu, Plus, ReceiptText, Settings, TrendingDown, TrendingUp, Wallet, X,
} from 'lucide-react'
import { useApp } from '../context/AppDataContext'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { Button, IconButton } from './ui'

export type PageId = 'dashboard' | 'bills' | 'transactions' | 'income' | 'expenses' | 'budgets' | 'categories' | 'accounts' | 'recurring' | 'reports' | 'settings'

export const navGroups: Array<{ label: string; items: Array<{ id: PageId; label: string; icon: typeof LayoutDashboard }> }> = [
  { label: 'Client work', items: [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'bills', label: 'Client bills', icon: FileText },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
  ] },
  { label: 'Ledger', items: [
    { id: 'transactions', label: 'All entries', icon: ReceiptText },
    { id: 'income', label: 'Payments in', icon: TrendingUp },
    { id: 'expenses', label: 'Payments out', icon: TrendingDown },
    { id: 'accounts', label: 'Accounts', icon: Wallet },
  ] },
  { label: 'Plan & setup', items: [
    { id: 'budgets', label: 'Budgets', icon: CircleDollarSign },
    { id: 'recurring', label: 'Recurring', icon: CalendarClock },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'settings', label: 'Settings', icon: Settings },
  ] },
]

export const pageTitles: Record<PageId, string> = {
  dashboard: 'Overview',
  bills: 'Client bills',
  transactions: 'All entries',
  income: 'Payments in',
  expenses: 'Payments out',
  budgets: 'Budgets',
  categories: 'Categories',
  accounts: 'Accounts',
  recurring: 'Recurring',
  reports: 'Reports',
  settings: 'Settings',
}

function LedgerMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3 5.5h12M3 9h12M3 12.5h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'FF'
  return parts.map((w) => w[0]).join('').slice(0, 2).toUpperCase()
}

function SidebarContent({ page, onNavigate }: { page: PageId; onNavigate: (p: PageId) => void }) {
  const { data } = useApp()
  return (
    <div className="flex h-full flex-col bg-rail text-[#cfc5b4]">
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-rail-line px-4">
        <span className="text-[#e9dfcc]"><LedgerMark /></span>
        <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#f4ecdd]">Forge <span className="font-normal text-[#9b9282]">Finance</span></span>
      </div>
      <nav className="flex-1 overflow-y-auto px-2.5 py-4">
        {navGroups.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-1.5 px-2.5 text-[10.5px] font-medium text-[#837a6a]">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map(({ id, label, icon: Icon }) => {
                const on = page === id
                return (
                  <button
                    key={id}
                    onClick={() => onNavigate(id)}
                    aria-current={on ? 'page' : undefined}
                    className={`relative flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-[12.5px] transition-colors duration-150 ${on ? 'bg-sheet/[0.07] font-medium text-[#f4ecdd]' : 'text-[#b3a996] hover:bg-sheet/[0.04] hover:text-[#f4ecdd]'}`}
                  >
                    {on ? <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-stamp" aria-hidden="true" /> : null}
                    <Icon size={15} strokeWidth={1.8} className={on ? 'text-[#f4ecdd]' : 'text-[#8d8474]'} />
                    <span className="truncate">{label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-rail-line p-3">
        <div className="flex items-center gap-2.5 rounded-md bg-rail-2 px-3 py-2.5">
          <span className="mono flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-[10px] text-[#e9dfcc]">{initialsOf(data.businessName)}</span>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-medium text-[#efe7d7]">{data.businessName || 'Workspace'}</p>
            <p className="truncate text-[10.5px] text-[#8d8474]">Personal + Business</p>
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
    { id: 'bills' as PageId, label: 'Bills', icon: FileText },
    { id: 'reports' as PageId, label: 'Reports', icon: BarChart3 },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-sheet lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Mobile navigation">
      <div className="relative mx-auto grid h-[62px] max-w-md grid-cols-5 items-center px-2">
        {items.slice(0, 2).map(({ id, label, icon: Icon }) => {
          const on = page === id
          return (
            <button key={id} onClick={() => onNavigate(id)} className={`flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${on ? 'text-stamp' : 'text-ink-3'}`} aria-current={on ? 'page' : undefined}>
              <Icon size={20} strokeWidth={on ? 2.2 : 1.8} />{label}
            </button>
          )
        })}
        <div className="relative h-full">
          <button onClick={() => openTransactionForm()} aria-label="Add entry" className="absolute left-1/2 top-1/2 flex h-13 w-13 -translate-x-1/2 -translate-y-[68%] items-center justify-center rounded-full border-4 border-sheet bg-ink text-paper transition active:scale-95">
            <Plus size={22} />
          </button>
          <span className="absolute inset-x-0 bottom-1 text-center text-[9px] font-medium text-ink-3">Add</span>
        </div>
        {items.slice(2).map(({ id, label, icon: Icon }) => {
          const on = page === id
          return (
            <button key={id} onClick={() => onNavigate(id)} className={`flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${on ? 'text-stamp' : 'text-ink-3'}`} aria-current={on ? 'page' : undefined}>
              <Icon size={20} strokeWidth={on ? 2.2 : 1.8} />{label}
            </button>
          )
        })}
        <button onClick={onMore} className={`flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium ${!['dashboard', 'bills', 'reports'].includes(page) ? 'text-stamp' : 'text-ink-3'}`}>
          <Grid2X2 size={20} strokeWidth={1.8} />More
        </button>
      </div>
    </nav>
  )
}

export function Layout({ page, onNavigate, children }: { page: PageId; onNavigate: (p: PageId) => void; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { data, saving, user, signOut, openTransactionForm } = useApp()
  const { canInstall, install } = useInstallPrompt()

  useEffect(() => { setMobileOpen(false) }, [page])

  return (
    <div className="min-h-screen bg-paper">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] lg:block">
        <SidebarContent page={page} onNavigate={onNavigate} />
      </aside>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade bg-ink/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-[264px] animate-drawer"><SidebarContent page={page} onNavigate={onNavigate} /></aside>
          <IconButton label="Close menu" onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 z-50 bg-sheet/10 text-[#e9dfcc] hover:bg-sheet/15 hover:text-white"><X size={19} /></IconButton>
        </div>
      ) : null}
      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-rule bg-paper/90 px-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <IconButton label="Open menu" onClick={() => setMobileOpen(true)} className="lg:hidden"><Menu size={19} /></IconButton>
            <p className="min-w-0 truncate text-[12.5px] text-ink-3">
              <span className="hidden sm:inline">{data.businessName || 'Workspace'}</span><span className="hidden sm:inline"> / </span><span className="font-medium text-ink">{pageTitles[page]}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {data.demoData ? <span className="hidden rounded-[4px] border border-clay/25 bg-clay-soft px-1.5 py-px text-[10.5px] font-medium text-clay sm:inline-flex">Demo data</span> : null}
            <span className="hidden items-center gap-1.5 text-[11px] text-ink-3 sm:inline-flex">
              <span className={`h-1.5 w-1.5 rounded-full ${saving ? 'animate-pulse-soft bg-clay' : 'bg-moss'}`} />
              {saving ? 'Saving…' : 'All changes saved'}
            </span>
            {canInstall ? <IconButton label="Install app" onClick={() => void install()} className="sm:hidden"><Download size={17} /></IconButton> : null}
            {canInstall ? <Button variant="outline" size="sm" onClick={() => void install()} className="hidden sm:inline-flex"><Download size={14} /> Install app</Button> : null}
            {user ? <IconButton label="Sign out" onClick={() => void signOut()}><LogOut size={15} /></IconButton> : null}
            <Button onClick={() => openTransactionForm()} size="sm"><Plus size={14} /> <span className="hidden sm:inline">Add entry</span></Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 pb-28 md:px-8 md:py-7 lg:pb-8">{children}</main>
      </div>
      <BottomNav page={page} onNavigate={onNavigate} onMore={() => setMobileOpen(true)} />
    </div>
  )
}
