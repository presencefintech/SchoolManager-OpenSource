'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Banknote,
  Calculator,
  CalendarRange,
  CheckCircle,
  Clock,
  Coins,
  Download,
  FileText,
  History,
  Landmark,
  Lock,
  Receipt,
  RefreshCw,
  Send,
  Timer,
  TrendingDown,
  TrendingUp,
  Unlock,
  Wallet,
} from 'lucide-react'
import {
  useSessionSummary,
  useOpenSession,
  useCloseSession,
  useExportCashSession,
  useExportCashSessionReport,
  useResolvedCashSession,
  useFinanceCurrencyConfig,
  useCashSessionHistory,
  useOpeningFloatSuggestion,
  useAddCashSessionMovement,
  useSubmitCashSessionToPromoter,
  useCashOps,
  useGuichetDashboard,
} from '@/lib/hooks/use-finance'
import type { CashLedgerMovementType } from '@/types/finance'
import { fadeUp } from '@/lib/animations'
import { getApiErrorMessage } from '@/lib/api/client'
import { formatMoney } from '@/lib/finance/currency'
import { useSchoolMoney } from '@/lib/finance/use-school-money'
import { formatDualMoney, usdToCdf } from '@/lib/finance/congo-money.utils'
import {
  METHOD_LABELS,
  buildDenomSheet,
  emptyDenomCounts,
  formatDurationMinutes,
} from '@/lib/finance/cash-session.utils'
import { carriedFloatOf, movementTypeLabel, type CaisseTab } from '@/lib/finance/caisse-view'
import {
  CAISSE_BTN_DANGER,
  CAISSE_BTN_PRIMARY,
  CAISSE_BTN_SECONDARY,
  CaisseNotice,
  DESK_SPECIALTY_LABEL,
  DenomPad,
} from '@/components/finance/caisse/caisse-ui'
import {
  HERO_BTN_GLASS,
  HERO_BTN_PRIMARY,
  HeroStat,
  LIST_ROW,
  LIST_TH,
  ListEmpty,
  ListHero,
  ListTabs,
  StatusPill,
} from '@/components/admin/shared/list-ui'
import {
  SETTINGS_INPUT,
  SETTINGS_LABEL,
  SettingsCard,
  SettingsField,
  SettingsToggleRow,
} from '@/components/admin/settings/settings-ui'
import { CashLiveTape } from '@/components/finance/cash-live-tape'
import { CashJournalReport } from '@/components/finance/cash-journal-report'
import { ClassCollectionRank } from '@/components/finance/class-collection-rank'
import { DeskReminders } from '@/components/finance/desk-reminders'
import { useFinanceRealtimeStatus } from '@/lib/finance/hooks/finance-realtime-provider'
import type { CashSessionSummary } from '@/types/finance'
import axios from 'axios'
import { cn } from '@/lib/utils'

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function CaissePage() {
  const [tab, setTab] = useState<CaisseTab>('session')
  const { format: formatLedger } = useSchoolMoney()
  const money = (amount: number, currency?: string) =>
    currency === 'CDF' ? formatMoney(amount, 'CDF') : formatLedger(amount, currency)
  const {
    session: currentSession,
    hasOpenSession,
    isLoading,
    couldNotVerify,
    refetch,
  } = useResolvedCashSession()
  const { data: guichet } = useGuichetDashboard()

  const { data: summaryRaw, isFetching: summaryFetching } = useSessionSummary(
    currentSession?.id ?? 0,
  )
  const summary = summaryRaw as CashSessionSummary | undefined
  const { data: currencyConfig } = useFinanceCurrencyConfig()
  const { data: history } = useCashSessionHistory({ limit: 8 })
  const { data: openingSuggestion } = useOpeningFloatSuggestion(!hasOpenSession)
  const { mutateAsync: openSession, isPending: opening } = useOpenSession()
  const { data: cashOps, isLoading: desksLoading } = useCashOps()
  const cashDesks = useMemo(() => cashOps?.desks ?? [], [cashOps])
  const multiCounterEnabled = Boolean(cashOps?.multiCounterEnabled)
  const { mutateAsync: closeSession, isPending: closing } = useCloseSession()
  const { mutateAsync: addMovement, isPending: moving } = useAddCashSessionMovement()
  const exportSession = useExportCashSession()
  const exportReport = useExportCashSessionReport()
  const { mutateAsync: submitToPromoter, isPending: submitting } =
    useSubmitCashSessionToPromoter()
  const { status: liveStatus, recentCashActivity } = useFinanceRealtimeStatus()
  const [submitOk, setSubmitOk] = useState<string | null>(null)

  const [openForm, setOpenForm] = useState({ openingFloat: '', openingFloatCdf: '', openNotes: '' })
  const [cashDeskId, setCashDeskId] = useState<number | null>(null)
  const selectedDesk = cashDesks.find((d) => d.id === cashDeskId) ?? null
  const selectedDeskBlocked = Boolean(selectedDesk && selectedDesk.canOpen === false)
  const [openUsdCounts, setOpenUsdCounts] = useState(() => emptyDenomCounts('USD'))
  const [openCdfCounts, setOpenCdfCounts] = useState(() => emptyDenomCounts('CDF'))
  const [closeForm, setCloseForm] = useState({ closingCounted: '', closeNotes: '' })
  const [closeUsdCounts, setCloseUsdCounts] = useState(() => emptyDenomCounts('USD'))
  const [closeCdfCounts, setCloseCdfCounts] = useState(() => emptyDenomCounts('CDF'))
  const [useBilletage, setUseBilletage] = useState(true)
  const [suggestionApplied, setSuggestionApplied] = useState(false)
  const [movForm, setMovForm] = useState({
    type: 'VERSEMENT' as CashLedgerMovementType,
    amount: '',
    currency: 'USD' as 'USD' | 'CDF',
    ref: '',
    note: '',
  })
  const [movError, setMovError] = useState<string | null>(null)
  const [movOk, setMovOk] = useState<string | null>(null)
  const [openError, setOpenError] = useState<string | null>(null)
  const [closeError, setCloseError] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [openSuccess, setOpenSuccess] = useState(false)
  const [closeResult, setCloseResult] = useState<{
    variance: number
    status: string
    sessionId: number
    promoterMessage: string | null
    promoterRequired: boolean
  } | null>(null)
  const [recountDiffers, setRecountDiffers] = useState(false)
  const [promoterNotice, setPromoterNotice] = useState<string | null>(null)

  const fxRate =
    currencyConfig?.legacyRate != null && Number(currencyConfig.legacyRate) > 0
      ? Number(currencyConfig.legacyRate)
      : null

  const nestedSummary = (currentSession as { summary?: CashSessionSummary } | null)?.summary
  const live = summary ?? nestedSummary

  const openingFloat = Number(
    live?.openingFloat ??
      live?.openingBalance ??
      currentSession?.openingFloat ??
      currentSession?.openingBalance ??
      0,
  )
  const cashCollected = Number(
    live?.cashCollected ?? live?.totalCollected ?? currentSession?.cashCollected ?? 0,
  )
  const expectedCashUsd = Number(
    live?.expectedCash ?? openingFloat + cashCollected,
  )
  const txCount = Number(live?.transactionCount ?? currentSession?.transactionCount ?? 0)
  const byMethod = live?.byMethod ?? []
  const recentPayments = live?.recentPayments ?? []
  const durationMinutes = live?.durationMinutes
  const cashierName = live?.cashierName ?? currentSession?.cashierName
  const ledgerMovements = live?.ledger?.movements ?? currentSession?.ledger?.movements ?? []
  const ledgerTotals = live?.ledgerTotals ?? currentSession?.ledgerTotals

  const expectedDual = formatDualMoney(expectedCashUsd, fxRate)
  const openSheet = buildDenomSheet('USD', openUsdCounts)
  const openCdfSheet = buildDenomSheet('CDF', openCdfCounts)
  const closeUsdSheet = buildDenomSheet('USD', closeUsdCounts)
  const closeCdfSheet = buildDenomSheet('CDF', closeCdfCounts)
  const floatPolicy = openingSuggestion?.policy
  const dualEnabled = Boolean(floatPolicy?.enableDualCurrencyFloat)
  const mustBilletage = Boolean(floatPolicy?.requireDenominationOnOpen) || useBilletage
  const openingFloatCdfLive = Number(
    (currentSession as { openingFloatCdf?: number | null } | null)?.openingFloatCdf ?? 0,
  )

  useEffect(() => {
    if (hasOpenSession || !multiCounterEnabled || cashDesks.length === 0) return
    const stillValid = cashDesks.some((d) => d.id === cashDeskId && d.canOpen !== false)
    if (stillValid) return
    const firstOpenable = cashDesks.find((d) => d.canOpen !== false)
    setCashDeskId(firstOpenable?.id ?? null)
  }, [hasOpenSession, multiCounterEnabled, cashDesks, cashDeskId])

  const floatLocked = Boolean(openingSuggestion?.lockedToLastClose)

  useEffect(() => {
    const message = openingSuggestion?.pendingPromoterReview?.message
    if (message) setPromoterNotice(message)
  }, [openingSuggestion])

  useEffect(() => {
    if (hasOpenSession || !openingSuggestion || suggestionApplied) return
    setSuggestionApplied(true)
    setOpenForm((p) => ({
      openingFloat: p.openingFloat || String(openingSuggestion.suggested),
      openingFloatCdf:
        p.openingFloatCdf ||
        (openingSuggestion.suggestedCdf != null
          ? String(openingSuggestion.suggestedCdf)
          : p.openingFloatCdf),
      openNotes: p.openNotes,
    }))
    if (openingSuggestion.policy.requireDenominationOnOpen) {
      setUseBilletage(true)
    }
  }, [hasOpenSession, openingSuggestion, suggestionApplied])

  function applySuggestedAmount(amount: number) {
    setOpenForm((p) => ({ ...p, openingFloat: String(amount) }))
    setOpenUsdCounts(emptyDenomCounts('USD'))
    setUseBilletage(Boolean(floatPolicy?.requireDenominationOnOpen))
  }

  function applySuggestedCdf(amount: number) {
    setOpenForm((p) => ({ ...p, openingFloatCdf: String(amount) }))
    setOpenCdfCounts(emptyDenomCounts('CDF'))
  }

  const countedUsd = useMemo(() => {
    if (useBilletage && closeUsdSheet.total > 0) return closeUsdSheet.total
    return Number(closeForm.closingCounted) || 0
  }, [useBilletage, closeUsdSheet.total, closeForm.closingCounted])

  const varianceUsd = countedUsd - expectedCashUsd
  const varianceTone =
    Math.abs(varianceUsd) < 0.02 ? 'success' : Math.abs(varianceUsd) < 5 ? 'warn' : 'danger'

  async function handleOpen(e: React.FormEvent) {
    e.preventDefault()
    setOpenError(null)
    setOpenSuccess(false)
    if (multiCounterEnabled && !cashDeskId) {
      setOpenError('Choisissez le guichet avant d’ouvrir la caisse.')
      return
    }
    if (multiCounterEnabled && selectedDeskBlocked) {
      setOpenError(
        selectedDesk?.occupiedBy
          ? `Le guichet « ${selectedDesk.name} » est déjà occupé.`
          : `Vous n’êtes pas habilité à ouvrir ce guichet.`,
      )
      return
    }
    const suggested = openingSuggestion?.suggested
    const fromBilletage = mustBilletage && openSheet.total > 0 ? openSheet.total : null
    const fromField =
      openForm.openingFloat.trim() !== '' ? Number(openForm.openingFloat) : null
    if (
      floatLocked &&
      mustBilletage &&
      openSheet.total > 0 &&
      suggested != null &&
      Math.abs(openSheet.total - suggested) > 0.05
    ) {
      setOpenError('Le billetage doit correspondre au fond repris de la dernière clôture.')
      return
    }
    const float = floatLocked ? suggested : (fromBilletage ?? fromField ?? suggested)
    if (float == null || Number.isNaN(float) || float < 0) {
      setOpenError(
        floatLocked
          ? 'Le fond d’ouverture reprend votre dernière clôture. Réessayez.'
          : 'Première ouverture : comptez le tiroir et déclarez le fond.',
      )
      return
    }
    const floatCdf =
      dualEnabled
        ? floatLocked && openingSuggestion?.suggestedCdf != null
          ? openingSuggestion.suggestedCdf
          : mustBilletage && openCdfSheet.total > 0
            ? openCdfSheet.total
            : openForm.openingFloatCdf.trim() !== ''
              ? Number(openForm.openingFloatCdf)
              : openingSuggestion?.suggestedCdf ?? undefined
        : undefined
    const sheets = []
    if (mustBilletage && openSheet.lines.length > 0) sheets.push(openSheet)
    if (dualEnabled && mustBilletage && openCdfSheet.lines.length > 0) sheets.push(openCdfSheet)
    try {
      const opened = await openSession({
        ...(multiCounterEnabled && cashDeskId ? { cashDeskId } : {}),
        openingFloat: float,
        openingFloatCdf: floatCdf,
        openNotes: openForm.openNotes || undefined,
        openingSheet: sheets.length ? sheets : undefined,
      })
      const review = (
        opened as { pendingPromoterReview?: { message?: string } | null } | null
      )?.pendingPromoterReview
      if (review?.message) setPromoterNotice(review.message)
      setOpenSuccess(true)
      setOpenForm({ openingFloat: '', openingFloatCdf: '', openNotes: '' })
      setOpenUsdCounts(emptyDenomCounts('USD'))
      setOpenCdfCounts(emptyDenomCounts('CDF'))
      setSuggestionApplied(false)
      refetch()
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        await refetch()
        setOpenError(
          getApiErrorMessage(err) || 'Ce guichet ou cette session est déjà ouvert.',
        )
        return
      }
      setOpenError(getApiErrorMessage(err))
    }
  }

  async function handleClose(e: React.FormEvent) {
    e.preventDefault()
    if (!currentSession?.id) return
    setCloseError(null)
    setCloseResult(null)
    const closedId = currentSession.id
    if (recountDiffers && Math.abs(varianceUsd) > 0.02 && closeForm.closeNotes.trim().length < 8) {
      setCloseError(
        'Décrivez l’écart (8 caractères minimum). Le promoteur le verra plus tard : la caisse n’est pas bloquée.',
      )
      return
    }
    const sheets = []
    if (recountDiffers && useBilletage && closeUsdSheet.lines.length > 0) sheets.push(closeUsdSheet)
    if (recountDiffers && useBilletage && closeCdfSheet.lines.length > 0) sheets.push(closeCdfSheet)
    try {
      const result = await closeSession({
        id: closedId,
        payload: {
          ...(recountDiffers ? { closingCounted: countedUsd } : {}),
          closeNotes: closeForm.closeNotes || undefined,
          fxRateAtClose: fxRate ?? undefined,
          closingSheet: sheets.length ? sheets : undefined,
        },
      })
      const variance = Number(
        (result as { variance?: number })?.variance ?? (recountDiffers ? varianceUsd : 0),
      )
      const status = String(
        (result as { varianceStatus?: string })?.varianceStatus ??
          (Math.abs(variance) < 0.02 ? 'BALANCED' : variance > 0 ? 'OVER' : 'SHORT'),
      )
      const promoter = (
        result as { promoterReview?: { required?: boolean; message?: string | null } }
      )?.promoterReview
      if (promoter?.message) setPromoterNotice(promoter.message)
      setCloseResult({
        variance,
        status,
        sessionId: closedId,
        promoterMessage: promoter?.message ?? null,
        promoterRequired: Boolean(promoter?.required),
      })
      setCloseForm({ closingCounted: '', closeNotes: '' })
      setRecountDiffers(false)
      setCloseUsdCounts(emptyDenomCounts('USD'))
      setCloseCdfCounts(emptyDenomCounts('CDF'))
      refetch()
      // Rapport Z PDF automatique à la clôture
      try {
        const blob = await exportReport.mutateAsync(closedId)
        downloadBlob(blob, `rapport-caisse-${closedId}.pdf`)
      } catch {
        /* PDF optionnel — l’utilisateur peut le retélécharger */
      }
    } catch (err) {
      setCloseError(getApiErrorMessage(err))
    }
  }

  async function handleExport() {
    if (!currentSession?.id) return
    setExportError(null)
    try {
      const blob = await exportSession.mutateAsync(currentSession.id)
      downloadBlob(
        blob,
        `session-caisse-${currentSession.id}-${new Date().toISOString().slice(0, 10)}.csv`,
      )
    } catch (err) {
      setExportError(getApiErrorMessage(err))
    }
  }

  async function handleReportPdf(sessionId: number) {
    setExportError(null)
    try {
      const blob = await exportReport.mutateAsync(sessionId)
      downloadBlob(blob, `rapport-caisse-${sessionId}.pdf`)
    } catch (err) {
      setExportError(getApiErrorMessage(err))
    }
  }

  async function handleSubmitToPromoter(sessionId: number) {
    setExportError(null)
    setSubmitOk(null)
    try {
      await submitToPromoter({ id: sessionId })
      setSubmitOk('Rapport soumis au promoteur — en attente de visa.')
      void refetch()
    } catch (err) {
      setExportError(getApiErrorMessage(err))
    }
  }

  async function handleAddMovement(e: React.FormEvent) {
    e.preventDefault()
    if (!currentSession?.id) return
    setMovError(null)
    setMovOk(null)
    const raw = Number(movForm.amount)
    if (!Number.isFinite(raw) || raw <= 0) {
      setMovError('Montant invalide.')
      return
    }
    if (movForm.type === 'VERSEMENT' && !movForm.ref.trim()) {
      setMovError('Référence bordereau / banque obligatoire pour un versement.')
      return
    }
    let amount = raw
    let amountCdf: number | undefined
    if (movForm.currency === 'CDF') {
      amountCdf = Math.round(raw)
      if (!fxRate || fxRate <= 0) {
        setMovError('Taux USD/CDF requis pour enregistrer un mouvement en francs.')
        return
      }
      amount = Number((raw / fxRate).toFixed(2))
    }
    try {
      await addMovement({
        id: currentSession.id,
        payload: {
          type: movForm.type,
          amount,
          amountCdf,
          ref: movForm.ref.trim() || undefined,
          note: movForm.note.trim() || undefined,
        },
      })
      setMovForm((p) => ({ ...p, amount: '', ref: '', note: '' }))
      setMovOk(
        movForm.type === 'VERSEMENT'
          ? 'Versement banque enregistré — fond attendu mis à jour.'
          : movForm.type === 'RENFLOUEMENT'
            ? 'Renflouement enregistré.'
            : 'Retrait trésorerie enregistré.',
      )
      void refetch()
    } catch (err) {
      setMovError(getApiErrorMessage(err))
    }
  }

  const openedAtLabel = currentSession?.openedAt
    ? new Date(currentSession.openedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : null
  const deskLabel =
    currentSession?.cashDesk?.name ?? currentSession?.cashDesk?.code ?? 'Caisse unique'
  const lastClose = openingSuggestion?.lastClose ?? null
  const carriedFloat = openingSuggestion ? carriedFloatOf(openingSuggestion) : null
  const historyRows = history?.data ?? []

  const tabs: { id: CaisseTab; label: string; icon: typeof Wallet; badge?: number }[] = [
    { id: 'session', label: 'Session', icon: Wallet },
    { id: 'mouvements', label: 'Mouvements de fonds', icon: ArrowLeftRight, badge: ledgerMovements.length },
    { id: 'cloture', label: 'Clôture (rapport Z)', icon: Lock },
    { id: 'historique', label: 'Historique', icon: History },
  ]

  const historyCard = (
    <SettingsCard
      icon={History}
      tone="zinc"
      title={
        <span className="inline-flex items-center gap-2">
          Historique des sessions
          {history?.total ? (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-500">
              {history.total}
            </span>
          ) : null}
        </span>
      }
      description="Rapports Z, écarts et visa du promoteur des dernières sessions."
      bodyClassName="p-0"
    >
      {!historyRows.length ? (
        <ListEmpty icon={History} message="Pas encore de sessions" hint="Les sessions clôturées apparaîtront ici." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-zinc-100 bg-zinc-50/60">
              <tr>
                <th className={LIST_TH}>Session</th>
                <th className={LIST_TH}>Caissier</th>
                <th className={LIST_TH}>Ouverture</th>
                <th className={cn(LIST_TH, 'text-right')}>Espèces</th>
                <th className={cn(LIST_TH, 'text-right')}>Écart</th>
                <th className={LIST_TH}>Statut</th>
                <th className={LIST_TH}>Rapport</th>
              </tr>
            </thead>
            <tbody>
              {historyRows.map((row) => {
                const variance = row.variance != null ? Number(row.variance) : null
                return (
                  <tr key={row.id} className={cn(LIST_ROW, 'text-zinc-700')}>
                    <td className="px-4 py-3 font-semibold tabular-nums text-zinc-900">#{row.id}</td>
                    <td className="px-4 py-3">{row.cashierName ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-zinc-600">
                        <Clock size={12} className="text-zinc-300" />
                        {new Date(row.openedAt).toLocaleString('fr-FR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {money(Number(row.cashCollected ?? row.totalCollected ?? 0))}
                    </td>
                    <td
                      className={cn(
                        'px-4 py-3 text-right font-semibold tabular-nums',
                        variance == null
                          ? 'text-zinc-400'
                          : Math.abs(variance) < 0.02
                            ? 'text-emerald-700'
                            : variance > 0
                              ? 'text-sky-700'
                              : 'text-amber-700',
                      )}
                    >
                      {variance == null ? '—' : `${variance >= 0 ? '+' : ''}${money(variance)}`}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        label={row.status === 'OPEN' ? 'Ouverte' : 'Clôturée'}
                        className={row.status === 'OPEN' ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-600'}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleReportPdf(row.id)}
                          disabled={exportReport.isPending}
                          className={cn(CAISSE_BTN_SECONDARY, 'px-2 py-1 text-[11px]')}
                          title="Rapport Z PDF"
                        >
                          <FileText size={12} /> PDF
                        </button>
                        {row.status === 'CLOSED' && !row.submittedToPromoter ? (
                          <button
                            type="button"
                            onClick={() => void handleSubmitToPromoter(row.id)}
                            disabled={submitting}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-40"
                          >
                            <Send size={11} /> Soumettre
                          </button>
                        ) : null}
                        {row.submittedToPromoter ? (
                          <StatusPill
                            label={row.promoterAcknowledged ? 'Visé' : 'Soumis'}
                            className={
                              row.promoterAcknowledged ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                            }
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </SettingsCard>
  )

  return (
    <div className="min-h-full">
      <ListHero
        eyebrow="Finances · Guichet"
        title="Caisse guichet"
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1',
                hasOpenSession ? 'bg-white/20 text-white ring-white/30' : 'bg-black/10 text-emerald-50 ring-white/20',
              )}
            >
              {hasOpenSession ? <Unlock size={12} /> : <Lock size={12} />}
              {isLoading ? 'Vérification…' : hasOpenSession ? 'Ouverte' : 'Fermée'}
            </span>
            {hasOpenSession ? (
              <span>
                {deskLabel}
                {cashierName ? ` · ${cashierName}` : ''}
                {openedAtLabel ? ` · depuis ${openedAtLabel}` : ''}
              </span>
            ) : (
              <span>Ouverture · encaissements · rapport Z · clôture</span>
            )}
          </span>
        }
        actions={
          <>
            <button type="button" onClick={() => refetch()} className={HERO_BTN_GLASS} title="Actualiser">
              <RefreshCw size={15} className={summaryFetching ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
            {hasOpenSession && (
              <>
                <a href="/finances/rapports/situation-mensuelle" className={HERO_BTN_GLASS}>
                  <CalendarRange size={15} /> Situation mensuelle
                </a>
                <a href="/finances/depenses" className={HERO_BTN_GLASS}>
                  <Receipt size={15} /> Dépenses
                </a>
                <button
                  type="button"
                  onClick={() => void handleExport()}
                  disabled={exportSession.isPending}
                  className={cn(HERO_BTN_GLASS, 'disabled:opacity-50')}
                >
                  <Download size={15} /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => void handleReportPdf(currentSession!.id)}
                  disabled={exportReport.isPending}
                  className={cn(HERO_BTN_PRIMARY, 'disabled:opacity-60')}
                >
                  <FileText size={15} />
                  {exportReport.isPending ? 'PDF…' : 'Rapport Z (PDF)'}
                </button>
              </>
            )}
          </>
        }
      >
        {hasOpenSession ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <HeroStat
              icon={Wallet}
              label="Fond d’ouverture"
              value={money(openingFloat)}
              hint={
                openingFloatCdfLive > 0
                  ? `+ ${money(openingFloatCdfLive, 'CDF')}`
                  : fxRate
                    ? `≈ ${money(usdToCdf(openingFloat, fxRate), 'CDF')}`
                    : deskLabel
              }
            />
            <HeroStat
              icon={Banknote}
              label="Espèces encaissées"
              value={money(cashCollected)}
              hint={`${txCount} paiement${txCount > 1 ? 's' : ''} en espèces`}
            />
            <HeroStat
              icon={Calculator}
              label="Attendu en caisse"
              value={money(expectedCashUsd)}
              hint={
                ledgerTotals && ledgerTotals.netUsd !== 0
                  ? `Dont mouvements ${ledgerTotals.netUsd >= 0 ? '+' : ''}${money(ledgerTotals.netUsd)}`
                  : expectedDual.secondary || expectedDual.rateLabel || undefined
              }
            />
            <HeroStat
              icon={Timer}
              label="Durée de session"
              value={formatDurationMinutes(durationMinutes)}
              hint={openedAtLabel ? `Ouverte à ${openedAtLabel}` : undefined}
            />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <HeroStat
              icon={Wallet}
              label="Fond à reprendre"
              value={carriedFloat != null ? money(carriedFloat) : '—'}
              hint={floatLocked ? 'Laissé dans le tiroir à la dernière clôture' : 'Première ouverture : à déclarer'}
            />
            <HeroStat
              icon={History}
              label="Dernière clôture"
              value={lastClose ? money(lastClose.closingCounted) : '—'}
              hint={
                lastClose?.closedAt
                  ? `Comptée le ${new Date(lastClose.closedAt).toLocaleString('fr-FR', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Aucune clôture précédente'
              }
            />
            <HeroStat
              icon={TrendingUp}
              label="Écart dernière clôture"
              value={
                lastClose?.variance != null
                  ? `${lastClose.variance >= 0 ? '+' : ''}${money(lastClose.variance)}`
                  : '—'
              }
              hint={
                lastClose?.variance == null
                  ? undefined
                  : Math.abs(lastClose.variance) < 0.02
                    ? 'Caisse juste'
                    : lastClose.variance > 0
                      ? 'Excédent'
                      : 'Manquant'
              }
            />
          </div>
        )}
      </ListHero>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <CashLiveTape
          items={recentCashActivity}
          live={liveStatus === 'live'}
          emptyHint="Espèces, mobile money, SMS à valider et mouvements de tiroir apparaissent ici en direct."
        />

        {couldNotVerify ? (
          <CaisseNotice tone="warn">
            Impossible de lire l&apos;état de la caisse. Vérifiez la connexion, puis rechargez.
          </CaisseNotice>
        ) : null}
        {promoterNotice ? <CaisseNotice tone="warn">{promoterNotice}</CaisseNotice> : null}
        {exportError ? <CaisseNotice tone="danger">{exportError}</CaisseNotice> : null}
        {submitOk ? <CaisseNotice tone="success">{submitOk}</CaisseNotice> : null}

        {closeResult ? (
          <motion.div variants={fadeUp} initial="hidden" animate="show">
            <CaisseNotice
              tone={closeResult.status === 'BALANCED' ? 'success' : closeResult.status === 'OVER' ? 'info' : 'warn'}
              title={
                <>
                  Session clôturée —{' '}
                  {closeResult.status === 'BALANCED'
                    ? 'caisse juste'
                    : closeResult.status === 'OVER'
                      ? 'excédent'
                      : 'manquant'}{' '}
                  ({closeResult.variance >= 0 ? '+' : ''}
                  {money(closeResult.variance)})
                </>
              }
            >
              <p className="mt-0.5">
                Remettez les recettes du jour. La prochaine ouverture de ce caissier reprend seulement le fond
                laissé dans le tiroir.
              </p>
              {closeResult.promoterMessage ? <p className="mt-0.5">{closeResult.promoterMessage}</p> : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleReportPdf(closeResult.sessionId)}
                  disabled={exportReport.isPending}
                  className={CAISSE_BTN_SECONDARY}
                >
                  <FileText size={13} />
                  {exportReport.isPending ? 'Génération…' : 'Télécharger le rapport Z (PDF)'}
                </button>
                {!closeResult.promoterRequired ? (
                  <button
                    type="button"
                    onClick={() => void handleSubmitToPromoter(closeResult.sessionId)}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Send size={13} />
                    {submitting ? 'Soumission…' : 'Soumettre au promoteur'}
                  </button>
                ) : null}
              </div>
            </CaisseNotice>
          </motion.div>
        ) : null}

        <DeskReminders />

        {!hasOpenSession ? (
          <>
            <motion.div variants={fadeUp} initial="hidden" animate="show">
              <SettingsCard
                icon={Unlock}
                title="Ouvrir la caisse"
                description={
                  multiCounterEnabled
                    ? 'Choisissez votre guichet, comptez le fond du tiroir, puis ouvrez la session.'
                    : 'Caisse unique : l’ouverture est liée à votre compte caissier.'
                }
                bodyClassName="px-5 py-5"
              >
                {openSuccess ? (
                  <CaisseNotice tone="success" className="mb-4">
                    Session ouverte
                  </CaisseNotice>
                ) : null}
                <form onSubmit={handleOpen} className="space-y-5">
                  {multiCounterEnabled ? (
                    <div>
                      <p className={SETTINGS_LABEL}>Guichet</p>
                      {desksLoading ? (
                        <p className="text-xs text-zinc-400">Chargement des guichets…</p>
                      ) : cashDesks.length === 0 ? (
                        <CaisseNotice tone="warn">
                          Aucun guichet actif. L’administration doit créer et nommer les guichets de l’école.
                        </CaisseNotice>
                      ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                          {cashDesks.map((desk) => {
                            const selected = cashDeskId === desk.id
                            const blocked = desk.canOpen === false
                            const channelKeys = desk.resolvedChannels ?? desk.allowedChannels ?? []
                            const channelLabels = (cashOps?.catalog ?? [])
                              .filter((c) => channelKeys.includes(c.key) && c.enabled)
                              .map((c) => c.label)
                            return (
                              <button
                                key={desk.id}
                                type="button"
                                disabled={blocked}
                                aria-pressed={selected}
                                onClick={() => setCashDeskId(desk.id)}
                                className={cn(
                                  'relative rounded-2xl border px-3.5 py-3 text-left transition-all',
                                  selected
                                    ? 'border-emerald-400 bg-emerald-50 shadow-sm ring-2 ring-emerald-200'
                                    : blocked
                                      ? 'cursor-not-allowed border-zinc-100 bg-zinc-50 opacity-60'
                                      : 'border-zinc-200 bg-white hover:-translate-y-px hover:border-emerald-200 hover:bg-emerald-50/40 hover:shadow-sm',
                                )}
                              >
                                {selected ? (
                                  <CheckCircle size={16} className="absolute right-3 top-3 text-emerald-600" />
                                ) : null}
                                <p className="pr-6 text-sm font-semibold text-zinc-900">{desk.name}</p>
                                <p className="mt-0.5 text-xs leading-snug text-zinc-500">
                                  {desk.locationHint || desk.code}
                                </p>
                                <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                                  {DESK_SPECIALTY_LABEL[desk.specialty] ?? desk.specialty}
                                </p>
                                {channelLabels.length > 0 ? (
                                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-zinc-500">
                                    {channelLabels.join(' · ')}
                                  </p>
                                ) : null}
                                {desk.occupiedBy ? (
                                  <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                                    Occupé · {desk.occupiedBy.cashierName}
                                  </p>
                                ) : null}
                                {blocked && !desk.occupiedBy ? (
                                  <p className="mt-1.5 text-[11px] text-zinc-500">Non habilité</p>
                                ) : null}
                              </button>
                            )
                          })}
                        </div>
                      )}
                      {cashDesks.length > 0 && cashDesks.every((d) => d.canOpen === false) ? (
                        <CaisseNotice tone="warn" className="mt-2">
                          Aucun guichet n’est disponible pour vous : bureau occupé ou affectation restreinte.
                          Contactez l’administration.
                        </CaisseNotice>
                      ) : null}
                    </div>
                  ) : null}

                  {openingSuggestion ? (
                    <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-teal-50/60 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 ring-1 ring-emerald-100">
                            {floatLocked ? <Lock size={18} /> : <Wallet size={18} />}
                          </span>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800/80">
                              Fond d’ouverture
                            </p>
                            <p className="text-2xl font-bold tabular-nums text-emerald-900">
                              {money(openingSuggestion.suggested, openingSuggestion.currency as 'USD' | 'CDF')}
                            </p>
                            <p className="mt-0.5 text-xs text-emerald-800/80">
                              {floatLocked
                                ? 'Fond laissé dans le tiroir à votre dernière clôture (recettes remises). Non modifiable.'
                                : 'Première ouverture : comptez l’argent déjà dans le tiroir et déclarez-le.'}
                            </p>
                          </div>
                        </div>
                        {!floatLocked ? (
                          <button
                            type="button"
                            onClick={() => applySuggestedAmount(openingSuggestion.suggested)}
                            className="shrink-0 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                          >
                            Appliquer
                          </button>
                        ) : null}
                      </div>
                      {!floatLocked && openingSuggestion.alternatives.length > 1 ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {openingSuggestion.alternatives.map((alt) => (
                            <button
                              key={`${alt.source}-${alt.amount}`}
                              type="button"
                              onClick={() => applySuggestedAmount(alt.amount)}
                              className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-medium text-emerald-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50"
                              title={alt.label}
                            >
                              {alt.source === 'LAST_CLOSE'
                                ? 'Dernière clôture'
                                : alt.source === 'BALANCED_AVERAGE'
                                  ? 'Moyenne école'
                                  : 'Défaut école'}{' '}
                              · {money(alt.amount)}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {dualEnabled && openingSuggestion.suggestedCdf != null ? (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100 pt-3">
                          <p className="text-xs text-emerald-900">
                            Fond en francs ·{' '}
                            <span className="font-semibold tabular-nums">
                              {money(openingSuggestion.suggestedCdf, 'CDF')}
                            </span>
                          </p>
                          {!floatLocked ? (
                            <button
                              type="button"
                              onClick={() => applySuggestedCdf(openingSuggestion.suggestedCdf!)}
                              className="rounded-xl border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
                            >
                              Appliquer FC
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                        <span className="rounded-full bg-white/80 px-2 py-0.5 text-emerald-800 ring-1 ring-emerald-100">
                          Min {money(floatPolicy?.minOpeningFloat ?? 0)} · max {money(floatPolicy?.maxOpeningFloat ?? 0)}
                        </span>
                        {floatPolicy?.requireDenominationOnOpen ? (
                          <span className="rounded-full bg-white/80 px-2 py-0.5 text-emerald-800 ring-1 ring-emerald-100">
                            Billetage obligatoire
                          </span>
                        ) : null}
                        {dualEnabled ? (
                          <span className="rounded-full bg-white/80 px-2 py-0.5 text-emerald-800 ring-1 ring-emerald-100">
                            Fond USD + FC
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  <div className="rounded-2xl border border-zinc-100 px-4 py-3">
                    <SettingsToggleRow
                      icon={Coins}
                      label="Compter le fond par coupures"
                      description={
                        floatPolicy?.requireDenominationOnOpen
                          ? 'Obligatoire pour cet établissement.'
                          : 'Recommandé : le total se calcule tout seul.'
                      }
                      checked={mustBilletage}
                      disabled={Boolean(floatPolicy?.requireDenominationOnOpen)}
                      onChange={setUseBilletage}
                    />
                  </div>

                  {mustBilletage ? (
                    <div className="space-y-3">
                      <DenomPad
                        currency="USD"
                        counts={openUsdCounts}
                        onChange={setOpenUsdCounts}
                        fxHint={
                          fxRate && openSheet.total > 0
                            ? `≈ ${money(usdToCdf(openSheet.total, fxRate), 'CDF')}`
                            : undefined
                        }
                      />
                      {dualEnabled ? (
                        <DenomPad
                          currency="CDF"
                          counts={openCdfCounts}
                          onChange={setOpenCdfCounts}
                          fxHint="Tiroir francs congolais (monnaie / rendu)"
                        />
                      ) : null}
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <SettingsField
                        label={
                          floatLocked
                            ? 'Fond d’ouverture USD ($) — repris de la clôture'
                            : 'Fond d’ouverture USD ($) — à déclarer'
                        }
                      >
                        <input
                          type="number"
                          required
                          readOnly={floatLocked}
                          min={floatPolicy?.minOpeningFloat ?? 0}
                          max={floatPolicy?.maxOpeningFloat}
                          step="0.01"
                          value={openForm.openingFloat}
                          onChange={(e) => setOpenForm((p) => ({ ...p, openingFloat: e.target.value }))}
                          placeholder={String(openingSuggestion?.suggested ?? '')}
                          className={cn(SETTINGS_INPUT, 'tabular-nums read-only:bg-zinc-50')}
                        />
                      </SettingsField>
                      {dualEnabled ? (
                        <SettingsField label="Fond FC (CDF)">
                          <input
                            type="number"
                            readOnly={floatLocked && openingSuggestion?.suggestedCdf != null}
                            min={floatPolicy?.minOpeningFloatCdf ?? 0}
                            max={floatPolicy?.maxOpeningFloatCdf}
                            step="1"
                            value={openForm.openingFloatCdf}
                            onChange={(e) => setOpenForm((p) => ({ ...p, openingFloatCdf: e.target.value }))}
                            placeholder={String(openingSuggestion?.suggestedCdf ?? 0)}
                            className={cn(SETTINGS_INPUT, 'tabular-nums read-only:bg-zinc-50')}
                          />
                        </SettingsField>
                      ) : null}
                    </div>
                  )}

                  <SettingsField label="Notes">
                    <input
                      value={openForm.openNotes}
                      onChange={(e) => setOpenForm((p) => ({ ...p, openNotes: e.target.value }))}
                      placeholder="Optionnel"
                      className={SETTINGS_INPUT}
                    />
                  </SettingsField>

                  {openError ? <CaisseNotice tone="danger">{openError}</CaisseNotice> : null}

                  <button
                    type="submit"
                    disabled={opening || (multiCounterEnabled && (!cashDeskId || selectedDeskBlocked))}
                    className={cn(CAISSE_BTN_PRIMARY, 'w-full py-3 text-base')}
                  >
                    <Unlock size={17} />
                    {opening
                      ? 'Ouverture…'
                      : multiCounterEnabled && cashDeskId
                        ? `Ouvrir ${cashDesks.find((d) => d.id === cashDeskId)?.name ?? 'la session'}`
                        : multiCounterEnabled
                          ? 'Choisir un guichet'
                          : 'Ouvrir la caisse'}
                  </button>
                </form>
              </SettingsCard>
            </motion.div>

            {historyCard}

            <CashJournalReport />

            <ClassCollectionRank rows={guichet?.classRanking} />
          </>
        ) : (
          <>
            <ListTabs tabs={tabs} value={tab} onChange={setTab} />

            {tab === 'session' ? (
              <motion.div key="session" variants={fadeUp} initial="hidden" animate="show" className="space-y-5">
                <SettingsCard
                  icon={TrendingUp}
                  title="Encaissements par mode de paiement"
                  description={`Session #${currentSession!.id}${cashierName ? ` · ${cashierName}` : ''} · ${currentSession!.currency || 'USD'}`}
                >
                  {byMethod.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      {byMethod.map((m) => (
                        <div
                          key={m.method}
                          className="rounded-2xl border border-zinc-100 bg-zinc-50/60 p-3.5 transition-colors hover:border-emerald-100 hover:bg-emerald-50/40"
                        >
                          <p className="text-xs font-medium text-zinc-500">{METHOD_LABELS[m.method] ?? m.method}</p>
                          <p className="mt-1 text-lg font-bold tabular-nums text-zinc-900">{money(Number(m.amount))}</p>
                          <p className="text-[11px] text-zinc-400">
                            {m.count} paiement{Number(m.count) > 1 ? 's' : ''}
                          </p>
                        </div>
                      ))}
                      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-3.5">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <TrendingUp size={12} /> Total session
                        </p>
                        <p className="mt-1 text-lg font-bold tabular-nums text-emerald-800">
                          {money(byMethod.reduce((a, m) => a + Number(m.amount || 0), 0))}
                        </p>
                        <p className="text-[11px] text-emerald-700/80">
                          {byMethod.reduce((a, m) => a + Number(m.count || 0), 0)} transactions
                        </p>
                      </div>
                    </div>
                  ) : (
                    <ListEmpty
                      icon={Banknote}
                      message="Aucun encaissement pour l’instant"
                      hint="Les paiements de la session apparaissent ici par mode."
                    />
                  )}
                </SettingsCard>

                <div className="grid gap-5 lg:grid-cols-2">
                  <SettingsCard
                    icon={Banknote}
                    tone="teal"
                    title="Paiements de la session"
                    description="Derniers paiements liés à cette caisse."
                    bodyClassName="p-0"
                  >
                    {recentPayments.length === 0 ? (
                      <ListEmpty icon={Banknote} message="Aucun paiement lié pour l’instant" />
                    ) : (
                      <div className="max-h-96 overflow-y-auto">
                        {recentPayments.map((p) => (
                          <div key={p.id} className={cn(LIST_ROW, 'flex items-center justify-between gap-3 px-5 py-3')}>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-zinc-800">{p.studentName}</p>
                              <p className="text-[11px] text-zinc-400">
                                #{p.id} · {METHOD_LABELS[p.method] ?? p.method} ·{' '}
                                {new Date(p.createdAt).toLocaleTimeString('fr-FR', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            </div>
                            <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-700">
                              {money(Number(p.amount), (p.currency || 'USD') as 'USD' | 'CDF')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </SettingsCard>

                  <ClassCollectionRank rows={guichet?.classRanking} />
                </div>

                <CashJournalReport />
              </motion.div>
            ) : null}

            {tab === 'mouvements' ? (
              <motion.div key="mouvements" variants={fadeUp} initial="hidden" animate="show">
                <SettingsCard
                  icon={ArrowLeftRight}
                  tone="sky"
                  title="Mouvements de fonds"
                  description="Versement banque (bordereau), renflouement, retrait trésorerie — traçabilité admin."
                >
                  <form onSubmit={handleAddMovement} className="space-y-4">
                    <div>
                      <p className={SETTINGS_LABEL}>Type de mouvement</p>
                      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Type de mouvement">
                        {(
                          [
                            { type: 'VERSEMENT', icon: Landmark, hint: 'Dépôt à la banque, bordereau requis' },
                            { type: 'RENFLOUEMENT', icon: ArrowDownToLine, hint: 'Ajout de monnaie au tiroir' },
                            { type: 'RETRAIT_TRESORERIE', icon: ArrowUpFromLine, hint: 'Sortie vers la trésorerie' },
                          ] as const
                        ).map(({ type, icon: Icon, hint }) => {
                          const active = movForm.type === type
                          return (
                            <button
                              key={type}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setMovForm((p) => ({ ...p, type: type as CashLedgerMovementType }))}
                              className={cn(
                                'flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition-all',
                                active
                                  ? 'border-sky-300 bg-sky-50 ring-2 ring-sky-100'
                                  : 'border-zinc-200 bg-white hover:border-sky-200 hover:bg-sky-50/40',
                              )}
                            >
                              <Icon size={17} className={active ? 'mt-0.5 text-sky-600' : 'mt-0.5 text-zinc-400'} />
                              <span>
                                <span className="block text-sm font-semibold text-zinc-900">{movementTypeLabel(type)}</span>
                                <span className="block text-[11px] text-zinc-500">{hint}</span>
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <SettingsField label="Montant">
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={movForm.amount}
                            onChange={(e) => setMovForm((p) => ({ ...p, amount: e.target.value }))}
                            className={cn(SETTINGS_INPUT, 'tabular-nums')}
                          />
                          <div className="inline-flex shrink-0 rounded-xl border border-zinc-200 bg-zinc-50 p-0.5" role="radiogroup" aria-label="Devise">
                            {(['USD', 'CDF'] as const).map((cur) => (
                              <button
                                key={cur}
                                type="button"
                                role="radio"
                                aria-checked={movForm.currency === cur}
                                onClick={() => setMovForm((p) => ({ ...p, currency: cur }))}
                                className={cn(
                                  'rounded-lg px-2.5 text-xs font-semibold transition-colors',
                                  movForm.currency === cur
                                    ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-zinc-200'
                                    : 'text-zinc-500 hover:text-zinc-800',
                                )}
                              >
                                {cur === 'USD' ? '$' : 'FC'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </SettingsField>
                      <SettingsField label={`Réf. bordereau${movForm.type === 'VERSEMENT' ? ' *' : ''}`}>
                        <input
                          value={movForm.ref}
                          onChange={(e) => setMovForm((p) => ({ ...p, ref: e.target.value }))}
                          placeholder="ex. BOR-2026-0412"
                          className={SETTINGS_INPUT}
                        />
                      </SettingsField>
                      <SettingsField label="Note">
                        <input
                          value={movForm.note}
                          onChange={(e) => setMovForm((p) => ({ ...p, note: e.target.value }))}
                          placeholder="Banque, motif, responsable…"
                          className={SETTINGS_INPUT}
                        />
                      </SettingsField>
                    </div>
                    {movError ? <CaisseNotice tone="danger">{movError}</CaisseNotice> : null}
                    {movOk ? <CaisseNotice tone="success">{movOk}</CaisseNotice> : null}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={moving}
                        className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ArrowLeftRight size={15} />
                        {moving ? 'Enregistrement…' : 'Enregistrer le mouvement'}
                      </button>
                    </div>
                  </form>

                  <div className="mt-5 overflow-hidden rounded-2xl border border-zinc-100">
                    {ledgerMovements.length === 0 ? (
                      <ListEmpty icon={ArrowLeftRight} message="Aucun mouvement de fonds sur cette session" />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[520px] text-left text-sm">
                          <thead className="border-b border-zinc-100 bg-zinc-50/60">
                            <tr>
                              <th className={LIST_TH}>Type</th>
                              <th className={cn(LIST_TH, 'text-right')}>Montant</th>
                              <th className={LIST_TH}>Réf.</th>
                              <th className={LIST_TH}>Quand</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ledgerMovements.map((m) => (
                              <tr key={m.id} className={cn(LIST_ROW, 'text-zinc-700')}>
                                <td className="px-4 py-2.5 font-medium">{movementTypeLabel(m.type)}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {money(m.amount)}
                                  {m.amountCdf ? (
                                    <span className="ml-1 text-[11px] text-zinc-400">({money(m.amountCdf, 'CDF')})</span>
                                  ) : null}
                                </td>
                                <td className="px-4 py-2.5 text-zinc-500">{m.ref ?? '—'}</td>
                                <td className="px-4 py-2.5 text-zinc-400">
                                  {new Date(m.at).toLocaleString('fr-FR', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </SettingsCard>
              </motion.div>
            ) : null}

            {tab === 'cloture' ? (
              <motion.div key="cloture" variants={fadeUp} initial="hidden" animate="show">
                <SettingsCard
                  icon={Lock}
                  tone="rose"
                  title="Clôturer la session (rapport Z)"
                  description="Le rapport Z PDF se télécharge automatiquement après la clôture."
                >
                  <form onSubmit={handleClose} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl border border-zinc-100 bg-zinc-50/60 p-3.5">
                        <p className="text-xs font-medium text-zinc-500">Fond d’ouverture</p>
                        <p className="mt-1 text-lg font-bold tabular-nums text-zinc-900">{money(openingFloat)}</p>
                        <p className="text-[11px] text-zinc-400">Reste dans le tiroir</p>
                      </div>
                      <div className="rounded-2xl border border-sky-100 bg-sky-50/70 p-3.5">
                        <p className="text-xs font-medium text-sky-800">Montant calculé par le système</p>
                        <p className="mt-1 text-lg font-bold tabular-nums text-sky-950">{expectedDual.primary}</p>
                        {expectedDual.secondary ? (
                          <p className="text-[11px] text-sky-800/80">{expectedDual.secondary}</p>
                        ) : null}
                      </div>
                      <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5">
                        <p className="text-xs font-medium text-emerald-800">À remettre (recettes)</p>
                        <p className="mt-1 text-lg font-bold tabular-nums text-emerald-900">
                          {money(Math.max(0, (recountDiffers ? countedUsd : expectedCashUsd) - openingFloat))}
                        </p>
                        <p className="text-[11px] text-emerald-800/80">Compté − fond d’ouverture</p>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-500">
                      La clôture reprend le montant calculé, sauf si le comptage du tiroir diffère. La prochaine
                      ouverture reprend seulement le fond laissé dans le tiroir.
                    </p>

                    <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-100 px-4 py-3">
                      <SettingsToggleRow
                        icon={Calculator}
                        label="Le comptage du tiroir est différent"
                        description="Saisissez le montant réellement compté ; l’écart sera signalé au promoteur."
                        checked={recountDiffers}
                        onChange={setRecountDiffers}
                      />
                      {recountDiffers ? (
                        <SettingsToggleRow
                          icon={Coins}
                          label="Billetage détaillé à la clôture"
                          checked={useBilletage}
                          onChange={setUseBilletage}
                        />
                      ) : null}
                    </div>

                    {recountDiffers ? (
                      <>
                        {useBilletage ? (
                          <div className="space-y-3">
                            <DenomPad currency="USD" counts={closeUsdCounts} onChange={setCloseUsdCounts} />
                            {fxRate ? (
                              <DenomPad
                                currency="CDF"
                                counts={closeCdfCounts}
                                onChange={setCloseCdfCounts}
                                fxHint="Feuille FC (audit) — le solde Z reste en USD"
                              />
                            ) : null}
                          </div>
                        ) : (
                          <SettingsField label="Caisse comptée ($)" className="max-w-xs">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={closeForm.closingCounted}
                              onChange={(e) => setCloseForm((p) => ({ ...p, closingCounted: e.target.value }))}
                              placeholder="0"
                              className={cn(SETTINGS_INPUT, 'tabular-nums')}
                            />
                          </SettingsField>
                        )}

                        {(closeForm.closingCounted || closeUsdSheet.total > 0) && (
                          <CaisseNotice
                            tone={varianceTone === 'success' ? 'success' : varianceTone === 'warn' ? 'warn' : 'danger'}
                            icon={varianceUsd >= 0 ? TrendingUp : TrendingDown}
                          >
                            <span className="font-semibold">
                              Écart prévisionnel : {varianceUsd >= 0 ? '+' : ''}
                              {money(varianceUsd)}
                            </span>
                            {fxRate ? (
                              <span className="ml-1 opacity-80">
                                ({varianceUsd >= 0 ? '+' : ''}
                                {money(usdToCdf(varianceUsd, fxRate), 'CDF')})
                              </span>
                            ) : null}
                          </CaisseNotice>
                        )}
                      </>
                    ) : null}

                    <SettingsField label="Notes de clôture">
                      <textarea
                        value={closeForm.closeNotes}
                        onChange={(e) => setCloseForm((p) => ({ ...p, closeNotes: e.target.value }))}
                        rows={2}
                        placeholder={
                          recountDiffers ? 'Obligatoire si le comptage diffère (8 caractères minimum)' : 'Optionnel'
                        }
                        className={cn(SETTINGS_INPUT, 'resize-none')}
                      />
                    </SettingsField>
                    {closeError ? <CaisseNotice tone="danger">{closeError}</CaisseNotice> : null}
                    <button type="submit" disabled={closing} className={cn(CAISSE_BTN_DANGER, 'w-full py-3 text-base')}>
                      <Lock size={17} />
                      {closing ? 'Clôture…' : 'Clôturer la session'}
                    </button>
                  </form>
                </SettingsCard>
              </motion.div>
            ) : null}

            {tab === 'historique' ? (
              <motion.div key="historique" variants={fadeUp} initial="hidden" animate="show">
                {historyCard}
              </motion.div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
