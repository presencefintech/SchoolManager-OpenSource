'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { fadeUp, stagger } from '@/lib/animations'
import {
  CheckCircle2, XCircle, Clock, ShieldAlert, Activity,
  Plus, ClipboardList, RefreshCw, CheckCheck, Trash2,
  EyeOff, Bell, Settings2, History, BarChart3, ShieldCheck,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatStudentFullName } from '@/lib/utils/student-name.util'
import {
  usePresenceStats, usePresenceLiveFeed, usePresenceHeatmap, usePresenceAlerts,
  useValidatePresence, useDeletePresence,
  useClasses, useSections,
  useDismissSecurityAlert, useValidateSecurityAlert, useNotifySecurityAlert,
  useValidateSecurityAlertsBulk,
} from '@/lib/hooks/use-admin'
import type { PresenceSecurityAlert, ClassListItem } from '@/types/admin'
import { ManualRecordModal } from '@/components/admin/presences/ManualRecordModal'
import { BulkPresenceGrid } from '@/components/admin/presences/BulkPresenceGrid'
import { PendingSheetsPanel, type OpenAttendanceSheetParams } from '@/components/admin/presences/PendingSheetsPanel'
import { PresenceScanBadges } from '@/components/admin/presences/PresenceStatusBadge'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/providers/toast-provider'
import { labelFraudReasons, labelFraudScore } from '@/lib/business-labels'
import { getApiErrorMessage } from '@/lib/api/client'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminMultiCriteriaSearch } from '@/components/admin/shared/admin-multi-criteria-search'
import { AttendanceHistoryPanel } from '@/components/admin/presences/AttendanceHistoryPanel'
import { useMultiCriteriaSearch } from '@/lib/hooks/use-multi-criteria-search'
import { useAuth } from '@/providers/auth-provider'
import { isItDesk } from '@/types/auth'

const PRESENCE_FILTER_DEFAULTS = { search: '', classId: '', status: '' }

type Tab = 'live' | 'history' | 'heatmap' | 'alerts' | 'sheets'

function parseTab(raw: string | null): Tab {
  if (
    raw === 'history' ||
    raw === 'heatmap' ||
    raw === 'alerts' ||
    raw === 'sheets' ||
    raw === 'live'
  ) {
    return raw
  }
  return 'live'
}

const TH = 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-500'

const METHOD_LABELS: Record<string, string> = {
  QR: 'QR code',
  QR_CODE: 'QR code',
  MANUAL: 'Manuel',
  BULK: 'Cahier d’appel',
  SHEET: 'Cahier d’appel',
  BIOMETRIC: 'Biométrie',
  FACE: 'Visage',
  FINGERPRINT: 'Empreinte',
  CARD: 'Carte',
  NFC: 'Carte NFC',
}

function methodLabel(method: string): string {
  const key = method.trim().toUpperCase()
  if (METHOD_LABELS[key]) return METHOD_LABELS[key]
  const lower = method.replace(/_/g, ' ').toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

function initials(name?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0][0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : ''
  return (first + last).toUpperCase()
}

function PanelHeader({
  icon: Icon, title, subtitle, action, tone = 'cyan',
}: {
  icon: React.ElementType
  title: string
  subtitle?: string
  action?: React.ReactNode
  tone?: 'cyan' | 'red'
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1',
            tone === 'red' ? 'bg-red-50 text-red-500 ring-red-100' : 'bg-cyan-50 text-cyan-600 ring-cyan-100',
          )}
        >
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

function EmptyPanel({
  icon: Icon, message, hint, tone = 'cyan',
}: {
  icon: React.ElementType
  message: string
  hint?: string
  tone?: 'cyan' | 'emerald'
}) {
  return (
    <div className="px-6 py-16 text-center">
      <span
        className={cn(
          'mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ring-1',
          tone === 'emerald' ? 'bg-emerald-50 text-emerald-500 ring-emerald-100' : 'bg-cyan-50 text-cyan-500 ring-cyan-100',
        )}
      >
        <Icon size={24} />
      </span>
      <p className="text-sm font-medium text-zinc-700">{message}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-400">{hint}</p>}
    </div>
  )
}

type BulkModalState = {
  classId?: number
  sessionDate?: string
} | null

function HeatmapChart({ classId }: { classId?: number }) {
  const { data, isLoading } = usePresenceHeatmap(classId)

  if (isLoading) {
    return (
      <div className="flex h-52 items-end gap-1">
        {[...Array(24)].map((_, i) => (
          <div
            key={i}
            className="flex-1 animate-pulse rounded-t-md bg-cyan-50"
            style={{ height: `${30 + (i % 5) * 14}%` }}
          />
        ))}
      </div>
    )
  }

  if (!data?.length) {
    return (
      <div className="py-12 text-center">
        <BarChart3 size={28} className="mx-auto mb-2 text-cyan-200" />
        <p className="text-sm text-zinc-500">Aucun pointage aujourd’hui pour l’instant</p>
      </div>
    )
  }

  const max = Math.max(...data.map((d) => d.count), 1)
  const total = data.reduce((sum, d) => sum + d.count, 0)
  const peak = data.reduce((best, d) => (d.count > best.count ? d : best), data[0])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-50 px-3 py-1.5 text-xs text-cyan-900 ring-1 ring-cyan-100">
          Heure de pointe
          <span className="font-bold tabular-nums">{peak.count > 0 ? `${peak.hour.replace('h', '')}h` : '—'}</span>
          {peak.count > 0 && <span className="text-cyan-700/80">({peak.count})</span>}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-50 px-3 py-1.5 text-xs text-zinc-700 ring-1 ring-zinc-200/70">
          Total du jour <span className="font-bold tabular-nums">{total}</span>
        </span>
      </div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
          {[0, 1, 2, 3].map((i) => <div key={i} className="border-t border-dashed border-zinc-100" />)}
        </div>
        <div className="relative flex h-52 items-end gap-1">
          {data.map((d) => {
            const isPeak = d.count > 0 && d.hour === peak.hour
            return (
              <div key={d.hour} className="group relative flex flex-1 flex-col items-center gap-1">
                {d.count > 0 && (
                  <span className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                    {d.hour.replace('h', '')}h · {d.count} pointage{d.count > 1 ? 's' : ''}
                  </span>
                )}
                <div
                  className={cn(
                    'w-full rounded-t-md transition-all',
                    d.count === 0
                      ? 'bg-zinc-100'
                      : isPeak
                        ? 'bg-gradient-to-t from-cyan-700 to-cyan-500 shadow-[0_0_14px_rgba(6,182,212,0.45)]'
                        : 'bg-gradient-to-t from-cyan-500 to-teal-300 group-hover:from-cyan-600 group-hover:to-teal-400',
                  )}
                  style={{ height: `${Math.max((d.count / max) * 190, d.count > 0 ? 6 : 3)}px` }}
                />
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex gap-1">
        {data.map((d) => (
          <div key={d.hour} className="flex-1 text-center text-[10px] tabular-nums text-zinc-400">
            {d.hour.replace('h', '')}h
          </div>
        ))}
      </div>
    </div>
  )
}

export default function PresencesPage() {
  return (
    <Suspense fallback={null}>
      <PresencesPageContent />
    </Suspense>
  )
}

function PresencesPageContent() {
  const toast = useToast()
  const { user } = useAuth()
  const canMutate = !isItDesk(user?.role)
  const router = useRouter()
  const searchParams = useSearchParams()
  const [tab, setTab] = useState<Tab>(() => parseTab(searchParams.get('tab')))

  useEffect(() => {
    const next = parseTab(searchParams.get('tab'))
    if (!canMutate && (next === 'alerts' || next === 'sheets')) {
      setTab('live')
      router.replace('/admin/presences', { scroll: false })
      return
    }
    setTab(next)
  }, [searchParams, canMutate, router])

  const selectTab = (next: Tab) => {
    setTab(next)
    const params = new URLSearchParams(searchParams.toString())
    if (next === 'live') params.delete('tab')
    else params.set('tab', next)
    const qs = params.toString()
    router.replace(qs ? `?${qs}` : '/admin/presences', { scroll: false })
  }

  const {
    draft: filterDraft,
    applied: filters,
    setField: setFilterField,
    apply: applyFilters,
    reset: resetFilters,
    removeFilter,
  } = useMultiCriteriaSearch(PRESENCE_FILTER_DEFAULTS)
  const filterClassId = filters.classId ? Number(filters.classId) : undefined
  const [showManual, setShowManual] = useState(false)
  const [bulkModal, setBulkModal] = useState<BulkModalState>(null)
  const [alertAction, setAlertAction] = useState<{
    type: 'dismiss' | 'validate' | 'notify'
    alert: PresenceSecurityAlert
  } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; studentName: string } | null>(null)
  /** Centre fraude : alertes cochées, et ids visés par la validation groupée en attente de confirmation. */
  const [selectedAlertIds, setSelectedAlertIds] = useState<Set<number>>(() => new Set())
  const [bulkValidateIds, setBulkValidateIds] = useState<number[] | null>(null)

  const { data: stats, isLoading: loadingStats } = usePresenceStats()
  const { data: feed, isLoading: loadingFeed, refetch: refetchFeed } = usePresenceLiveFeed({
    limit: 50,
    ...(filterClassId ? { classId: filterClassId } : {}),
  })
  const { data: alerts, isLoading: loadingAlerts } = usePresenceAlerts(canMutate)
  const { data: classesData } = useClasses()
  const { data: sectionsData } = useSections()
  const classes = useMemo(() => classesData ?? [], [classesData])
  const sections = (sectionsData ?? []).map((s: { id: number; name: string }) => ({
    id: s.id,
    name: s.name,
  }))

  const validate = useValidatePresence()
  const del = useDeletePresence()
  const dismissAlert = useDismissSecurityAlert()
  const validateAlert = useValidateSecurityAlert()
  const validateAlertsBulk = useValidateSecurityAlertsBulk()
  const notifyAlert = useNotifySecurityAlert()

  // La sélection ne garde que les alertes encore affichées (une alerte traitée disparaît du flux).
  const visibleAlertIds = useMemo(() => (alerts ?? []).map((a) => a.id), [alerts])
  const selectedVisibleIds = visibleAlertIds.filter((id) => selectedAlertIds.has(id))
  const allAlertsSelected = visibleAlertIds.length > 0 && selectedVisibleIds.length === visibleAlertIds.length

  function toggleAlertSelection(id: number) {
    setSelectedAlertIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAllAlerts() {
    setSelectedAlertIds(allAlertsSelected ? new Set() : new Set(visibleAlertIds))
  }

  async function confirmBulkValidate() {
    if (!bulkValidateIds?.length) return
    try {
      const result = await validateAlertsBulk.mutateAsync(bulkValidateIds)
      setSelectedAlertIds(new Set(result.failed.map((f) => f.eventId)))
      if (result.failed.length === 0) {
        toast.success(
          `${result.validated.length} présence(s) validée(s)`,
          'Les parents reçoivent le SMS d’arrivée.',
        )
      } else {
        toast.error(
          `${result.validated.length} validée(s), ${result.failed.length} en échec`,
          `Les alertes en échec restent cochées. ${result.failed[0].reason}`,
        )
      }
    } catch (err) {
      toast.error('Validation impossible', getApiErrorMessage(err))
    } finally {
      setBulkValidateIds(null)
    }
  }

  const STAT_CARDS: {
    label: string
    value: number | string
    color: 'emerald' | 'rose' | 'amber' | 'cyan' | 'red'
    Icon: React.ElementType
    share?: number
  }[] = [
    { label: 'Présents', value: stats?.present ?? '—', color: 'emerald', Icon: CheckCircle2, share: stats?.present },
    { label: 'Absents', value: stats?.absent ?? '—', color: 'rose', Icon: XCircle, share: stats?.absent },
    { label: 'Retards', value: stats?.late ?? '—', color: 'amber', Icon: Clock, share: stats?.late },
    { label: 'Total élèves', value: stats?.totalStudents ?? '—', color: 'cyan', Icon: Activity },
    { label: 'Fraudes critiques', value: stats?.criticalFraud ?? '—', color: 'red', Icon: ShieldAlert },
  ]

  const COLORS: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-600/10',
    rose: 'bg-rose-50 text-rose-600 ring-rose-600/10',
    amber: 'bg-amber-50 text-amber-600 ring-amber-600/10',
    cyan: 'bg-cyan-50 text-cyan-600 ring-cyan-600/15',
    red: 'bg-red-50 text-red-600 ring-red-600/10',
  }

  /** Liseré du haut des cartes et barre de proportion. */
  const ACCENT: Record<string, string> = {
    emerald: 'bg-emerald-400',
    rose: 'bg-rose-400',
    amber: 'bg-amber-400',
    cyan: 'bg-gradient-to-r from-cyan-500 to-teal-400',
    red: 'bg-red-500',
  }

  const filteredFeedEntries = useMemo(() => {
    const entries = feed?.entries ?? []
    const q = String(filters.search ?? '').toLowerCase().trim()
    const status = String(filters.status ?? '')
    return entries.filter((entry) => {
      if (status && entry.status !== status) return false
      if (!q) return true
      return (
        entry.studentName?.toLowerCase().includes(q) ||
        entry.matricule?.toLowerCase().includes(q) ||
        entry.className?.toLowerCase().includes(q)
      )
    })
  }, [feed?.entries, filters.search, filters.status])

  const filterChips = useMemo(() => {
    const chips: { id: string; label: string }[] = []
    if (filters.search) chips.push({ id: 'search', label: `Texte : ${filters.search}` })
    if (filters.classId) {
      const name = classes.find((c) => c.id === Number(filters.classId))?.name ?? filters.classId
      chips.push({ id: 'classId', label: `Classe : ${name}` })
    }
    if (filters.status) {
      const statusLabel = { PRESENT: 'Présent', LATE: 'Retard', ABSENT: 'Absent' }[String(filters.status)] ?? filters.status
      chips.push({ id: 'status', label: `Statut : ${statusLabel}` })
    }
    return chips
  }, [filters, classes])

  const TABS: { key: Tab; label: string; icon: typeof Activity; badge?: number }[] = [
    { key: 'live', label: 'Flux en direct', icon: Activity },
    { key: 'history', label: 'Historique', icon: History },
    { key: 'heatmap', label: 'Affluence', icon: BarChart3 },
    ...(canMutate
      ? [
          { key: 'sheets' as const, label: 'Cahiers d\'appel', icon: ClipboardList },
          { key: 'alerts' as const, label: 'Alertes', icon: ShieldAlert, badge: alerts?.length ?? 0 },
        ]
      : []),
  ]

  function openBulkSheet(params?: OpenAttendanceSheetParams) {
    setBulkModal({
      classId: params?.classId,
      sessionDate: params?.sessionDate,
    })
    selectTab('sheets')
  }

  async function confirmAlertAction() {
    if (!alertAction) return
    const { type, alert } = alertAction
    try {
      if (type === 'dismiss') {
        await dismissAlert.mutateAsync({ eventId: alert.id })
        toast.success('Alerte ignorée', 'Elle n\'apparaîtra plus dans le feed actif.')
      } else if (type === 'validate') {
        await validateAlert.mutateAsync(alert.id)
        toast.success('Présence validée', 'L\'alerte a été levée après contrôle.')
      } else {
        await notifyAlert.mutateAsync({ eventId: alert.id })
        toast.success('Notification envoyée', 'Le parent ou l\'élève sera informé.')
      }
    } catch (err) {
      toast.error('Action impossible', getApiErrorMessage(err))
    } finally {
      setAlertAction(null)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      await del.mutateAsync({ id: deleteTarget.id, reason: 'Suppression administrative' })
      toast.success('Présence supprimée', deleteTarget.studentName)
    } catch (err) {
      toast.error('Suppression impossible', getApiErrorMessage(err))
    } finally {
      setDeleteTarget(null)
    }
  }

  const alertActionLoading =
    dismissAlert.isPending || validateAlert.isPending || notifyAlert.isPending || validateAlertsBulk.isPending
  const rate = Math.max(0, Math.min(100, Number(stats?.attendanceRate ?? 0)))
  const totalStudents = Number(stats?.totalStudents ?? 0)

  return (
    <div className="min-h-screen bg-gradient-to-b from-cyan-50/50 via-zinc-50 to-zinc-100/80">
      {/* ── En-tête turquoise ─────────────────────────────────────────── */}
      <motion.div
        className="relative overflow-hidden bg-gradient-to-br from-cyan-700 via-cyan-600 to-teal-500 text-white"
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
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-widest text-cyan-100">
                Registre d&apos;assiduité
              </p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight">Présences</h1>
              <p className="mt-1 text-sm text-cyan-50/90" suppressHydrationWarning>
                <span className="capitalize">
                  {new Date().toLocaleDateString('fr-FR', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                {' · '}
                {canMutate
                  ? 'Flux en direct, cahiers d\'appel et alertes fraude'
                  : 'Consultation du flux en direct et de l\'historique'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canMutate && (
                <Link
                  href="/admin/settings#pointage"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-white ring-1 ring-white/25 backdrop-blur transition-colors hover:bg-white/20"
                >
                  <Settings2 size={14} />
                  Paramètres
                </Link>
              )}
              {canMutate && (
                <>
                  <button
                    type="button"
                    onClick={() => openBulkSheet()}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/30 backdrop-blur transition-colors hover:bg-white/25"
                  >
                    <ClipboardList size={15} />
                    Cahier d&apos;appel
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowManual(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-cyan-700 shadow-sm transition-colors hover:bg-cyan-50"
                  >
                    <Plus size={15} />
                    Saisie manuelle
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Taux du jour */}
          <div className="mt-6 rounded-2xl bg-white/10 px-5 py-4 ring-1 ring-white/20 backdrop-blur">
            {loadingStats ? (
              <div className="h-10 animate-pulse rounded-xl bg-white/15" />
            ) : (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-bold tabular-nums">{rate.toFixed(1)}</span>
                  <span className="text-lg font-semibold text-cyan-100">%</span>
                </div>
                <div className="min-w-[12rem] flex-1">
                  <div className="flex items-center justify-between text-xs text-cyan-50/90">
                    <span className="font-medium">Taux de présence du jour</span>
                    <span className="tabular-nums">
                      {stats?.present ?? 0} présent(s) sur {totalStudents || '—'}
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-white via-cyan-100 to-teal-200 shadow-[0_0_12px_rgba(255,255,255,0.5)] transition-all duration-700"
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <motion.div
        className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        {/* ── Indicateurs ──────────────────────────────────────────────── */}
        <motion.div variants={fadeUp} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {STAT_CARDS.map(({ label, value, color, Icon, share }) => (
            <div
              key={label}
              className="relative overflow-hidden rounded-2xl border border-zinc-200/70 bg-white px-5 py-4 shadow-sm"
            >
              <span className={cn('absolute inset-x-0 top-0 h-1', ACCENT[color])} aria-hidden />
              {loadingStats ? (
                <Skeleton className="h-14" />
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">{label}</p>
                      <p className="text-2xl font-bold tabular-nums text-zinc-900">{value}</p>
                    </div>
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
                        COLORS[color],
                      )}
                    >
                      <Icon size={18} />
                    </span>
                  </div>
                  {share != null && totalStudents > 0 && (
                    <div className="mt-3 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className={cn('h-full rounded-full', ACCENT[color])}
                          style={{ width: `${Math.min(100, (share / totalStudents) * 100)}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium tabular-nums text-zinc-500">
                        {Math.round((share / totalStudents) * 100)}%
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </motion.div>

        <AdminMultiCriteriaSearch
          title="Filtrer les présences"
          primaryPlaceholder="Élève, matricule, classe…"
          values={filterDraft}
          onChange={(id, value) => setFilterField(id as keyof typeof PRESENCE_FILTER_DEFAULTS, value)}
          onApply={applyFilters}
          onReset={resetFilters}
          activeChips={filterChips}
          onRemoveChip={(id) => removeFilter(id as keyof typeof PRESENCE_FILTER_DEFAULTS)}
          resultCount={tab === 'live' ? filteredFeedEntries.length : undefined}
          loading={loadingFeed}
          fields={[
            {
              id: 'classId',
              type: 'select',
              label: 'Classe',
              options: classes.map((c: ClassListItem) => ({ value: String(c.id), label: c.name })),
            },
            {
              id: 'status',
              type: 'select',
              label: 'Statut pointage',
              options: [
                { value: 'PRESENT', label: 'Présent' },
                { value: 'LATE', label: 'Retard' },
                { value: 'ABSENT', label: 'Absent' },
              ],
            },
          ]}
        />

        <motion.div variants={fadeUp}>
          {/* ── Onglets ──────────────────────────────────────────────── */}
          <nav
            role="tablist"
            aria-label="Sections des présences"
            className="mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-zinc-200/70 bg-white p-1 shadow-sm sm:inline-flex"
          >
            {TABS.map(({ key, label, icon: TabIcon, badge }) => {
              const active = tab === key
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectTab(key)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all',
                    active
                      ? 'bg-gradient-to-r from-cyan-600 to-teal-500 text-white shadow-sm'
                      : 'text-zinc-600 hover:bg-cyan-50/60 hover:text-cyan-800',
                  )}
                >
                  <TabIcon size={15} />
                  {label}
                  {badge != null && badge > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-px text-[11px] font-bold tabular-nums',
                        active ? 'bg-white/25 text-white' : 'bg-red-50 text-red-600 ring-1 ring-red-100',
                      )}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* ── Flux en direct ───────────────────────────────────────── */}
          {tab === 'live' && (
            <div className="overflow-hidden rounded-2xl border border-zinc-200/70 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600 ring-1 ring-cyan-100">
                    <Activity size={15} />
                  </span>
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                      Flux en direct
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-semibold text-cyan-700 ring-1 ring-cyan-100">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-500" />
                        </span>
                        En direct
                      </span>
                    </p>
                    <p className="text-xs text-zinc-500">
                      {feed ? `${feed.total} enregistrement(s) · ` : ''}actualisation automatique toutes les 15 secondes
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => refetchFeed()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-cyan-200 hover:bg-cyan-50 hover:text-cyan-800"
                >
                  <RefreshCw size={12} />
                  Actualiser
                </button>
              </div>

              {loadingFeed ? (
                <div className="space-y-2 p-5">
                  {[...Array(6)].map((_, i) => (
                    <Skeleton key={i} className="h-12" />
                  ))}
                </div>
              ) : filteredFeedEntries.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-100 bg-zinc-50/70">
                        <th className={cn(TH, 'pl-5 sm:pl-6')}>Élève</th>
                        <th className={TH}>Classe</th>
                        <th className={TH}>Statut</th>
                        <th className={TH}>Méthode</th>
                        <th className={TH}>Heure</th>
                        <th className={TH}>Risque</th>
                        {canMutate && <th className={cn(TH, 'pr-5 text-right sm:pr-6')}>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFeedEntries.map((entry) => {
                        const risk = entry.security?.riskScore ?? 0
                        const isSuspicious = entry.security?.isSuspicious
                        return (
                          <tr
                            key={entry.id}
                            className={cn(
                              'border-b border-zinc-50 transition-colors last:border-0 hover:bg-cyan-50/30',
                              isSuspicious && 'bg-red-50/40 shadow-[inset_3px_0_0_0_rgb(248,113,113)] hover:bg-red-50/60',
                            )}
                          >
                            <td className="py-3 pl-5 pr-4 sm:pl-6">
                              <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-100 to-teal-50 text-xs font-bold text-cyan-800 ring-1 ring-cyan-200/70">
                                  {initials(entry.studentName)}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-medium leading-tight text-zinc-900">{entry.studentName}</p>
                                  {entry.matricule && (
                                    <p className="font-mono text-[11px] text-zinc-400">{entry.matricule}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {entry.className ? (
                                <span className="rounded-lg bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                                  {entry.className}
                                </span>
                              ) : (
                                <span className="text-xs text-zinc-300">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <PresenceScanBadges status={entry.status} direction={entry.direction} />
                            </td>
                            <td className="px-4 py-3">
                              {entry.method ? (
                                <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-medium text-cyan-800 ring-1 ring-cyan-100">
                                  {methodLabel(entry.method)}
                                </span>
                              ) : (
                                <span className="text-xs text-zinc-300">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs tabular-nums text-zinc-600">
                              {new Date(entry.scannedAt).toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="px-4 py-3">
                              {risk > 0 ? (
                                <span
                                  className={cn(
                                    'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ring-1',
                                    risk >= 70
                                      ? 'bg-red-50 text-red-700 ring-red-100'
                                      : risk >= 40
                                        ? 'bg-amber-50 text-amber-700 ring-amber-100'
                                        : 'bg-zinc-100 text-zinc-500 ring-zinc-200',
                                  )}
                                >
                                  {risk}%
                                </span>
                              ) : (
                                <span className="text-xs text-zinc-300">—</span>
                              )}
                            </td>
                            {canMutate && (
                              <td className="py-3 pl-4 pr-5 sm:pr-6">
                                <div className="flex items-center justify-end gap-1">
                                  {isSuspicious && (
                                    <button
                                      type="button"
                                      onClick={() => validate.mutate({ id: entry.id })}
                                      disabled={validate.isPending}
                                      title="Valider"
                                      aria-label={`Valider la présence de ${entry.studentName}`}
                                      className="rounded-lg p-1.5 text-emerald-600 transition-colors hover:bg-emerald-50 disabled:opacity-50"
                                    >
                                      <CheckCheck size={15} />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({
                                        id: entry.id,
                                        studentName: entry.studentName,
                                      })
                                    }
                                    disabled={del.isPending}
                                    title="Supprimer"
                                    aria-label={`Supprimer la présence de ${entry.studentName}`}
                                    className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyPanel
                  icon={Activity}
                  message="Aucun enregistrement pour l’instant"
                  hint="Les pointages apparaissent ici dès qu’ils arrivent (actualisation toutes les 15 secondes)."
                />
              )}
            </div>
          )}

          {/* ── Historique ───────────────────────────────────────────── */}
          {tab === 'history' && (
            <div className="overflow-hidden rounded-2xl border border-zinc-200/70 bg-white shadow-sm">
              <PanelHeader
                icon={History}
                title="Historique"
                subtitle="Présents, retards et absences, par classe et par période"
              />
              <div className="p-5 sm:p-6">
                <AttendanceHistoryPanel
                  mode="admin"
                  classes={classes.map((c: ClassListItem) => ({
                    id: c.id,
                    name: c.name,
                    sectionId: c.sectionId,
                  }))}
                  sections={sections}
                  initialClassId={filterClassId ?? ''}
                />
              </div>
            </div>
          )}

          {/* ── Affluence par heure ──────────────────────────────────── */}
          {tab === 'heatmap' && (
            <div className="overflow-hidden rounded-2xl border border-zinc-200/70 bg-white shadow-sm">
              <PanelHeader
                icon={BarChart3}
                title="Affluence par heure"
                subtitle="Nombre de pointages par heure — aujourd’hui"
              />
              <div className="p-5 sm:p-6">
                <HeatmapChart classId={filterClassId} />
              </div>
            </div>
          )}

          {tab === 'sheets' && canMutate && (
            <PendingSheetsPanel classId={filterClassId} onOpenSheet={openBulkSheet} />
          )}

          {/* ── Alertes ──────────────────────────────────────────────── */}
          {tab === 'alerts' && canMutate && (
            <div className="overflow-hidden rounded-2xl border border-zinc-200/70 bg-white shadow-sm">
              <PanelHeader
                icon={ShieldAlert}
                tone="red"
                title="Alertes de sécurité"
                subtitle="Pointages suspects à contrôler : ignorer, valider ou prévenir le parent"
                action={
                  alerts && alerts.length > 0 ? (
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-red-600 ring-1 ring-red-100">
                      {alerts.length}
                    </span>
                  ) : undefined
                }
              />

              {loadingAlerts ? (
                <div className="space-y-2 p-5">
                  {[...Array(4)].map((_, i) => (
                    <Skeleton key={i} className="h-20" />
                  ))}
                </div>
              ) : alerts?.length ? (
                <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3 sm:px-5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600">
                    <input
                      type="checkbox"
                      checked={allAlertsSelected}
                      onChange={toggleAllAlerts}
                      disabled={alertActionLoading}
                      className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                      aria-label="Tout sélectionner"
                    />
                    {selectedVisibleIds.length > 0
                      ? `${selectedVisibleIds.length} sélectionnée(s)`
                      : 'Tout sélectionner'}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkValidateIds(selectedVisibleIds)}
                      disabled={alertActionLoading || selectedVisibleIds.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                    >
                      <CheckCheck size={14} /> Valider la sélection ({selectedVisibleIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkValidateIds(visibleAlertIds)}
                      disabled={alertActionLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                    >
                      <CheckCheck size={14} /> Tout valider ({visibleAlertIds.length})
                    </button>
                  </div>
                </div>
                <ul className="space-y-3 p-4 sm:p-5">
                  {alerts.map((alert) => {
                    const severe = alert.isSuspectedFraud || alert.fraudScore >= 70
                    const medium = !severe && alert.fraudScore >= 40
                    const selected = selectedAlertIds.has(alert.id)
                    return (
                      <li
                        key={alert.id}
                        className={cn(
                          'relative overflow-hidden rounded-xl border bg-white py-4 pl-5 pr-4 transition-shadow hover:shadow-sm',
                          severe ? 'border-red-200' : medium ? 'border-amber-200' : 'border-zinc-200',
                          selected && 'ring-2 ring-emerald-300',
                        )}
                      >
                        <span
                          className={cn(
                            'absolute inset-y-0 left-0 w-1',
                            severe ? 'bg-red-500' : medium ? 'bg-amber-400' : 'bg-zinc-300',
                          )}
                          aria-hidden
                        />
                        {/* Grille fixe : case, initiales, identité, actions — mêmes colonnes pour chaque alerte. */}
                        <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 md:grid-cols-[auto_auto_minmax(0,1fr)_auto]">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleAlertSelection(alert.id)}
                            disabled={alertActionLoading}
                            className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                            aria-label={`Sélectionner ${formatStudentFullName(alert.presence?.student ?? {})}`}
                          />
                          <span
                            className={cn(
                              'flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ring-1',
                              severe
                                ? 'bg-red-50 text-red-700 ring-red-100'
                                : medium
                                  ? 'bg-amber-50 text-amber-700 ring-amber-100'
                                  : 'bg-zinc-100 text-zinc-600 ring-zinc-200',
                            )}
                          >
                            {initials(formatStudentFullName(alert.presence?.student ?? {}))}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className="truncate text-sm font-semibold text-zinc-900">
                                {formatStudentFullName(alert.presence?.student ?? {})}
                              </span>
                              {alert.presence?.student?.matricule && (
                                <span className="font-mono text-[11px] text-zinc-400">
                                  {alert.presence.student.matricule}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                              <span>Classe : {alert.presence?.class?.name ?? '—'}</span>
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1',
                                  severe
                                    ? 'bg-red-50 text-red-700 ring-red-100'
                                    : medium
                                      ? 'bg-amber-50 text-amber-700 ring-amber-100'
                                      : 'bg-zinc-100 text-zinc-600 ring-zinc-200',
                                )}
                              >
                                {labelFraudScore(alert.fraudScore, alert.isSuspectedFraud)}
                              </span>
                              {labelFraudReasons(alert.fraudReasons).map((reason) => (
                                <span
                                  key={reason}
                                  className="rounded-full bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-600 ring-1 ring-zinc-200"
                                >
                                  {reason}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="col-span-3 col-start-1 md:col-span-1 md:col-start-4">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setAlertAction({ type: 'dismiss', alert })}
                                disabled={alertActionLoading}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-40"
                              >
                                <EyeOff size={12} /> Ignorer
                              </button>
                              <button
                                type="button"
                                onClick={() => setAlertAction({ type: 'validate', alert })}
                                disabled={alertActionLoading}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                              >
                                <CheckCheck size={12} /> Valider
                              </button>
                              <button
                                type="button"
                                onClick={() => setAlertAction({ type: 'notify', alert })}
                                disabled={alertActionLoading}
                                className="inline-flex items-center gap-1 rounded-lg border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-medium text-cyan-800 hover:bg-cyan-100 disabled:opacity-40"
                              >
                                <Bell size={12} /> Notifier
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
                </>
              ) : (
                <EmptyPanel
                  icon={ShieldCheck}
                  tone="emerald"
                  message="Aucune alerte de sécurité active"
                  hint="Les pointages suspects (horaires, lieux, doublons) apparaîtront ici."
                />
              )}
            </div>
          )}
        </motion.div>
      </motion.div>

      {canMutate && showManual && <ManualRecordModal onClose={() => setShowManual(false)} />}
      {canMutate && bulkModal && (
        <BulkPresenceGrid
          initialClassId={bulkModal.classId}
          initialSessionDate={bulkModal.sessionDate}
          onClose={() => setBulkModal(null)}
        />
      )}

      <ConfirmDialog
        open={alertAction != null}
        title={
          alertAction?.type === 'dismiss'
            ? 'Ignorer cette alerte ?'
            : alertAction?.type === 'validate'
              ? 'Valider cette présence ?'
          : 'Envoyer une notification ?'
        }
        description={
          alertAction?.type === 'dismiss'
            ? "L'alerte sera archivée sans action sur la présence."
            : alertAction?.type === 'validate'
              ? "La présence sera confirmée, l'alerte levée et le parent prévenu par SMS de l'arrivée."
              : 'Un message sera envoyé au contact enregistré pour cet élève.'
        }
        impact={
          alertAction
            ? [
          `Élève : ${formatStudentFullName(alertAction.alert.presence?.student ?? {})}`,
          labelFraudScore(alertAction.alert.fraudScore, alertAction.alert.isSuspectedFraud),
              ]
            : []
        }
        confirmLabel={
          alertAction?.type === 'dismiss'
            ? 'Ignorer'
            : alertAction?.type === 'validate'
              ? 'Valider'
          : 'Notifier'
        }
        loading={alertActionLoading}
        onConfirm={confirmAlertAction}
        onCancel={() => setAlertAction(null)}
      />

      <ConfirmDialog
        open={bulkValidateIds != null}
        title={`Valider ${bulkValidateIds?.length ?? 0} présence(s) ?`}
        description="Chaque élève passe « Présent », l'alerte est levée et le parent reçoit le SMS d'arrivée avec l'heure réelle du scan."
        impact={[
          `${bulkValidateIds?.length ?? 0} alerte(s) — jusqu'à ${bulkValidateIds?.length ?? 0} SMS envoyés`,
          'À réserver aux fausses alertes (ex. GPS imprécis)',
        ]}
        confirmLabel="Valider"
        loading={validateAlertsBulk.isPending}
        onConfirm={confirmBulkValidate}
        onCancel={() => setBulkValidateIds(null)}
      />

      <ConfirmDialog
        open={deleteTarget != null}
        title="Supprimer cette présence ?"
        description="Cette action est irréversible. La ligne sera retirée du registre du jour."
        impact={deleteTarget ? [`Élève : ${deleteTarget.studentName}`] : []}
        confirmLabel="Supprimer"
        variant="danger"
        loading={del.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
