'use client'

import { useMemo, useState } from 'react'
import { CalendarCheck, CheckCircle2, Download, Eye, Lock, Loader2, RefreshCw, XCircle } from 'lucide-react'
import { FinancePanel } from '@/components/finance/finance-page-shell'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useCloseMonth, useMonthClosureReadiness, useMonthClosures } from '@/lib/hooks/use-finance'
import { financeRoleApi } from '@/lib/finance/api/finance.api'
import { downloadBlob } from '@/lib/finance/download-blob'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { cn } from '@/lib/utils'
import {
  calendarMonthBounds,
  canCloseMonth,
  closureCheckTitle,
  closureOriginLabel,
  closuresNewestFirst,
  monthLabelFr,
  previousCalendarMonth,
  readyToClose,
  shortFingerprint,
} from '@/lib/finance/month-closure'

function formatDateTimeFr(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
}

/**
 * Clôture du mois (direction) : vérifications du serveur, clôture définitive, mois déjà figés.
 * Le mois s'entend au calendrier (1er → dernier jour), comme le figé enregistré par le serveur.
 */
export function MonthClosurePanel({
  role,
  onShowMonth,
}: {
  role: string | null | undefined
  /** Affiche le rapport du mois sur ses bornes calendaires (le figé s'il est clôturé). */
  onShowMonth: (month: string) => void
}) {
  const toast = useToast()
  const [month, setMonth] = useState(() => previousCalendarMonth())
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pdfMonth, setPdfMonth] = useState<string | null>(null)

  const closures = useMonthClosures()
  const readiness = useMonthClosureReadiness(month || null)
  const closeMonth = useCloseMonth()

  const rows = useMemo(() => closuresNewestFirst(closures.data ?? []), [closures.data])
  const closedRow = rows.find((r) => r.month === month) ?? null
  const isClosed = closedRow != null || readiness.data?.closed === true
  const checks = readiness.data?.checks ?? []
  const ready = readyToClose(checks)
  const mayClose = canCloseMonth(role)
  const label = monthLabelFr(month)

  async function confirmClose() {
    try {
      const result = await closeMonth.mutateAsync(month)
      setConfirmOpen(false)
      toast.success(`${label} clôturé`, `Rapport figé. Empreinte ${shortFingerprint(result.snapshotSha256)}.`)
      onShowMonth(month)
    } catch (err) {
      setConfirmOpen(false)
      toast.error('Clôture refusée', getApiErrorMessage(err))
    }
  }

  async function downloadFrozenPdf(target: string) {
    setPdfMonth(target)
    try {
      const blob = await financeRoleApi.exportMonthlySituationPdf(calendarMonthBounds(target))
      downloadBlob(blob, `situation-financiere-${target.replace('-', '')}-figee.pdf`)
    } catch (err) {
      toast.error('PDF indisponible', getApiErrorMessage(err))
    } finally {
      setPdfMonth(null)
    }
  }

  return (
    <FinancePanel
      title="Clôture du mois"
      icon={CalendarCheck}
      className="mb-6 print:hidden"
      headerRight={
        <button
          type="button"
          onClick={() => {
            void closures.refetch()
            void readiness.refetch()
          }}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100"
          aria-label="Actualiser l’état de clôture"
        >
          <RefreshCw size={12} className={readiness.isFetching || closures.isFetching ? 'animate-spin' : ''} />
          Actualiser
        </button>
      }
    >
      <div className="space-y-5 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-zinc-500">
            Mois à clôturer
            <input
              type="month"
              lang="fr"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="mt-1 block rounded-lg border border-zinc-200 px-3 py-2 text-sm"
            />
          </label>
          <p className="pb-2 text-xs text-zinc-500">
            Du 1er au dernier jour de {label}. Une fois clôturé, le rapport ne change plus : les corrections
            apparaissent le mois suivant, en « Régularisations sur mois antérieurs ».
          </p>
        </div>

        {isClosed ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <p className="flex items-center gap-2 text-sm text-emerald-800">
              <Lock size={16} />
              <span>
                <strong className="capitalize">{label}</strong> est clôturé
                {closedRow ? (
                  <>
                    {' '}le {formatDateTimeFr(closedRow.closedAt)}
                    {closedRow.closedByName ? <> par {closedRow.closedByName}</> : null}
                    {closedRow.origin === 'INITIAL_FREEZE' ? ' (gel initial)' : null}.
                  </>
                ) : (
                  '.'
                )}
              </span>
            </p>
            <button
              type="button"
              onClick={() => onShowMonth(month)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
            >
              <Eye size={14} /> Afficher le rapport figé
            </button>
          </div>
        ) : readiness.isLoading ? (
          <p className="text-sm text-zinc-400 animate-pulse">Vérification de {label}…</p>
        ) : readiness.isError ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            Vérifications indisponibles. {getApiErrorMessage(readiness.error)}
          </p>
        ) : (
          <div className="space-y-3">
            <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200" aria-label={`Vérifications avant la clôture de ${label}`}>
              {checks.map((check) => (
                <li key={check.code} className="flex items-start gap-3 px-4 py-2.5">
                  {check.ok ? (
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" aria-label="Vérifié" />
                  ) : (
                    <XCircle size={16} className="mt-0.5 shrink-0 text-red-600" aria-label="À régler" />
                  )}
                  <div className="min-w-0">
                    <p className={cn('text-sm font-medium', check.ok ? 'text-zinc-800' : 'text-red-800')}>
                      {closureCheckTitle(check)}
                    </p>
                    <p className="text-xs text-zinc-500">{check.message}</p>
                  </div>
                </li>
              ))}
            </ul>

            {mayClose ? (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  disabled={!ready || closeMonth.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
                >
                  {closeMonth.isPending ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
                  Clôturer {label}
                </button>
                {!ready ? (
                  <p className="text-xs text-zinc-500">Réglez d’abord les points en rouge, puis actualisez.</p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                {ready
                  ? `${label} est prêt : la clôture est faite par l’administrateur ou le préfet.`
                  : 'La clôture est faite par l’administrateur ou le préfet, une fois les points en rouge réglés.'}
              </p>
            )}
          </div>
        )}

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Mois clôturés</h3>
          {closures.isLoading ? (
            <p className="text-sm text-zinc-400 animate-pulse">Chargement…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-zinc-500">Aucun mois clôturé pour l’instant.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-zinc-50 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    <th className="px-3 py-2">Mois</th>
                    <th className="px-3 py-2">Clôturé le</th>
                    <th className="px-3 py-2">Par</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Empreinte</th>
                    <th className="px-3 py-2 text-right">Rapport figé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {rows.map((row) => (
                    <tr key={row.month}>
                      <td className="px-3 py-2 font-medium capitalize text-zinc-800">{monthLabelFr(row.month)}</td>
                      <td className="px-3 py-2 text-zinc-600">{formatDateTimeFr(row.closedAt)}</td>
                      <td className="px-3 py-2 text-zinc-600">{row.closedByName ?? '—'}</td>
                      <td className="px-3 py-2 text-zinc-600">{closureOriginLabel(row.origin)}</td>
                      <td className="px-3 py-2 font-mono text-xs text-zinc-500" title={row.snapshotSha256}>
                        {shortFingerprint(row.snapshotSha256)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => onShowMonth(row.month)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100"
                            aria-label={`Afficher le rapport figé de ${monthLabelFr(row.month)}`}
                          >
                            <Eye size={12} /> Afficher
                          </button>
                          <button
                            type="button"
                            onClick={() => void downloadFrozenPdf(row.month)}
                            disabled={pdfMonth != null}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
                            aria-label={`Télécharger le PDF figé de ${monthLabelFr(row.month)}`}
                          >
                            {pdfMonth === row.month ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                            PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={`Clôturer ${label} ?`}
        description="Le rapport du mois est figé tel qu’il est maintenant, avec une empreinte. C’est définitif : un mois clôturé ne se rouvre pas."
        impact={[
          'Le PDF et l’Excel de ce mois seront réimprimés à l’identique.',
          'Toute correction ultérieure passera dans le mois en cours, en « Régularisations sur mois antérieurs ».',
          'La clôture est inscrite au journal d’audit à votre nom.',
        ]}
        confirmLabel={`Clôturer ${label}`}
        variant="danger"
        loading={closeMonth.isPending}
        onConfirm={() => void confirmClose()}
        onCancel={() => setConfirmOpen(false)}
      />
    </FinancePanel>
  )
}
