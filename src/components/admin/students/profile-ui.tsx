'use client'

import type { ElementType, ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Kit visuel de la fiche élève : mêmes cartes, en-têtes, champs, boutons et fenêtres
 * dans tous les onglets (Dossier, Finance, Récupération, Parcours…).
 */

export const PROFILE_CARD = 'bg-white rounded-2xl border border-zinc-200/70 shadow-sm'

/** Sous-bloc à l'intérieur d'une carte (élément de liste, encadré). */
export const PROFILE_TILE = 'rounded-xl border border-zinc-200/70 bg-white'

export const PROFILE_INPUT =
  'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-400/40 disabled:bg-zinc-50 disabled:text-zinc-500'

export const PROFILE_LABEL = 'block text-[11px] font-medium uppercase tracking-wide text-zinc-500 mb-1.5'

export const PROFILE_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50'

export const PROFILE_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50'

export const PROFILE_BTN_DANGER =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50'

export const PROFILE_BTN_ICON =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-50'

export type ProfileTone = 'zinc' | 'emerald' | 'sky' | 'amber' | 'red' | 'indigo' | 'violet'

const ICON_TONES: Record<ProfileTone, string> = {
  zinc: 'bg-zinc-50 text-zinc-500 ring-zinc-100',
  emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  sky: 'bg-sky-50 text-sky-600 ring-sky-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  red: 'bg-red-50 text-red-500 ring-red-100',
  indigo: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
  violet: 'bg-violet-50 text-violet-600 ring-violet-100',
}

const PILL_TONES: Record<ProfileTone, string> = {
  zinc: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
  amber: 'bg-amber-50 text-amber-800 ring-amber-100',
  red: 'bg-red-50 text-red-700 ring-red-100',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
  violet: 'bg-violet-50 text-violet-700 ring-violet-100',
}

export function ProfileIcon({ icon: Icon, tone = 'zinc', size = 'md' }: { icon: ElementType; tone?: ProfileTone; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center ring-1',
        size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-9 w-9 rounded-xl',
        ICON_TONES[tone],
      )}
    >
      <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'} aria-hidden />
    </span>
  )
}

export function ProfileCardHeader({
  icon, title, subtitle, action, tone = 'zinc', className,
}: {
  icon: ElementType
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  tone?: ProfileTone
  className?: string
}) {
  return (
    <div className={cn('px-5 py-4 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <ProfileIcon icon={icon} tone={tone} />
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
          {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  )
}

/** Carte complète : en-tête + corps. */
export function ProfileCard({
  icon, title, subtitle, action, tone, children, id, className, bodyClassName, flush,
}: {
  icon: ElementType
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  tone?: ProfileTone
  children: ReactNode
  id?: string
  className?: string
  bodyClassName?: string
  /** Corps sans marge intérieure (tableaux, listes bord à bord). */
  flush?: boolean
}) {
  return (
    <section id={id} className={cn(PROFILE_CARD, 'overflow-hidden scroll-mt-20', className)}>
      <ProfileCardHeader icon={icon} title={title} subtitle={subtitle} action={action} tone={tone} />
      <div className={cn(!flush && 'p-5', bodyClassName)}>{children}</div>
    </section>
  )
}

export function ProfilePill({ tone = 'zinc', children, className }: { tone?: ProfileTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1', PILL_TONES[tone], className)}>
      {children}
    </span>
  )
}

export function ProfileEmpty({ icon: Icon, message, hint, action }: { icon: ElementType; message: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 px-5 py-8 text-center">
      <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white ring-1 ring-zinc-200">
        <Icon size={20} className="text-zinc-300" />
      </span>
      <p className="text-sm font-medium text-zinc-600">{message}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-400">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

export function ProfileNotice({
  tone = 'zinc', icon: Icon, children, className,
}: {
  tone?: 'zinc' | 'emerald' | 'sky' | 'amber' | 'red'
  icon?: ElementType
  children: ReactNode
  className?: string
}) {
  const tones = {
    zinc: 'bg-zinc-50 text-zinc-700 ring-zinc-200/70',
    emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-100',
    sky: 'bg-sky-50 text-sky-800 ring-sky-100',
    amber: 'bg-amber-50 text-amber-900 ring-amber-100',
    red: 'bg-red-50 text-red-800 ring-red-100',
  }
  return (
    <div className={cn('flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs ring-1', tones[tone], className)}>
      {Icon && <Icon size={14} className="mt-px shrink-0" />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Fenêtre de saisie (radiation, convocation, sortie, biométrie…). */
export function ProfileModal({
  icon, title, subtitle, tone = 'emerald', onClose, children, footer, size = 'md',
}: {
  icon: ElementType
  title: ReactNode
  subtitle?: ReactNode
  tone?: ProfileTone
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'md' | 'lg'
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl ring-1 ring-zinc-200 sm:rounded-2xl',
          size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <ProfileIcon icon={icon} tone={tone} />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-zinc-900">{title}</h2>
              {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className={PROFILE_BTN_ICON}>
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3">{footer}</div>
        )}
      </div>
    </div>
  )
}
