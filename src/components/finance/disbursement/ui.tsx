'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { TONE_BADGE, levelLabel, statusLabel, statusTone, formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import type { ApprovalLevel, DisbursementCurrency, DisbursementStatus } from '@/lib/finance/disbursements/types'

/** Kit visuel des décaissements : badges, montant, carte, ligne d'information. */

export const DD_CARD = 'rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-14px_rgba(0,0,0,0.10)]'
export const DD_INPUT =
  'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-emerald-300 focus:outline-none focus:ring-4 focus:ring-emerald-500/10 disabled:bg-zinc-50 disabled:text-zinc-500'
export const DD_LABEL = 'mb-1.5 block text-xs font-medium text-zinc-600'
export const DD_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50'
export const DD_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50'
export const DD_BTN_DANGER =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 shadow-sm transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50'

export function StatusBadge({ status, className }: { status: DisbursementStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset', TONE_BADGE[statusTone(status)], className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {statusLabel(status)}
    </span>
  )
}

export function LevelBadge({ level }: { level: ApprovalLevel | null }) {
  if (!level) return null
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset',
        level === 'PROMOTER' ? 'bg-violet-50 text-violet-700 ring-violet-200' : 'bg-zinc-50 text-zinc-600 ring-zinc-200',
      )}
    >
      {levelLabel(level)}
    </span>
  )
}

export function Amount({ value, currency, className }: { value: number; currency: DisbursementCurrency; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{formatAmount(value, currency)}</span>
}

export function InfoRow({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 py-2.5', className)}>
      <dt className="shrink-0 text-sm text-zinc-500">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-zinc-900">{children}</dd>
    </div>
  )
}

export function SectionTitle({ step, title, hint }: { step?: number; title: string; hint?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      {step != null && (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white shadow-sm">{step}</span>
      )}
      <div>
        <h2 className="text-[15px] font-semibold text-zinc-900">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-zinc-500">{hint}</p>}
      </div>
    </div>
  )
}

export function Notice({ tone = 'zinc', icon: Icon, children }: { tone?: 'zinc' | 'amber' | 'rose' | 'emerald' | 'sky'; icon?: React.ElementType; children: ReactNode }) {
  const tones = {
    zinc: 'border-zinc-200 bg-zinc-50 text-zinc-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    rose: 'border-rose-200 bg-rose-50 text-rose-800',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    sky: 'border-sky-200 bg-sky-50 text-sky-800',
  }
  return (
    <div className={cn('flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm', tones[tone])}>
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export const fmtDate = (iso: string | null | undefined, withTime = true) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : '—'
