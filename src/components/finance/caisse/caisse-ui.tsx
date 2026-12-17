'use client'

import type { ElementType, ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Coins, Info, XCircle } from 'lucide-react'
import { formatMoney } from '@/lib/finance/currency'
import { buildDenomSheet, denomsFor } from '@/lib/finance/cash-session.utils'
import type { TenderCurrency } from '@/lib/finance/congo-money.utils'
import { cn } from '@/lib/utils'

/** Kit visuel de l'écran Caisse guichet. */

export const DESK_SPECIALTY_LABEL: Record<string, string> = {
  ENROLLMENT: 'Inscriptions',
  TUITION: 'Scolarité',
  MOBILE_MONEY: 'Mobile money / banque',
  GENERAL: 'Général',
}

export const CAISSE_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-emerald-700 hover:to-teal-600 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

export const CAISSE_BTN_DANGER =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

export const CAISSE_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50/60 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-40'

const NOTICE_TONES = {
  info: { box: 'border-sky-100 bg-sky-50 text-sky-900', icon: Info },
  success: { box: 'border-emerald-100 bg-emerald-50 text-emerald-800', icon: CheckCircle2 },
  warn: { box: 'border-amber-100 bg-amber-50 text-amber-900', icon: AlertTriangle },
  danger: { box: 'border-rose-100 bg-rose-50 text-rose-700', icon: XCircle },
} as const

export type NoticeTone = keyof typeof NOTICE_TONES

/** Bandeau d'information uniforme (succès, alerte, erreur). */
export function CaisseNotice({
  tone,
  icon,
  title,
  children,
  className,
}: {
  tone: NoticeTone
  icon?: ElementType
  title?: ReactNode
  children?: ReactNode
  className?: string
}) {
  const Icon = icon ?? NOTICE_TONES[tone].icon
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs', NOTICE_TONES[tone].box, className)}
    >
      <Icon className="mt-px h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className="text-sm font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  )
}

/** Comptage par coupures : une pastille par billet / pièce, total en direct. */
export function DenomPad({
  currency,
  counts,
  onChange,
  fxHint,
}: {
  currency: TenderCurrency
  counts: Record<number, number>
  onChange: (next: Record<number, number>) => void
  fxHint?: string
}) {
  const denoms = denomsFor(currency)
  const total = buildDenomSheet(currency, counts).total
  const isUsd = currency === 'USD'

  return (
    <div
      className={cn(
        'rounded-2xl border p-3.5',
        isUsd ? 'border-emerald-100 bg-emerald-50/40' : 'border-amber-100 bg-amber-50/40',
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
          <span
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg ring-1',
              isUsd ? 'bg-white text-emerald-600 ring-emerald-100' : 'bg-white text-amber-600 ring-amber-100',
            )}
          >
            <Coins className="h-3.5 w-3.5" aria-hidden />
          </span>
          {isUsd ? 'Billetage dollars (USD)' : 'Billetage francs (FC)'}
        </p>
        <p
          className={cn(
            'rounded-lg bg-white px-2.5 py-1 text-sm font-bold tabular-nums ring-1',
            isUsd ? 'text-emerald-700 ring-emerald-100' : 'text-amber-700 ring-amber-100',
          )}
        >
          {formatMoney(total, currency)}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {denoms.map((denom) => {
          const count = counts[denom] || 0
          return (
            <label
              key={denom}
              className={cn(
                'group cursor-text rounded-xl border bg-white px-2.5 py-2 transition-colors focus-within:ring-2',
                count > 0
                  ? isUsd
                    ? 'border-emerald-300 focus-within:ring-emerald-300/60'
                    : 'border-amber-300 focus-within:ring-amber-300/60'
                  : 'border-zinc-200 hover:border-zinc-300 focus-within:ring-emerald-300/50',
              )}
            >
              <span className="block text-[11px] font-medium text-zinc-500">{formatMoney(denom, currency)}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={counts[denom] || ''}
                onChange={(e) =>
                  onChange({
                    ...counts,
                    [denom]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                  })
                }
                aria-label={`Nombre de ${formatMoney(denom, currency)}`}
                className="mt-0.5 w-full bg-transparent text-base font-semibold tabular-nums text-zinc-900 outline-none placeholder:text-zinc-300"
                placeholder="0"
              />
            </label>
          )
        })}
      </div>
      {fxHint ? <p className="mt-2 text-[11px] text-zinc-500">{fxHint}</p> : null}
    </div>
  )
}
