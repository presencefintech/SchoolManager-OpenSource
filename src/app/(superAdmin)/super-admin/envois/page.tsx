'use client'

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, ChevronDown, Eye, Globe2, Info, RefreshCw, Search, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { useSchools } from '@/lib/hooks/use-super-admin'
import { messagingSwitchesApi } from '@/lib/messaging-switches/api'
import { CHANNELS, channelSummary } from '@/lib/messaging-switches/grid-model'
import type { SwitchGrid } from '@/lib/messaging-switches/types'
import { CHANNEL_ICONS, SwitchLegend, SwitchMatrix } from '@/components/messaging-switches/SwitchMatrix'
import { SwitchFeedbackToast, useSwitchToggle } from '@/components/messaging-switches/use-switch-toggle'

type Tab = 'platform' | 'school'

const KEYS = {
  platform: ['messaging-switches', 'platform'] as const,
  school: (id: number) => ['messaging-switches', 'school', id] as const,
}

const CARD = 'rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.08)]'

export default function EnvoisPage() {
  const [tab, setTab] = useState<Tab>('platform')
  const [schoolId, setSchoolId] = useState<number | null>(null)
  const qc = useQueryClient()

  const platform = useQuery({ queryKey: KEYS.platform, queryFn: messagingSwitchesApi.platform })
  const school = useQuery({
    queryKey: KEYS.school(schoolId ?? 0),
    queryFn: () => messagingSwitchesApi.school(schoolId!),
    enabled: tab === 'school' && schoolId != null,
  })

  const { pending, toggle, feedback, clearFeedback, dialog } = useSwitchToggle(messagingSwitchesApi.setAsSuperadmin, () =>
    qc.invalidateQueries({ queryKey: ['messaging-switches'] }),
  )

  return (
    <div className="min-h-screen bg-zinc-50">
      {/* ── En-tête ─────────────────────────────────────────────────── */}
      <motion.header
        className="border-b border-zinc-200 bg-white"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="mx-auto max-w-6xl px-6 pb-0 pt-7 lg:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/20">
                <SlidersHorizontal className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-500">Opérations</p>
                <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-zinc-900">Envois</h1>
                <p className="mt-1 max-w-2xl text-sm text-zinc-500">
                  Décidez ce qui part par SMS, WhatsApp, push et e-mail — pour toute la plateforme ou école par école. Effet en moins de
                  30 secondes, sans redémarrage.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => qc.invalidateQueries({ queryKey: ['messaging-switches'] })}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-600 shadow-sm transition hover:bg-zinc-50 hover:text-zinc-900"
            >
              <RefreshCw className={cn('h-4 w-4', (platform.isFetching || school.isFetching) && 'animate-spin')} aria-hidden />
              Actualiser
            </button>
          </div>

          <nav role="tablist" aria-label="Niveau de réglage" className="mt-6 flex gap-6">
            {(
              [
                { id: 'platform', label: 'Plateforme', icon: Globe2 },
                { id: 'school', label: 'Par école', icon: Building2 },
              ] as const
            ).map((t) => {
              const active = tab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    'relative -mb-px inline-flex items-center gap-2 pb-3 text-sm font-medium transition-colors',
                    active ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700',
                  )}
                >
                  <t.icon className="h-4 w-4" aria-hidden />
                  {t.label}
                  {active && <motion.span layoutId="envois-tab" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-indigo-600" />}
                </button>
              )
            })}
          </nav>
        </div>
      </motion.header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8 lg:px-8">
        {tab === 'platform' ? (
          <QueryBlock query={platform}>
            {(grid) => (
              <>
                <ChannelOverview grid={grid} />
                <Callout>
                  Une coupure ici s’applique à <strong className="font-semibold text-zinc-800">toutes les écoles</strong> et verrouille la case
                  chez elles. Les envois de test du superadmin ne sont jamais bloqués.
                </Callout>
                <section className={CARD}>
                  <SectionHead title="Réglage plateforme" subtitle="Chaque case : un type de message sur un canal." />
                  <SwitchMatrix grid={grid} pendingKeys={pending} onToggle={(cell) => toggle(grid, cell)} />
                  <div className="border-t border-zinc-100 px-5 py-4">
                    <SwitchLegend />
                  </div>
                </section>
              </>
            )}
          </QueryBlock>
        ) : (
          <>
            <SchoolPicker value={schoolId} onChange={setSchoolId} />
            {schoolId == null ? (
              <EmptyState />
            ) : (
              <QueryBlock query={school}>
                {({ limits, admin }) => (
                  <>
                    <ChannelOverview grid={admin} caption="Ce qui part réellement pour cette école" />
                    <section className={CARD}>
                      <SectionHead
                        title="Limites de l’école"
                        subtitle="Ce que vous coupez ici est verrouillé pour l’admin de l’école."
                        badge={{ text: 'Modifiable', tone: 'indigo' }}
                      />
                      <SwitchMatrix grid={limits} pendingKeys={pending} onToggle={(cell) => toggle(limits, cell)} />
                      <div className="border-t border-zinc-100 px-5 py-4">
                        <SwitchLegend />
                      </div>
                    </section>
                    <AdminPreview grid={admin} />
                  </>
                )}
              </QueryBlock>
            )}
          </>
        )}
      </main>

      {dialog}
      <SwitchFeedbackToast feedback={feedback} onClose={clearFeedback} />
    </div>
  )
}

/* ── Blocs ─────────────────────────────────────────────────────────── */

function QueryBlock<T>({
  query,
  children,
}: {
  query: { data?: T; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  children: (data: T) => React.ReactNode
}) {
  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {CHANNELS.map((c) => (
            <div key={c.code} className="h-[104px] animate-pulse rounded-2xl bg-white ring-1 ring-zinc-200/70" />
          ))}
        </div>
        <div className="h-[520px] animate-pulse rounded-2xl bg-white ring-1 ring-zinc-200/70" />
      </div>
    )
  }
  if (query.isError || !query.data) {
    return (
      <div className={cn(CARD, 'flex flex-col items-center gap-3 px-6 py-12 text-center')}>
        <p className="text-sm font-medium text-zinc-900">Impossible de charger les interrupteurs</p>
        <p className="max-w-md text-sm text-zinc-500">{getApiErrorMessage(query.error)}</p>
        <button
          type="button"
          onClick={() => query.refetch()}
          className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          Réessayer
        </button>
      </div>
    )
  }
  return <>{children(query.data)}</>
}

function ChannelOverview({ grid, caption }: { grid: SwitchGrid; caption?: string }) {
  const summary = channelSummary(grid)
  return (
    <div>
      {caption && <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">{caption}</p>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {CHANNELS.map((ch, i) => {
          const s = summary.find((x) => x.channel === ch.code)!
          const Icon = CHANNEL_ICONS[ch.code]
          const pct = s.total ? Math.round((s.active / s.total) * 100) : 0
          const live = s.master && s.active > 0
          return (
            <motion.div
              key={ch.code}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: i * 0.04 }}
              className={cn(CARD, 'p-4')}
            >
              <div className="flex items-center justify-between">
                <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl ring-1', live ? 'bg-indigo-50 text-indigo-600 ring-indigo-100' : 'bg-zinc-100 text-zinc-400 ring-zinc-200')}>
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                    s.master ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
                  )}
                >
                  <span className={cn('h-1.5 w-1.5 rounded-full', s.master ? 'bg-emerald-500' : 'bg-rose-500')} />
                  {s.master ? 'Actif' : 'Coupé'}
                </span>
              </div>
              <p className="mt-3 text-sm font-semibold text-zinc-900">{ch.label}</p>
              <p className="text-xs text-zinc-500">
                <span className="font-semibold tabular-nums text-zinc-700">{s.active}</span> / {s.total} types envoyés
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                <div className={cn('h-full rounded-full transition-all duration-500', s.master ? 'bg-indigo-500' : 'bg-zinc-300')} style={{ width: `${s.master ? pct : 0}%` }} />
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

function SectionHead({ title, subtitle, badge }: { title: string; subtitle: string; badge?: { text: string; tone: 'indigo' | 'zinc' } }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
      <div>
        <h2 className="text-[15px] font-semibold text-zinc-900">{title}</h2>
        <p className="text-sm text-zinc-500">{subtitle}</p>
      </div>
      {badge && (
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
            badge.tone === 'indigo' ? 'bg-indigo-50 text-indigo-700 ring-indigo-200/70' : 'bg-zinc-50 text-zinc-600 ring-zinc-200',
          )}
        >
          {badge.text}
        </span>
      )}
    </div>
  )
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-sm text-zinc-600">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
      <p>{children}</p>
    </div>
  )
}

function AdminPreview({ grid }: { grid: SwitchGrid }) {
  const [open, setOpen] = useState(false)
  return (
    <section className={CARD}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 ring-1 ring-zinc-200">
            <Eye className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <span>
            <span className="block text-[15px] font-semibold text-zinc-900">Réglage de l’admin de l’école</span>
            <span className="block text-sm text-zinc-500">Aperçu en lecture seule de ce que l’admin a choisi dans ses paramètres.</span>
          </span>
        </span>
        <ChevronDown className={cn('h-5 w-5 text-zinc-400 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div className="border-t border-zinc-100">
          <SwitchMatrix grid={grid} readOnly />
        </div>
      )}
    </section>
  )
}

function SchoolPicker({ value, onChange }: { value: number | null; onChange: (id: number) => void }) {
  const { data: schools = [], isLoading } = useSchools()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const selected = schools.find((s) => s.id === value)
  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase()
    return (n ? schools.filter((s) => `${s.name} ${s.city ?? ''}`.toLowerCase().includes(n)) : schools).slice(0, 50)
  }, [schools, q])

  return (
    <div className={cn(CARD, 'relative flex flex-wrap items-center gap-4 p-4')}>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
        <Building2 className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-zinc-500">École</p>
        <p className="truncate text-[15px] font-semibold text-zinc-900">{selected ? selected.name : 'Aucune école sélectionnée'}</p>
      </div>
      <div className="relative w-full sm:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          placeholder={isLoading ? 'Chargement des écoles…' : 'Rechercher une école ou une ville'}
          className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
          aria-label="Rechercher une école"
        />
        {open && filtered.length > 0 && (
          <ul role="listbox" className="absolute right-0 top-full z-40 mt-2 max-h-72 w-full overflow-auto rounded-xl border border-zinc-200 bg-white p-1 shadow-xl">
            {filtered.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={s.id === value}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(s.id)
                    setQ('')
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    s.id === value ? 'bg-indigo-50 text-indigo-700' : 'text-zinc-700 hover:bg-zinc-50',
                  )}
                >
                  <span className="truncate font-medium">{s.name}</span>
                  <span className="shrink-0 text-xs text-zinc-400">{s.city}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className={cn(CARD, 'flex flex-col items-center px-6 py-16 text-center')}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 ring-1 ring-zinc-200">
        <Building2 className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-4 text-sm font-semibold text-zinc-900">Choisissez une école</p>
      <p className="mt-1 max-w-sm text-sm text-zinc-500">
        Vous verrez ses limites (modifiables) et le réglage choisi par son admin, avec ce qui part réellement par canal.
      </p>
    </div>
  )
}
