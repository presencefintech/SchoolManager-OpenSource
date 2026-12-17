'use client'

import type { ElementType, ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Kit visuel des écrans de liste (Élèves, Inscriptions) : bandeau, indicateurs, onglets,
 * tableau à colonnes fixes et cellules dont le texte rétrécit quand il est long.
 */

export const LIST_CARD = 'bg-white rounded-2xl border border-zinc-200/70 shadow-sm overflow-hidden'

/** En-tête de colonne. */
export const LIST_TH = 'px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-zinc-500'

export const LIST_ROW = 'border-b border-zinc-100 last:border-0 transition-colors hover:bg-emerald-50/30'

/**
 * Taille de police selon la longueur du texte : un nom long passe en 13 puis 12 px
 * au lieu d'élargir la colonne ou de passer à la ligne.
 */
export function fitTextClass(text: string | null | undefined, steps: [number, number] = [24, 34]): string {
  const len = (text ?? '').length
  if (len <= steps[0]) return 'text-sm'
  if (len <= steps[1]) return 'text-[13px]'
  return 'text-xs'
}

export function initialsOf(name?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0][0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : ''
  return (first + last).toUpperCase()
}

/** Avatar à initiales, couleur stable selon le nom. */
export function Avatar({ name, tone }: { name?: string | null; tone?: 'red' | 'emerald' }) {
  const palette = [
    'from-emerald-100 to-teal-50 text-emerald-800 ring-emerald-200/70',
    'from-cyan-100 to-sky-50 text-cyan-800 ring-cyan-200/70',
    'from-violet-100 to-indigo-50 text-violet-800 ring-violet-200/70',
    'from-amber-100 to-orange-50 text-amber-800 ring-amber-200/70',
    'from-rose-100 to-pink-50 text-rose-800 ring-rose-200/70',
  ]
  const hash = [...(name ?? '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const cls =
    tone === 'red'
      ? 'from-red-100 to-rose-50 text-red-700 ring-red-200/70'
      : tone === 'emerald'
        ? palette[0]
        : palette[hash % palette.length]
  return (
    <span
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-bold ring-1',
        cls,
      )}
      aria-hidden
    >
      {initialsOf(name)}
    </span>
  )
}

/** Texte tronqué proprement, complet au survol, taille adaptée à la longueur. */
export function FitText({
  text, className, steps, fallback = '—',
}: {
  text?: string | null
  className?: string
  steps?: [number, number]
  fallback?: string
}) {
  if (!text) return <span className="text-zinc-300">{fallback}</span>
  return (
    <span className={cn('block truncate', fitTextClass(text, steps), className)} title={text}>
      {text}
    </span>
  )
}

export function ClassPill({ name }: { name?: string | null }) {
  if (!name) return <span className="text-xs text-zinc-300">—</span>
  return (
    <span
      className={cn(
        'inline-block max-w-full truncate rounded-lg bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 align-middle',
        name.length > 16 ? 'text-[11px]' : 'text-xs',
      )}
      title={name}
    >
      {name}
    </span>
  )
}

export function StatusPill({ label, className }: { label: string; className: string }) {
  return (
    <span className={cn('inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ring-black/5', className)}>
      {label}
    </span>
  )
}

export function ListHero({
  eyebrow, title, subtitle, actions, children,
}: {
  eyebrow: string
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
  children?: ReactNode
}) {
  return (
    <motion.div
      className="relative overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-500 text-white"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-teal-300/25 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '18px 18px' }}
      />
      <div className="relative mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-100">{eyebrow}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-emerald-50/90">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {children && <div className="mt-6">{children}</div>}
      </div>
    </motion.div>
  )
}

/** Bouton blanc sur le bandeau. */
export const HERO_BTN_PRIMARY =
  'inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-emerald-700 shadow-sm transition-colors hover:bg-emerald-50'

/** Bouton « verre » sur le bandeau. */
export const HERO_BTN_GLASS =
  'inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-medium text-white ring-1 ring-white/30 backdrop-blur transition-colors hover:bg-white/25'

/** Indicateur posé sur le bandeau. */
export function HeroStat({
  icon: Icon, label, value, hint,
}: {
  icon: ElementType
  label: string
  value: ReactNode
  hint?: ReactNode
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/20 backdrop-blur">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-50/80">{label}</p>
        <p className="truncate text-2xl font-bold leading-tight tabular-nums">{value}</p>
        {hint && <p className="truncate text-[11px] text-emerald-50/80">{hint}</p>}
      </div>
    </div>
  )
}

export function ListTabs<T extends string>({
  tabs, value, onChange,
}: {
  tabs: { id: T; label: string; icon: ElementType; badge?: number }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <nav
      role="tablist"
      className="flex gap-1 overflow-x-auto rounded-2xl border border-zinc-200/70 bg-white p-1 shadow-sm sm:inline-flex"
    >
      {tabs.map(({ id, label, icon: Icon, badge }) => {
        const active = value === id
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all',
              active
                ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm'
                : 'text-zinc-600 hover:bg-emerald-50/60 hover:text-emerald-800',
            )}
          >
            <Icon size={15} />
            {label}
            {badge != null && badge > 0 && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-px text-[11px] font-bold tabular-nums',
                  active ? 'bg-white/25 text-white' : 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
                )}
              >
                {badge}
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}

export function ListEmpty({ icon: Icon, message, hint }: { icon: ElementType; message: string; hint?: string }) {
  return (
    <div className="px-6 py-16 text-center">
      <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500 ring-1 ring-emerald-100">
        <Icon size={24} />
      </span>
      <p className="text-sm font-medium text-zinc-700">{message}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-400">{hint}</p>}
    </div>
  )
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-zinc-100">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3.5">
          <div className="h-9 w-9 animate-pulse rounded-full bg-zinc-100" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 w-1/3 animate-pulse rounded bg-zinc-100" />
            <div className="h-3 w-1/5 animate-pulse rounded bg-zinc-100" />
          </div>
          <div className="hidden h-6 w-24 animate-pulse rounded-lg bg-zinc-100 sm:block" />
          <div className="hidden h-6 w-16 animate-pulse rounded-full bg-zinc-100 sm:block" />
        </div>
      ))}
    </div>
  )
}

/** Écran de chargement d'une page de liste (bandeau + indicateurs + tableau). */
export function ListPageSkeleton({ stats = 4 }: { stats?: number }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/40 via-zinc-50 to-zinc-100/80">
      <div className="bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-500">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          <div className="h-3 w-28 animate-pulse rounded bg-white/25" />
          <div className="mt-2 h-8 w-44 animate-pulse rounded-lg bg-white/30" />
          <div className="mt-2 h-4 w-72 animate-pulse rounded bg-white/20" />
          <div className={cn('mt-6 grid grid-cols-2 gap-3', stats === 3 ? 'sm:grid-cols-3' : 'lg:grid-cols-4')}>
            {Array.from({ length: stats }).map((_, i) => (
              <div key={i} className="h-[72px] animate-pulse rounded-2xl bg-white/10 ring-1 ring-white/20" />
            ))}
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <div className="h-11 w-full max-w-md animate-pulse rounded-2xl border border-zinc-200/70 bg-white" />
        <div className="h-14 animate-pulse rounded-2xl border border-zinc-200/70 bg-white" />
        <div className={LIST_CARD}>
          <div className="h-11 border-b border-zinc-100 bg-zinc-50/70" />
          <ListSkeleton rows={8} />
        </div>
      </div>
    </div>
  )
}

export function ListPagination({
  page, totalPages, total, onChange, unit = 'élève(s)',
}: {
  page: number
  totalPages: number
  total?: number
  onChange: (page: number) => void
  unit?: string
}) {
  if (totalPages <= 1) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 bg-zinc-50/50 px-5 py-3">
      <p className="text-xs text-zinc-500">
        Page <span className="font-semibold text-zinc-800">{page}</span> sur {totalPages}
        {total != null && <> · {total} {unit}</>}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page === 1}
          aria-label="Page précédente"
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-40"
        >
          <ChevronLeft size={14} /> Précédente
        </button>
        <button
          type="button"
          onClick={() => onChange(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          aria-label="Page suivante"
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-40"
        >
          Suivante <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}
