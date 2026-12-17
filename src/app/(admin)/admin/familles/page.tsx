'use client'

import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertOctagon, AlertTriangle, FileSpreadsheet, FileText, Info, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import { familiesApi } from '@/lib/admin/api/families.api'
import {
  SEVERITY_OF,
  TAB_LABEL,
  defaultTab,
  severityTotals,
  visibleTabs,
  type AnomalyCode,
  type FamilyAnomaly,
  type Severity,
} from '@/lib/admin/families/family-anomalies'
import { familiesAnomaliesKey, markFamiliesUnavailable } from '@/lib/admin/families/families-query'
import { exportFamiliesCsv, exportFamiliesPdf } from '@/lib/admin/families/families-export'
import { apiErrorCode, canCorrectGuardians, isNotDeployed } from '@/lib/admin/guardians/guardian-errors'
import { getApiErrorMessage } from '@/lib/api/client'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FamilyAnomalyCard, SEVERITY_STYLE } from '@/components/admin/families/FamilyAnomalyCard'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 50

const KPI: { severity: Severity; label: string; icon: typeof AlertOctagon }[] = [
  { severity: 'blocking', label: 'Bloquent les SMS', icon: AlertOctagon },
  { severity: 'review', label: 'À vérifier', icon: AlertTriangle },
  { severity: 'info', label: 'Format du numéro', icon: Info },
]

export default function FamiliesToCheckPage() {
  const { user } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const allowed = canCorrectGuardians(user?.role)

  const [includeDismissed, setIncludeDismissed] = useState(false)
  const [tab, setTab] = useState<AnomalyCode | null>(null)
  const [shown, setShown] = useState(PAGE_SIZE)
  const [dismissing, setDismissing] = useState<FamilyAnomaly | null>(null)
  const [reason, setReason] = useState('')

  const query = useQuery({
    queryKey: familiesAnomaliesKey(includeDismissed),
    queryFn: () => familiesApi.listAnomalies(includeDismissed),
    enabled: allowed,
    staleTime: 60_000,
    retry: (count, err) => !isNotDeployed(err) && count < 2,
  })
  const notDeployed = query.isError && isNotDeployed(query.error)

  useEffect(() => {
    if (notDeployed) markFamiliesUnavailable()
  }, [notDeployed])

  const counts = useMemo(() => query.data?.counts ?? {}, [query.data])
  const tabs = useMemo(() => visibleTabs(counts), [counts])
  const totals = useMemo(() => severityTotals(counts), [counts])

  // Onglet actif : celui choisi s'il existe encore, sinon le premier non vide.
  const activeTab = tab && tabs.some((t) => t.code === tab) ? tab : defaultTab(counts)
  const items = useMemo(
    () => (query.data?.items ?? []).filter((a) => a.code === activeTab),
    [query.data, activeTab],
  )

  const dismiss = useMutation({
    mutationFn: (a: FamilyAnomaly) => familiesApi.dismissAnomaly({ key: a.key, fingerprint: a.fingerprint, reason: reason.trim() }),
    onSuccess: async () => {
      toast.success('Signalement écarté', 'Il réapparaîtra si la situation change.')
      setDismissing(null)
      setReason('')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'families'] })
    },
    onError: async (err) => {
      setDismissing(null)
      if (apiErrorCode(err) === 'ANOMALY_CHANGED') {
        toast.info('La situation a changé', 'La liste a été mise à jour.')
        await queryClient.invalidateQueries({ queryKey: ['admin', 'families'] })
        return
      }
      toast.error('Échec', getApiErrorMessage(err))
    },
  })

  if (!allowed) {
    return (
      <EmptyState icon={ShieldCheck} title="Accès réservé" text="Cette page est réservée au secrétariat, à la direction et aux administrateurs." />
    )
  }

  const exportItems = query.data?.items ?? []
  const exportable = !notDeployed && !query.isLoading && exportItems.length > 0

  const runExport = (format: 'CSV' | 'PDF', fn: (items: FamilyAnomaly[]) => void) => {
    try {
      fn(exportItems)
    } catch (err) {
      toast.error(`Export ${format} impossible`, err instanceof Error ? err.message : undefined)
    }
  }

  const updatedAt = query.dataUpdatedAt
    ? new Date(query.dataUpdatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : null

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgb(var(--pf-accent-soft))] text-brand">
            <Users size={19} />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-ink">Familles à vérifier</h1>
            <p className="text-xs text-muted">
              Parents, numéros et élèves à contrôler{updatedAt ? ` · mis à jour à ${updatedAt}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[rgb(var(--pf-accent))]"
              checked={includeDismissed}
              onChange={(e) => {
                setIncludeDismissed(e.target.checked)
                setShown(PAGE_SIZE)
              }}
            />
            Afficher les écartés
          </label>
          <ExportButton
            icon={FileSpreadsheet}
            label="CSV"
            title="Télécharger la liste en CSV (Excel)"
            disabled={!exportable}
            onClick={() => runExport('CSV', exportFamiliesCsv)}
          />
          <ExportButton
            icon={FileText}
            label="PDF"
            title="Télécharger la liste en PDF"
            disabled={!exportable}
            onClick={() => runExport('PDF', exportFamiliesPdf)}
          />
          <button
            type="button"
            onClick={() => void query.refetch()}
            aria-label="Actualiser"
            className="rounded-xl border border-line bg-surface p-2 text-muted transition-colors hover:text-ink"
          >
            <RefreshCw size={15} className={query.isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      {notDeployed ? (
        <EmptyState icon={Info} title="Bientôt disponible" text="Cette page sera disponible après la mise à jour du serveur." />
      ) : query.isError ? (
        <EmptyState
          icon={AlertTriangle}
          title="Chargement impossible"
          text={getApiErrorMessage(query.error)}
          action={<button type="button" onClick={() => void query.refetch()} className="text-sm font-semibold text-brand hover:underline">Réessayer</button>}
        />
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-3">
            {KPI.map(({ severity, label, icon: Icon }) => (
              <div key={severity} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
                <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl ring-1', SEVERITY_STYLE[severity].soft)}>
                  <Icon size={17} />
                </span>
                <div>
                  {query.isLoading ? (
                    <div className="h-6 w-10 animate-pulse rounded bg-canvas" />
                  ) : (
                    <p className="text-2xl font-bold leading-none text-ink">{totals[severity]}</p>
                  )}
                  <p className="mt-1 text-xs text-muted">{label}</p>
                </div>
              </div>
            ))}
          </section>

          {query.isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface ring-1 ring-line" />)}
            </div>
          ) : tabs.length === 0 && !includeDismissed ? (
            <EmptyState icon={ShieldCheck} title="Aucune anomalie" text="Les familles de l’école sont cohérentes." />
          ) : (
            <>
              <nav className="flex flex-wrap gap-2" aria-label="Types de signalement">
                {tabs.map(({ code, count }) => {
                  const on = code === activeTab
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setTab(code)
                        setShown(PAGE_SIZE)
                      }}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                        on
                          ? 'border-brand bg-[rgb(var(--pf-accent-soft))] font-semibold text-brand'
                          : 'border-line bg-surface text-ink hover:border-brand/40',
                      )}
                    >
                      <span className={cn('h-1.5 w-1.5 rounded-full', SEVERITY_STYLE[SEVERITY_OF[code]].dot)} />
                      {TAB_LABEL[code]}
                      <span className={cn('rounded-full px-1.5 text-[11px]', on ? 'bg-white/70 dark:bg-black/20' : 'bg-canvas text-muted')}>
                        {count}
                      </span>
                    </button>
                  )
                })}
              </nav>

              <section className="space-y-3">
                {items.slice(0, shown).map((a) => (
                  <FamilyAnomalyCard
                    key={a.key}
                    anomaly={a}
                    onDismiss={(x) => {
                      setReason('')
                      setDismissing(x)
                    }}
                  />
                ))}
                {items.length === 0 && (
                  <EmptyState icon={ShieldCheck} title="Rien dans cette catégorie" text="Tous les signalements ont été traités ou écartés." />
                )}
                {items.length > shown && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShown((n) => n + PAGE_SIZE)}
                      className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-brand hover:border-brand/40"
                    >
                      Afficher plus ({items.length - shown} restants)
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={dismissing != null}
        title="C’est normal, ne plus signaler ?"
        description="Ce signalement sera masqué. Il réapparaîtra automatiquement si les élèves, les parents ou les numéros concernés changent."
        confirmLabel="Ne plus signaler"
        loading={dismiss.isPending}
        reasonLabel="Pourquoi est-ce normal ? (obligatoire)"
        reasonPlaceholder="Ex. : jumeaux confirmés par l’école, couple qui partage un téléphone…"
        reason={reason}
        onReasonChange={setReason}
        confirmDisabled={reason.trim() === ''}
        onConfirm={() => dismissing && dismiss.mutate(dismissing)}
        onCancel={() => {
          setDismissing(null)
          setReason('')
        }}
      />
    </div>
  )
}

function ExportButton({
  icon: Icon,
  label,
  title,
  disabled,
  onClick,
}: {
  icon: typeof Info
  label: string
  title: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-brand/40 hover:text-brand disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line disabled:hover:text-ink"
    >
      <Icon size={14} />
      {label}
    </button>
  )
}

function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: typeof Info
  title: string
  text: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgb(var(--pf-accent-soft))] text-brand">
        <Icon size={20} />
      </span>
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-md text-xs text-muted">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
