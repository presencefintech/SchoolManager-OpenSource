'use client'

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FolderOpen,
  HandCoins,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  Wallet,
  XCircle,
} from 'lucide-react'
import { FinanceEmptyState, FinancePageHeader, FinancePageShell, FinancePanel } from '@/components/finance/finance-page-shell'
import { RelancesTabs } from '@/components/finance/promises/relances-tabs'
import { CreatePromiseDialog } from '@/components/finance/promises/create-promise-dialog'
import { WaiverDialog } from '@/components/finance/promises/waiver-dialog'
import { FamilyFileDrawer } from '@/components/finance/promises/family-file-drawer'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useAuth } from '@/providers/auth-provider'
import { isManagerRole } from '@/types/auth'
import { fadeUp, stagger } from '@/lib/animations'
import { useCancelPaymentPromise, usePaymentPromises } from '@/lib/finance/hooks/use-payment-promises'
import {
  PROMISE_STATUS_LABEL,
  PROMISE_STATUS_TONE,
  REASON_MIN_LENGTH,
  dueInfo,
  filterPromises,
  formatIsoDay,
  formatUsd,
  isPromisesDisabled,
  promiseErrorMessage,
  promiseStats,
  todayIso,
  type DueTone,
  type PromiseTab,
} from '@/lib/finance/payment-promises'
import type { PaymentPromise } from '@/types/finance'
import { cn } from '@/lib/utils'

const TABS: { id: PromiseTab; label: string }[] = [
  { id: 'ACTIVE', label: 'Actives' },
  { id: 'KEPT', label: 'Tenues' },
  { id: 'BROKEN', label: 'Non tenues' },
  { id: 'OTHER', label: 'Autres' },
  { id: 'ALL', label: 'Toutes' },
]

const DUE_TONE: Record<DueTone, string> = {
  late: 'text-red-600',
  today: 'text-amber-600',
  soon: 'text-amber-600',
  later: 'text-zinc-400',
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: React.ElementType
  label: string
  value: string
  hint?: string
  accent: string
}) {
  return (
    <motion.div variants={fadeUp} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-500">{label}</p>
        <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg ring-1', accent)}>
          <Icon size={15} />
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-zinc-400">{hint}</p>}
    </motion.div>
  )
}

function StatusPill({ status }: { status: PaymentPromise['status'] }) {
  return (
    <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1', PROMISE_STATUS_TONE[status])}>
      {PROMISE_STATUS_LABEL[status]}
    </span>
  )
}

function SourceChip({ source }: { source: PaymentPromise['source'] }) {
  const parent = source === 'PARENT'
  const Icon = parent ? Smartphone : Store
  return (
    <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
      <Icon size={12} className="text-zinc-400" />
      {parent ? 'App parent' : 'Guichet'}
    </span>
  )
}

function familyLabel(p: PaymentPromise): string {
  const [first, ...rest] = p.students
  if (!first) return `Famille ${p.familyKey}`
  return rest.length ? `${first.name} et ${rest.length} autre${rest.length > 1 ? 's' : ''}` : first.name
}

function Family({ p }: { p: PaymentPromise }) {
  return (
    <div className="min-w-0">
      {p.students.map((s, i) => (
        <p key={s.id} className={cn('truncate text-sm', i === 0 ? 'font-medium text-zinc-900' : 'text-zinc-600')}>
          {s.name}
          {s.className && <span className="ml-1.5 text-xs font-normal text-zinc-400">{s.className}</span>}
        </p>
      ))}
      {p.parent && (
        <p className="mt-0.5 truncate text-xs text-zinc-400">
          {p.parent.name} · {p.parent.phone}
        </p>
      )}
      {p.note && <p className="mt-1 line-clamp-2 text-xs italic text-zinc-500">« {p.note} »</p>}
    </div>
  )
}

function Amount({ p }: { p: PaymentPromise }) {
  return p.amountUsd != null ? (
    <span className="font-medium tabular-nums text-zinc-900">{formatUsd(p.amountUsd)}</span>
  ) : (
    <span className="text-zinc-700">
      Tout le solde
      <span className="block text-xs tabular-nums text-zinc-400">{formatUsd(p.coveredBalanceUsd)}</span>
    </span>
  )
}

function DueCell({ p, today }: { p: PaymentPromise; today: string }) {
  const due = dueInfo(p, today)
  return (
    <div>
      <p className="tabular-nums text-zinc-900">{formatIsoDay(p.promisedDate)}</p>
      {due ? (
        <p className={cn('text-xs font-medium', DUE_TONE[due.tone])}>{due.label}</p>
      ) : (
        p.closedAt && <p className="text-xs text-zinc-400">Close le {formatIsoDay(p.closedAt.slice(0, 10))}</p>
      )}
    </div>
  )
}

function RowActions({
  p,
  canWaive,
  onCancel,
  onWaive,
  onOpenFile,
}: {
  p: PaymentPromise
  canWaive: boolean
  onCancel: (p: PaymentPromise) => void
  onWaive: (p: PaymentPromise) => void
  onOpenFile: (p: PaymentPromise) => void
}) {
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {p.students[0] && (
        <button
          type="button"
          onClick={() => onOpenFile(p)}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
        >
          <FolderOpen size={13} />
          Dossier
        </button>
      )}
      {p.status === 'ACTIVE' && (
        <button
          type="button"
          onClick={() => onCancel(p)}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
        >
          <XCircle size={13} />
          Annuler
        </button>
      )}
      {canWaive && p.status === 'BROKEN' && p.students[0] && (
        <button
          type="button"
          onClick={() => onWaive(p)}
          className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-medium text-violet-700 hover:bg-violet-100"
        >
          <ShieldCheck size={13} />
          Dérogation
        </button>
      )}
    </div>
  )
}

export default function PromessesPage() {
  const { user } = useAuth()
  const canWaive = isManagerRole(user?.role)
  const today = todayIso()

  const { data, isLoading, isFetching, error, refetch } = usePaymentPromises()
  const cancel = useCancelPaymentPromise()

  const [tab, setTab] = useState<PromiseTab>('ACTIVE')
  const [query, setQuery] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [waiverFor, setWaiverFor] = useState<{ studentId: number; label: string } | null | undefined>(undefined)
  const [cancelling, setCancelling] = useState<PaymentPromise | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; message: string } | null>(null)
  const [fileStudentId, setFileStudentId] = useState<number | null>(null)

  const items = useMemo(() => data ?? [], [data])
  const stats = useMemo(() => promiseStats(items, today), [items, today])
  const rows = useMemo(() => filterPromises(items, tab, query), [items, tab, query])
  const active = useMemo(() => items.filter((p) => p.status === 'ACTIVE'), [items])
  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.id, filterPromises(items, t.id, '').length])) as Record<PromiseTab, number>,
    [items],
  )
  const promisedUsd = useMemo(
    () => active.reduce((sum, p) => sum + (p.amountUsd ?? p.coveredBalanceUsd), 0),
    [active],
  )

  const disabled = error != null && isPromisesDisabled(error)

  function openCancel(p: PaymentPromise) {
    setCancelling(p)
    setCancelReason('')
    setCancelError(null)
  }

  async function confirmCancel() {
    if (!cancelling) return
    setCancelError(null)
    try {
      await cancel.mutateAsync({ id: cancelling.id, reason: cancelReason.trim() })
      setFeedback({ type: 'ok', message: `Promesse de ${familyLabel(cancelling)} annulée. Les relances reprennent.` })
      setCancelling(null)
    } catch (e) {
      setCancelError(promiseErrorMessage(e))
    }
  }

  const headerActions = disabled ? null : (
    <>
      {canWaive && (
        <button
          type="button"
          onClick={() => setWaiverFor(null)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-medium text-violet-700 hover:bg-violet-50"
        >
          <ShieldCheck size={15} />
          Accorder une dérogation
        </button>
      )}
      <button
        type="button"
        onClick={() => setCreateOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700"
      >
        <Plus size={15} />
        Nouvelle promesse
      </button>
    </>
  )

  return (
    <FinancePageShell>
      <FinancePageHeader
        title="Promesses de paiement"
        subtitle="Engagements datés des familles : pas de relance automatique jusqu’à la date promise."
        actions={headerActions}
      />
      <RelancesTabs />

      {feedback && (
        <div
          role="status"
          className={cn(
            'flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm',
            feedback.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700',
          )}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {feedback.message}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs opacity-70 hover:opacity-100">
            Fermer
          </button>
        </div>
      )}

      {disabled ? (
        <FinanceEmptyState
          icon={HandCoins}
          title="Les promesses de paiement ne sont pas encore activées"
          description="Une fois la fonctionnalité ouverte pour votre école, vous pourrez enregistrer et suivre ici les engagements des familles. Contactez le support de la plateforme pour l’activer."
        />
      ) : error ? (
        <FinanceEmptyState
          icon={AlertTriangle}
          title="Impossible de charger les promesses"
          description={promiseErrorMessage(error)}
          action={
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
            >
              <RefreshCw size={14} />
              Réessayer
            </button>
          }
        />
      ) : (
        <>
          <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              icon={CalendarClock}
              label="Promesses actives"
              value={isLoading ? '…' : String(stats.active)}
              hint="Familles suspendues des relances"
              accent="bg-sky-50 text-sky-700 ring-sky-100"
            />
            <StatTile
              icon={AlertTriangle}
              label="Échéance sous 7 jours"
              value={isLoading ? '…' : String(stats.dueSoon)}
              hint="À suivre en priorité"
              accent="bg-amber-50 text-amber-700 ring-amber-100"
            />
            <StatTile
              icon={CheckCircle2}
              label="Taux de tenue (90 j)"
              value={isLoading ? '…' : stats.keptRate90 == null ? '—' : `${Math.round(stats.keptRate90 * 100)} %`}
              hint={stats.closed90 ? `Sur ${stats.closed90} promesse${stats.closed90 > 1 ? 's' : ''} échue${stats.closed90 > 1 ? 's' : ''}` : 'Aucune promesse échue'}
              accent="bg-emerald-50 text-emerald-700 ring-emerald-100"
            />
            <StatTile
              icon={Wallet}
              label="Montant attendu"
              value={isLoading ? '…' : formatUsd(promisedUsd)}
              hint="Somme des promesses actives"
              accent="bg-violet-50 text-violet-700 ring-violet-100"
            />
          </motion.div>

          <FinancePanel
            title="Suivi des promesses"
            icon={HandCoins}
            headerRight={
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700 disabled:opacity-50"
              >
                <RefreshCw size={13} className={cn(isFetching && 'animate-spin')} />
                Actualiser
              </button>
            }
          >
            <div className="flex flex-col gap-3 border-b border-zinc-100 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
              <div role="tablist" aria-label="Statut" className="flex gap-1 overflow-x-auto">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors',
                      tab === t.id ? 'bg-zinc-900 font-medium text-white' : 'text-zinc-600 hover:bg-zinc-100',
                    )}
                  >
                    {t.label}
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-[11px] tabular-nums',
                        tab === t.id ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-500',
                      )}
                    >
                      {counts[t.id] ?? 0}
                    </span>
                  </button>
                ))}
              </div>
              <label className="relative block w-full lg:w-72">
                <span className="sr-only">Rechercher</span>
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Élève, parent ou téléphone"
                  className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                />
              </label>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-400">
                <Loader2 size={16} className="animate-spin" />
                Chargement des promesses…
              </div>
            ) : rows.length === 0 ? (
              <div className="p-5">
                <FinanceEmptyState
                  icon={HandCoins}
                  title={query ? 'Aucune promesse ne correspond à la recherche' : 'Aucune promesse dans cette catégorie'}
                  description={
                    tab === 'ACTIVE' && !query
                      ? 'Quand une famille s’engage à payer à une date précise, enregistrez sa promesse : les relances automatiques s’arrêtent jusque-là.'
                      : undefined
                  }
                  action={
                    tab === 'ACTIVE' && !query ? (
                      <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                      >
                        <Plus size={15} />
                        Nouvelle promesse
                      </button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <>
                {/* Bureau : tableau */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-100 bg-zinc-50/60 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                        <th className="px-5 py-2.5">Famille</th>
                        <th className="px-3 py-2.5">Promis le</th>
                        <th className="px-3 py-2.5">Montant</th>
                        <th className="px-3 py-2.5">Origine</th>
                        <th className="px-3 py-2.5">Statut</th>
                        <th className="px-5 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {rows.map((p) => (
                        <tr key={p.id} className="align-top hover:bg-zinc-50/60">
                          <td className="max-w-xs px-5 py-3">
                            <Family p={p} />
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <DueCell p={p} today={today} />
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <Amount p={p} />
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <SourceChip source={p.source} />
                          </td>
                          <td className="px-3 py-3">
                            <StatusPill status={p.status} />
                            {p.closeReason && p.status === 'CANCELLED' && (
                              <p className="mt-1 max-w-[12rem] text-xs text-zinc-400" title={p.closeReason}>
                                {p.closeReason}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <RowActions
                              p={p}
                              canWaive={canWaive}
                              onCancel={openCancel}
                              onWaive={(row) => setWaiverFor({ studentId: row.students[0].id, label: familyLabel(row) })}
                              onOpenFile={(row) => setFileStudentId(row.students[0].id)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Téléphone : cartes */}
                <ul className="divide-y divide-zinc-100 md:hidden">
                  {rows.map((p) => (
                    <li key={p.id} className="space-y-3 px-4 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <Family p={p} />
                        <StatusPill status={p.status} />
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <DueCell p={p} today={today} />
                        <div className="text-right">
                          <Amount p={p} />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <SourceChip source={p.source} />
                        <RowActions
                          p={p}
                          canWaive={canWaive}
                          onCancel={openCancel}
                          onWaive={(row) => setWaiverFor({ studentId: row.students[0].id, label: familyLabel(row) })}
                          onOpenFile={(row) => setFileStudentId(row.students[0].id)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </FinancePanel>

          <FinancePanel title="Comment ça marche" icon={Info}>
            <ul className="grid gap-4 px-4 py-4 text-sm text-zinc-600 sm:grid-cols-3 sm:px-5">
              <li>
                <p className="font-medium text-zinc-900">1. La famille s’engage</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Au guichet ou depuis l’app parent. Une seule promesse active par famille ; au guichet, la nouvelle remplace
                  l’ancienne.
                </p>
              </li>
              <li>
                <p className="font-medium text-zinc-900">2. Les relances s’arrêtent</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Jusqu’à la date promise. Le parent reçoit un rappel la veille, puis un message si la promesse n’est pas
                  tenue.
                </p>
              </li>
              <li>
                <p className="font-medium text-zinc-900">3. Bilan automatique</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Tenue si les paiements couvrent le montant. Après trop de promesses non tenues, le parent doit passer par
                  l’école : seul le Gérant peut accorder une dérogation.
                </p>
              </li>
            </ul>
          </FinancePanel>
        </>
      )}

      <CreatePromiseDialog
        open={createOpen}
        activePromises={active}
        onClose={() => setCreateOpen(false)}
        onCreated={(promise) => {
          setCreateOpen(false)
          setTab('ACTIVE')
          setFeedback({
            type: 'ok',
            message: `Promesse enregistrée pour le ${formatIsoDay(promise.promisedDate)}. Les relances automatiques sont suspendues jusque-là.`,
          })
        }}
      />

      <FamilyFileDrawer
        studentId={fileStudentId}
        canWaive={canWaive}
        suspended={waiverFor !== undefined || createOpen || cancelling != null}
        onClose={() => setFileStudentId(null)}
        onGrantWaiver={(family) => setWaiverFor(family)}
      />

      <WaiverDialog
        open={waiverFor !== undefined}
        family={waiverFor ?? null}
        onClose={() => setWaiverFor(undefined)}
        onOpenFile={(id) => {
          setWaiverFor(undefined)
          setFileStudentId(id)
        }}
        onGranted={(waiver) => {
          setWaiverFor(undefined)
          setFeedback({
            type: 'ok',
            message: `Dérogation accordée jusqu’au ${formatIsoDay(waiver.validUntil.slice(0, 10))} : le parent peut déclarer une nouvelle promesse depuis l’app.`,
          })
        }}
      />

      <ConfirmDialog
        open={cancelling != null}
        variant="danger"
        title="Annuler cette promesse ?"
        description={cancelling ? `${familyLabel(cancelling)} — promesse du ${formatIsoDay(cancelling.promisedDate)}.` : ''}
        impact={[
          'Les relances automatiques reprennent pour cette famille.',
          'L’annulation ne compte pas comme une promesse non tenue.',
          ...(cancelError ? [`Erreur : ${cancelError}`] : []),
        ]}
        reasonLabel="Motif de l’annulation"
        reasonPlaceholder="Ex. saisie en double, le parent a changé d’avis…"
        reason={cancelReason}
        onReasonChange={setCancelReason}
        confirmDisabled={cancelReason.trim().length < REASON_MIN_LENGTH}
        confirmLabel="Annuler la promesse"
        cancelLabel="Retour"
        loading={cancel.isPending}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setCancelling(null)}
      />
    </FinancePageShell>
  )
}
