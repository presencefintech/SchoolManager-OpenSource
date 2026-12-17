'use client'

import type { ElementType, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Briques visuelles communes de l'écran Factures & frais : même carte, même en-tête de section,
 * mêmes en-têtes de colonnes et même état vide dans tous les onglets.
 */

export const FINANCE_CARD = 'bg-white rounded-2xl border border-zinc-200/70 shadow-sm'

/** Cellule d'en-tête de tableau (aligner avec `text-left` / `text-right`). */
export const FINANCE_TH = 'px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-zinc-500'

export const FINANCE_THEAD_ROW = 'border-b border-zinc-100 bg-zinc-50/60'

export const FINANCE_ROW = 'border-b border-zinc-50 last:border-0 hover:bg-zinc-50/50 transition-colors'

/** Champ de saisie / liste déroulante standard. */
export const FINANCE_INPUT =
  'rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-400'

export const FINANCE_BTN_PRIMARY =
  'inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50'

export const FINANCE_BTN_SECONDARY =
  'inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50'

export function FinanceSectionHeader({
  icon: Icon, title, subtitle, action, tone = 'zinc', className,
}: {
  icon: ElementType
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  tone?: 'zinc' | 'emerald' | 'amber'
  className?: string
}) {
  const tones = {
    zinc: 'bg-zinc-50 text-zinc-500 ring-zinc-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  }
  return (
    <div className={cn('px-5 py-4 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1', tones[tone])}>
          <Icon size={15} />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
          {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

export function FinanceEmptyState({
  icon: Icon, message, hint,
}: {
  icon: ElementType
  message: ReactNode
  hint?: ReactNode
}) {
  return (
    <div className="py-12 px-5 text-center">
      <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-50 ring-1 ring-zinc-100">
        <Icon size={22} className="text-zinc-300" />
      </span>
      <p className="text-sm font-medium text-zinc-500">{message}</p>
      {hint && <p className="mt-1 text-xs text-zinc-400">{hint}</p>}
    </div>
  )
}

export function FinanceTableSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="p-5 space-y-2" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-zinc-100" />
      ))}
    </div>
  )
}
