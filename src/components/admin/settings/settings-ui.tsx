'use client'

import type { ElementType, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Kit visuel de l'écran Paramètres : carte de section, interrupteur, champ, ligne de réglage.
 */

export const SETTINGS_CARD = 'bg-white rounded-2xl border border-zinc-200/70 shadow-sm'

export const SETTINGS_INPUT =
  'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-400/40 disabled:bg-zinc-50 disabled:text-zinc-500'

export const SETTINGS_LABEL = 'mb-1.5 block text-xs font-medium text-zinc-600'

export type SettingsTone = 'emerald' | 'sky' | 'amber' | 'violet' | 'rose' | 'indigo' | 'teal' | 'zinc'

const TONES: Record<SettingsTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  sky: 'bg-sky-50 text-sky-600 ring-sky-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  violet: 'bg-violet-50 text-violet-600 ring-violet-100',
  rose: 'bg-rose-50 text-rose-600 ring-rose-100',
  indigo: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
  teal: 'bg-teal-50 text-teal-600 ring-teal-100',
  zinc: 'bg-zinc-50 text-zinc-500 ring-zinc-100',
}

export function SettingsIcon({ icon: Icon, tone = 'emerald' }: { icon: ElementType; tone?: SettingsTone }) {
  return (
    <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1', TONES[tone])}>
      <Icon className="h-[18px] w-[18px]" aria-hidden />
    </span>
  )
}

/** Carte de réglages : en-tête (icône, titre, description, action) + corps. */
export function SettingsCard({
  id, icon, tone, title, description, action, children, className, bodyClassName,
}: {
  id?: string
  icon: ElementType
  tone?: SettingsTone
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section id={id} className={cn(SETTINGS_CARD, 'scroll-mt-24 overflow-hidden', className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <SettingsIcon icon={icon} tone={tone} />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
            {description && <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">{description}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className={cn('px-5 py-4', bodyClassName)}>{children}</div>
    </section>
  )
}

/** Interrupteur accessible (case à cocher stylée en bouton coulissant). */
export function SettingsSwitch({
  checked, onChange, disabled, label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  label?: string
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden
        className={cn(
          'h-6 w-11 rounded-full transition-colors',
          'peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 peer-focus-visible:ring-offset-2',
          checked ? 'bg-emerald-600' : 'bg-zinc-200',
          disabled && 'opacity-50',
        )}
      />
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-transform',
          checked && 'translate-x-5',
        )}
      />
    </span>
  )
}

/** Ligne de réglage : libellé + description à gauche, interrupteur à droite, toujours alignés. */
export function SettingsToggleRow({
  label, description, checked, onChange, disabled, icon: Icon,
}: {
  label: string
  description?: ReactNode
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  icon?: ElementType
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center justify-between gap-4 py-3 first:pt-0 last:pb-0',
        disabled && 'cursor-not-allowed',
      )}
    >
      <span className="flex min-w-0 items-start gap-2.5">
        {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />}
        <span className="min-w-0">
          <span className="block text-sm font-medium text-zinc-800">{label}</span>
          {description && <span className="mt-0.5 block text-xs leading-relaxed text-zinc-500">{description}</span>}
        </span>
      </span>
      <SettingsSwitch checked={checked} onChange={onChange} disabled={disabled} label={label} />
    </label>
  )
}

export function SettingsField({
  label, hint, children, className,
}: {
  label: ReactNode
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      <span className={SETTINGS_LABEL}>{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-relaxed text-zinc-400">{hint}</span>}
    </label>
  )
}

/** Titre de groupe dans la colonne principale (Établissement, Finance…). */
export function SettingsGroupTitle({ icon: Icon, title, description }: { icon: ElementType; title: string; description?: string }) {
  return (
    <div className="flex items-center gap-2 pt-2">
      <Icon className="h-4 w-4 text-emerald-600" aria-hidden />
      <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">{title}</h2>
      {description && <span className="hidden text-xs text-zinc-400 sm:inline">— {description}</span>}
      <span className="ml-2 h-px flex-1 bg-zinc-200" aria-hidden />
    </div>
  )
}
