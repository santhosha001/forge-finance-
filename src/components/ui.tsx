import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { formatMoney } from '../lib/format'

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-[8px] border border-rule bg-sheet', className)}>{children}</div>
}

export function PanelHead({ title, meta, action }: { title: string; meta?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h3 className="text-[12px] font-semibold tracking-[-0.005em] text-ink">{title}</h3>
      {meta ? <span className="eyebrow mono shrink-0">{meta}</span> : null}
      {action}
    </div>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
  size?: 'sm' | 'md'
}

const buttonBase =
  'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45'

export function Button({ variant = 'primary', size = 'md', className = '', children, ...props }: ButtonProps) {
  const variants = {
    primary: 'bg-stamp text-[#fff8f4] hover:bg-stamp-deep',
    secondary: 'bg-ink text-paper hover:bg-[#2b251d]',
    ghost: 'text-ink-2 hover:bg-ink/[0.05] hover:text-ink',
    danger: 'border border-stamp/35 bg-stamp-soft text-stamp hover:bg-stamp hover:text-[#fff8f4]',
    outline: 'border border-rule-strong bg-transparent text-ink-2 hover:border-ink/40 hover:bg-ink/[0.035] hover:text-ink',
  }
  const sizes = { sm: 'h-8 px-3 text-[12px]', md: 'h-9 px-3.5 text-[13px]' }
  return (
    <button className={cn(buttonBase, variants[variant], sizes[size], className)} {...props}>
      {children}
    </button>
  )
}

export function IconButton({ label, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn('inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-3 transition-[background-color,color] duration-150 hover:bg-ink/[0.06] hover:text-ink', className)}
      {...props}
    />
  )
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'blue' | 'green' | 'amber' | 'rose' | 'violet' }) {
  const tones = {
    slate: 'border-rule bg-ink/[0.04] text-ink-2',
    blue: 'border-rule-strong bg-transparent text-ink-2',
    green: 'border-moss/25 bg-moss-soft text-moss',
    amber: 'border-clay/25 bg-clay-soft text-clay',
    rose: 'border-stamp/25 bg-stamp-soft text-stamp',
    violet: 'border-ink/15 bg-ink/[0.06] text-ink',
  }
  return <span className={cn('inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-px text-[10.5px] font-medium leading-[1.5]', tones[tone])}>{children}</span>
}

export function Field({ label, hint, error, children, className = '' }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-[11.5px] font-medium text-ink-3">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-stamp">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-3">{hint}</span> : null}
    </label>
  )
}

const controlClass =
  'w-full rounded-md border border-rule-strong bg-sheet px-2.5 py-2 text-[13px] text-ink outline-none transition-colors placeholder:text-ink-3/60 focus:border-ink/50 focus:ring-2 focus:ring-ink/[0.08] disabled:bg-ink/[0.03] disabled:text-ink-3'

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlClass, className)} {...props} />
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(controlClass, className)} {...props}>
      {children}
    </select>
  )
}

export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlClass, 'min-h-20 resize-y', className)} {...props} />
}

export function Modal({ open, onClose, title, subtitle, children, footer, width = 'max-w-lg' }: {
  open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; width?: string
}) {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', handler); document.body.style.overflow = '' }
  }, [open, onClose])

  if (!open) return null
  // A portal keeps dialogs above the sidebar no matter which page renders them.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 animate-fade bg-ink/45" onClick={onClose} />
      <div className={cn('relative z-10 max-h-[92vh] w-full animate-modal overflow-hidden rounded-[8px] border border-rule-strong bg-sheet', width)} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
            {subtitle ? <p className="mt-1 text-[12.5px] text-ink-3">{subtitle}</p> : null}
          </div>
          <IconButton label="Close" onClick={onClose}><X size={17} /></IconButton>
        </div>
        <div className="max-h-[68vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex items-center justify-end gap-2 border-t border-rule bg-paper/60 px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-md border border-rule bg-paper text-ink-3">{icon}</div>
      <p className="text-[13.5px] font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-3">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-rule pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mono mb-1.5">{eyebrow}</p> : null}
        <h1 className="text-[25px] font-medium leading-tight tracking-[-0.015em] text-ink">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-3">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/** Currency figure that eases to its new value; still with prefers-reduced-motion. */
export function AnimatedMoney({ value, currency = 'INR', className }: { value: number; currency?: string; className?: string }) {
  const [display, setDisplay] = useState(0)
  const fromRef = useRef(0)

  useEffect(() => {
    const from = fromRef.current
    const to = value
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || from === to) {
      setDisplay(to)
      fromRef.current = to
      return
    }
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 650)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(from + (to - from) * eased)
      if (t < 1) frame = requestAnimationFrame(tick)
      else fromRef.current = to
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <span className={cn('mono', className)}>{formatMoney(display, currency)}</span>
}
