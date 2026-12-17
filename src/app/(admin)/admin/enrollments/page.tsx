'use client'

import { Suspense, useState, useEffect, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  UserPlus, Plus, Lock, CheckCircle, Flag,
  Loader2, XCircle, X,
  PauseCircle, RefreshCw, Users, Wallet, ArrowUpCircle, Pencil, Building2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatRdcFullName, formatStudentFullName } from '@/lib/utils/student-name.util'
import {
  useEnrollments, useEnrollmentDetail, useClasses,
  useApproveEnrollment, useRejectEnrollment, useFinalizeEnrollment, useToggleLock, useSyncBalance,
  usePromoteStudent, useUpdateEnrollment, useTransferEnrollment, useSetReminderPause, usePurgeEnrollment,
} from '@/lib/hooks/use-admin'
import { AdminMultiCriteriaSearch } from '@/components/admin/shared/admin-multi-criteria-search'
import { useMultiCriteriaSearch } from '@/lib/hooks/use-multi-criteria-search'
import { getApiErrorMessage } from '@/lib/api/client'
import { SessionEnrollmentsTable } from '@/components/admin/enrollments/session-enrollments-table'
import { StudentFinanceBadges } from '@/components/admin/students/student-finance-badges'
import { RowActionsMenu } from '@/components/admin/shared/row-actions-menu'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/providers/toast-provider'
import type { EnrollmentListItem } from '@/types/admin'
import { useSchoolMoney } from '@/lib/finance/use-school-money'
import { ProfileModal } from '@/components/admin/students/profile-ui'
import {
  Avatar, ClassPill, FitText, HERO_BTN_PRIMARY, HeroStat, LIST_CARD, LIST_ROW, LIST_TH,
  ListEmpty, ListHero, ListPagination, ListSkeleton, StatusPill, fitTextClass, initialsOf,
} from '@/components/admin/shared/list-ui'

// Fenêtres ouvertes au clic (~2 000 lignes + champ téléphone) : hors du JS initial de la page
const EnrollmentCreateModal = dynamic(
  () => import('@/components/admin/enrollments/enrollment-create-modal').then((m) => m.EnrollmentCreateModal),
  { ssr: false },
)
const EnrollSessionDrawer = dynamic(
  () => import('@/components/admin/enrollments/enrollment-business-drawers').then((m) => m.EnrollSessionDrawer),
  { ssr: false },
)
const RentreePackDrawer = dynamic(
  () => import('@/components/admin/enrollments/enrollment-business-drawers').then((m) => m.RentreePackDrawer),
  { ssr: false },
)
const MoratoriumDrawer = dynamic(
  () => import('@/components/admin/enrollments/enrollment-business-drawers').then((m) => m.MoratoriumDrawer),
  { ssr: false },
)

function Sk({ className }: { className?: string }) {
  return <div className={cn('rounded-xl bg-zinc-100 animate-pulse', className)} />
}

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  ACTIVE:       { label: 'Actif',        cls: 'bg-emerald-50 text-emerald-700' },
  INACTIVE:     { label: 'Inactif',      cls: 'bg-zinc-100 text-zinc-500' },
  PENDING_ENROLLMENT: { label: 'Pré-inscription parent', cls: 'bg-amber-50 text-amber-800' },
  DROPPED:      { label: 'Refusé',       cls: 'bg-red-50 text-red-700' },
  APPROVED:     { label: 'Approuvé',     cls: 'bg-teal-50 text-teal-700' },
  FINALIZED:    { label: 'Finalisé',     cls: 'bg-emerald-50 text-emerald-700' },
  SUSPENDED:    { label: 'Suspendu',     cls: 'bg-red-50 text-red-700' },
}

const ENROLLMENT_FILTER_DEFAULTS = { search: '', status: '', balance: '' }

const MODAL_LABEL = 'mb-1.5 block text-xs font-medium text-zinc-600'
const MODAL_INPUT =
  'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-400/40'
const MODAL_BTN_SECONDARY =
  'inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50'
const MODAL_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50'

/** Montant aligné à droite ; un montant long passe en plus petit au lieu d'élargir la colonne. */
function Money({ value, className }: { value: string; className?: string }) {
  return (
    <span
      className={cn('block truncate tabular-nums', value.length > 13 ? 'text-xs' : 'text-[13px]', className)}
      title={value}
    >
      {value}
    </span>
  )
}

function PromoteModal({ enrollment, onClose }: { enrollment: EnrollmentListItem; onClose: () => void }) {
  const toast = useToast()
  const { data: classes = [] } = useClasses()
  const { mutate, isPending } = usePromoteStudent()
  const [classId, setClassId] = useState<number | ''>('')
  const [error, setError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!classId) { setError('Sélectionnez une classe cible'); return }
    mutate({ studentId: enrollment.id, newClassId: Number(classId) }, {
      onSuccess: () => { toast.success('Élève promu'); onClose() },
      onError: (err) => setError(getApiErrorMessage(err)),
    })
  }

  return (
    <ProfileModal
      icon={ArrowUpCircle}
      title="Promouvoir l’élève"
      subtitle={formatStudentFullName(enrollment)}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={MODAL_BTN_SECONDARY}>Annuler</button>
          <button type="submit" form="promote-form" disabled={isPending} className={MODAL_BTN_PRIMARY}>
            {isPending ? 'En cours…' : 'Promouvoir'}
          </button>
        </>
      }
    >
        <form id="promote-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={MODAL_LABEL}>Classe cible</label>
            <select
              required
              value={classId}
              onChange={(e) => setClassId(Number(e.target.value))}
              className={MODAL_INPUT}
            >
              <option value="">Sélectionner...</option>
              {classes.filter((c) => c.id !== enrollment.classId && c.isActive).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 ring-1 ring-red-100">{error}</p>}
        </form>
    </ProfileModal>
  )
}

function UpdateEnrollmentModal({ enrollment, onClose }: { enrollment: EnrollmentListItem; onClose: () => void }) {
  const toast = useToast()
  const { data: classes = [] } = useClasses()
  const { mutate, isPending } = useUpdateEnrollment()
  const [classId, setClassId] = useState<number | ''>(enrollment.classId ?? '')
  const [scholarshipPercent, setScholarshipPercent] = useState<number | ''>(enrollment.scholarshipPercent ?? '')
  const [error, setError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    mutate({
      studentId: enrollment.id,
      payload: {
        classId: classId === '' ? undefined : Number(classId),
        scholarshipPercent: scholarshipPercent === '' ? undefined : Number(scholarshipPercent),
      },
    }, {
      onSuccess: () => { toast.success('Inscription modifiée'); onClose() },
      onError: (err) => setError(getApiErrorMessage(err)),
    })
  }

  return (
    <ProfileModal
      icon={Pencil}
      title="Modifier l’inscription"
      subtitle={formatStudentFullName(enrollment)}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={MODAL_BTN_SECONDARY}>Annuler</button>
          <button type="submit" form="update-enrollment-form" disabled={isPending} className={MODAL_BTN_PRIMARY}>
            {isPending ? 'En cours…' : 'Enregistrer'}
          </button>
        </>
      }
    >
        <form id="update-enrollment-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={MODAL_LABEL}>Classe</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value === '' ? '' : Number(e.target.value))}
              className={MODAL_INPUT}
            >
              <option value="">Sélectionner...</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={MODAL_LABEL}>Bourse (%)</label>
            <input
              type="number" min={0} max={100}
              value={scholarshipPercent}
              onChange={(e) => setScholarshipPercent(e.target.value === '' ? '' : Number(e.target.value))}
              className={MODAL_INPUT}
            />
          </div>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 ring-1 ring-red-100">{error}</p>}
        </form>
    </ProfileModal>
  )
}

function TransferEnrollmentModal({ enrollment, onClose }: { enrollment: EnrollmentListItem; onClose: () => void }) {
  const toast = useToast()
  const { mutate, isPending } = useTransferEnrollment()
  const [targetSchoolId, setTargetSchoolId] = useState('')
  const [newClassId, setNewClassId] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!targetSchoolId) { setError('Indiquez l\'identifiant de l\'école cible'); return }
    mutate({
      studentId: enrollment.id,
      targetSchoolId: Number(targetSchoolId),
      newClassId: newClassId ? Number(newClassId) : undefined,
    }, {
      onSuccess: () => { toast.success('Transfert effectué'); onClose() },
      onError: (err) => setError(getApiErrorMessage(err)),
    })
  }

  return (
    <ProfileModal
      icon={Building2}
      tone="sky"
      title="Transférer vers une autre école"
      subtitle={formatStudentFullName(enrollment)}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={MODAL_BTN_SECONDARY}>Annuler</button>
          <button
            type="submit"
            form="transfer-enrollment-form"
            disabled={isPending}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
          >
            {isPending ? 'Transfert…' : 'Transférer'}
          </button>
        </>
      }
    >
        <form id="transfer-enrollment-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={MODAL_LABEL}>Identifiant école cible</label>
              <input
                type="number" min={1} required
                value={targetSchoolId}
                onChange={(e) => setTargetSchoolId(e.target.value)}
                className={MODAL_INPUT}
              />
            </div>
            <div>
              <label className={MODAL_LABEL}>Classe cible (facultatif)</label>
              <input
                type="number" min={1}
                value={newClassId}
                onChange={(e) => setNewClassId(e.target.value)}
                className={MODAL_INPUT}
              />
            </div>
          </div>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 ring-1 ring-red-100">{error}</p>}
        </form>
    </ProfileModal>
  )
}

export default function EnrollmentsPage() {
  return (
    <Suspense fallback={null}>
      <EnrollmentsPageContent />
    </Suspense>
  )
}

function EnrollmentsPageContent() {
  const { format: fmtMoney } = useSchoolMoney()
  const router = useRouter()
  const searchParams = useSearchParams()
  const toast = useToast()
  const {
    draft: filterDraft,
    applied: filters,
    setField: setFilterField,
    apply: applyFilters,
    reset: resetFilters,
    removeFilter,
    applyValues,
  } = useMultiCriteriaSearch(ENROLLMENT_FILTER_DEFAULTS)
  const [page, setPage] = useState(1)
  const [showModal, setShowModal] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [syncingId, setSyncingId] = useState<number | null>(null)
  const [showEnrollSession, setShowEnrollSession] = useState(false)
  const [showRentreePack, setShowRentreePack] = useState(false)
  const [showMoratorium, setShowMoratorium] = useState(false)
  const [lockConfirm, setLockConfirm] = useState<EnrollmentListItem | null>(null)
  const [syncConfirm, setSyncConfirm] = useState<{ studentId: number; name: string } | null>(null)
  const [promoteTarget, setPromoteTarget] = useState<EnrollmentListItem | null>(null)
  const [updateTarget, setUpdateTarget] = useState<EnrollmentListItem | null>(null)
  const [transferTarget, setTransferTarget] = useState<EnrollmentListItem | null>(null)
  const [purgeConfirm, setPurgeConfirm] = useState<EnrollmentListItem | null>(null)
  const [purgeToken, setPurgeToken] = useState('')

  const limit = 20
  const { data: enrollmentsData, isLoading } = useEnrollments({
    search: filters.search ? String(filters.search) : undefined,
    status: filters.status ? String(filters.status) : undefined,
    page,
    limit,
  })
  const { data: detail, isLoading: detailLoading } = useEnrollmentDetail(selectedId ?? 0)
  const { data: syncDetail } = useEnrollmentDetail(syncConfirm?.studentId ?? 0)
  const approveMutation = useApproveEnrollment()
  const rejectMutation = useRejectEnrollment()
  const finalizeMutation = useFinalizeEnrollment()
  const toggleLockMutation = useToggleLock()
  const syncMutation = useSyncBalance()
  const reminderPauseMutation = useSetReminderPause()
  const purgeMutation = usePurgeEnrollment()
  const [rejectTarget, setRejectTarget] = useState<EnrollmentListItem | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const enrollmentsRaw = useMemo(() => enrollmentsData?.data ?? [], [enrollmentsData])
  const enrollments = useMemo(() => {
    const bal = String(filters.balance ?? '')
    if (!bal) return enrollmentsRaw
    return enrollmentsRaw.filter((en) => {
      const balance = en.feesBalance ?? (en.totalFees ?? 0) - (en.feesPaid ?? 0)
      if (bal === 'debt') return balance > 0
      if (bal === 'clear') return balance <= 0
      if (bal === 'locked') return en.isLocked
      return true
    })
  }, [enrollmentsRaw, filters.balance])
  const totalPages = enrollmentsData?.totalPages ?? 1
  const total = enrollmentsData?.total ?? 0

  /** Totaux des lignes affichées (page courante, après filtre de situation). */
  const pageTotals = useMemo(() => {
    return enrollments.reduce(
      (acc, en) => {
        const due = en.totalFees ?? 0
        const paid = en.feesPaid ?? 0
        const balance = en.feesBalance ?? due - paid
        acc.due += due
        acc.paid += paid
        if (balance > 0) {
          acc.balance += balance
          acc.debtors += 1
        }
        return acc
      },
      { due: 0, paid: 0, balance: 0, debtors: 0 },
    )
  }, [enrollments])

  useEffect(() => {
    const q = searchParams.get('search')
    const status = searchParams.get('status')
    const studentId = searchParams.get('studentId')
    const focus = searchParams.get('focus')
    const next = {
      ...ENROLLMENT_FILTER_DEFAULTS,
      ...(q ? { search: q } : {}),
      ...(status ? { status } : {}),
    }
    if (q || status) applyValues(next)
    const selectId = focus ?? studentId
    if (selectId) setSelectedId(Number(selectId))
  }, [searchParams, applyValues])

  function handleApplyFilters() {
    applyFilters()
    setPage(1)
  }

  function handleResetFilters() {
    resetFilters()
    setPage(1)
  }

  const filterChips = useMemo(() => {
    const chips: { id: string; label: string }[] = []
    if (filters.search) chips.push({ id: 'search', label: `Texte : ${filters.search}` })
    if (filters.status) {
      const label = STATUS_CFG[filters.status as string]?.label ?? filters.status
      chips.push({ id: 'status', label: `Statut : ${label}` })
    }
    if (filters.balance === 'debt') chips.push({ id: 'balance', label: 'Avec solde dû' })
    if (filters.balance === 'clear') chips.push({ id: 'balance', label: 'Soldé' })
    if (filters.balance === 'locked') chips.push({ id: 'balance', label: 'Dossier verrouillé' })
    return chips
  }, [filters])

  async function handleSync(enrollmentId: number) {
    setSyncingId(enrollmentId)
    try {
      await syncMutation.mutateAsync(enrollmentId)
      toast.success('Solde recalculé', 'Les montants ont été synchronisés avec les paiements.')
    } catch (err) {
      toast.error('Échec de la synchronisation', getApiErrorMessage(err))
    } finally {
      setSyncingId(null)
    }
  }

  async function confirmToggleLock() {
    if (!lockConfirm) return
    try {
      await toggleLockMutation.mutateAsync({
        studentId: lockConfirm.id,
        isLocked: !lockConfirm.isLocked,
      })
      toast.success(
        lockConfirm.isLocked ? 'Dossier déverrouillé' : 'Dossier verrouillé',
        lockConfirm.isLocked ? 'Les actions sont à nouveau autorisées.' : 'Les modifications sont suspendues.',
      )
    } catch (err) {
      toast.error('Action impossible', getApiErrorMessage(err))
    } finally {
      setLockConfirm(null)
    }
  }

  async function confirmSyncBalance() {
    const enrollmentId = syncDetail?.enrollments?.[0]?.id ?? detail?.enrollments?.[0]?.id
    if (!enrollmentId) {
      toast.error('Synchronisation impossible', 'Aucune session active trouvée pour cet élève.')
      setSyncConfirm(null)
      return
    }
    await handleSync(enrollmentId)
    setSyncConfirm(null)
  }

  async function confirmPurge() {
    if (!purgeConfirm) return
    try {
      await purgeMutation.mutateAsync({ studentId: purgeConfirm.id, confirmationToken: purgeToken })
      toast.success('Dossier purgé', 'Les données ont été supprimées définitivement.')
    } catch (err) {
      toast.error('Purge impossible', getApiErrorMessage(err))
    } finally {
      setPurgeConfirm(null)
      setPurgeToken('')
    }
  }

  const selectedStudent = enrollments.find((e) => e.id === selectedId)
  const drawerStudentName = selectedStudent
    ? formatRdcFullName(selectedStudent)
    : detail
      ? formatRdcFullName(detail)
      : 'Élève'

  function openDetail(en: EnrollmentListItem) {
    setSelectedId(en.id)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/40 via-zinc-50 to-zinc-100/80">
      <ListHero
        eyebrow="Scolarité · Dossiers"
        title="Inscriptions"
        subtitle="Frais, paiements et statut du dossier de chaque élève"
        actions={
          <button type="button" onClick={() => setShowModal(true)} className={HERO_BTN_PRIMARY}>
            <Plus size={15} />
            Nouvelle inscription
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <HeroStat icon={Users} label="Élèves inscrits" value={total || '—'} hint="toutes classes confondues" />
          <HeroStat
            icon={Wallet}
            label="Solde dû (page affichée)"
            value={fmtMoney(pageTotals.balance)}
            hint={`${pageTotals.debtors} élève(s) avec un solde sur ${enrollments.length}`}
          />
          <HeroStat
            icon={CheckCircle}
            label="Encaissé (page affichée)"
            value={fmtMoney(pageTotals.paid)}
            hint={pageTotals.due > 0 ? `${Math.round((pageTotals.paid / pageTotals.due) * 100)} % des frais dus` : undefined}
          />
        </div>
      </ListHero>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <AdminMultiCriteriaSearch
          title="Rechercher une inscription"
          primaryPlaceholder="Nom, prénom, matricule…"
          values={filterDraft}
          onChange={(id, value) => setFilterField(id as keyof typeof ENROLLMENT_FILTER_DEFAULTS, value)}
          onApply={handleApplyFilters}
          onReset={handleResetFilters}
          activeChips={filterChips}
          onRemoveChip={(id) => {
            removeFilter(id as keyof typeof ENROLLMENT_FILTER_DEFAULTS)
            setPage(1)
          }}
          resultCount={enrollments.length}
          loading={isLoading}
          fields={[
            {
              id: 'status',
              type: 'select',
              label: 'Statut dossier',
              options: [
                { value: 'ACTIVE', label: 'Actif' },
                { value: 'PENDING_ENROLLMENT', label: 'Pré-inscription parent' },
                { value: 'DROPPED', label: 'Refusé' },
                { value: 'APPROVED', label: 'Approuvé' },
                { value: 'FINALIZED', label: 'Finalisé' },
                { value: 'SUSPENDED', label: 'Suspendu' },
                { value: 'INACTIVE', label: 'Inactif' },
              ],
            },
            {
              id: 'balance',
              type: 'select',
              label: 'Situation financière',
              options: [
                { value: 'debt', label: 'Solde dû' },
                { value: 'clear', label: 'Soldé' },
                { value: 'locked', label: 'Dossier verrouillé' },
              ],
            },
          ]}
        />

        <div className={LIST_CARD}>
          {isLoading ? (
            <ListSkeleton rows={8} />
          ) : enrollments.length ? (
            <>
              {/* Colonnes de largeur fixe ; montants alignés à droite en chiffres tabulaires */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] table-fixed">
                  <colgroup>
                    <col className="w-[29%]" />
                    <col className="w-[12%]" />
                    <col className="w-[12%]" />
                    <col className="w-[14%]" />
                    <col className="w-[12%]" />
                    <col className="w-[11%]" />
                    <col className="w-[10%]" />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50/70">
                      <th className={cn(LIST_TH, 'pl-5 text-left')}>Élève</th>
                      <th className={cn(LIST_TH, 'text-left')}>Classe</th>
                      <th className={cn(LIST_TH, 'text-right')}>Frais dus</th>
                      <th className={cn(LIST_TH, 'text-right')}>Payé</th>
                      <th className={cn(LIST_TH, 'text-right')}>Solde</th>
                      <th className={cn(LIST_TH, 'text-left')}>Statut</th>
                      <th className={cn(LIST_TH, 'pr-5 text-right')}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrollments.map((en) => {
                      const sc = STATUS_CFG[en.status] ?? { label: en.status, cls: 'bg-zinc-100 text-zinc-500' }
                      const balance = en.feesBalance ?? (en.totalFees ?? 0) - (en.feesPaid ?? 0)
                      const due = en.totalFees ?? 0
                      const paid = en.feesPaid ?? 0
                      const ratio = due > 0 ? Math.min(100, Math.max(0, (paid / due) * 100)) : 0
                      const name = formatStudentFullName(en)
                      return (
                        <tr
                          key={en.id}
                          className={cn(LIST_ROW, 'cursor-pointer', selectedId === en.id && 'bg-emerald-50/50')}
                          onClick={() => openDetail(en)}
                        >
                          <td className="py-3 pl-5 pr-4 align-middle">
                            <div className="flex min-w-0 items-center gap-3">
                              <Avatar name={name} />
                              <div className="min-w-0 flex-1">
                                <FitText text={name} className="font-semibold leading-snug text-zinc-900" />
                                <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
                                  {en.matricule && (
                                    <span className="truncate font-mono text-[11px] text-zinc-400" title={en.matricule}>
                                      {en.matricule}
                                    </span>
                                  )}
                                  <StudentFinanceBadges
                                    debtAmount={balance > 0 ? balance : undefined}
                                    isPaymentLocked={en.isPaymentLocked}
                                    activeMoratoriumId={en.activeMoratoriumId}
                                    biometricStatus={en.biometricStatus}
                                    scholarshipPercent={en.scholarshipPercent}
                                  />
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <ClassPill name={en.className} />
                          </td>
                          <td className="px-4 py-3 text-right align-middle">
                            <Money value={fmtMoney(due)} className="text-zinc-700" />
                          </td>
                          <td className="px-4 py-3 text-right align-middle">
                            <Money value={fmtMoney(paid)} className="text-emerald-700" />
                            <span className="ml-auto mt-1 block h-1 w-full max-w-[96px] overflow-hidden rounded-full bg-zinc-100" title={`${Math.round(ratio)} % payé`}>
                              <span
                                className={cn('block h-full rounded-full', ratio >= 100 ? 'bg-emerald-500' : ratio > 0 ? 'bg-emerald-400' : 'bg-zinc-200')}
                                style={{ width: `${ratio}%` }}
                              />
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right align-middle">
                            <Money value={fmtMoney(balance)} className={cn('font-bold', balance > 0 ? 'text-red-600' : 'text-emerald-700')} />
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <StatusPill label={sc.label} className={sc.cls} />
                              {en.isLocked && (
                                <span title="Dossier verrouillé" className="shrink-0">
                                  <Lock size={12} className="text-amber-500" />
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 pl-2 pr-5 align-middle" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              {en.status === 'PENDING_ENROLLMENT' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => approveMutation.mutate(en.id, {
                                      onSuccess: (res) => {
                                        const pack = res.data?.explicitFeePack
                                        if (pack?.assigned?.length) {
                                          toast.success(
                                            'Inscription approuvée',
                                            `${pack.assigned.length} barème(s) optionnel(s) appliqués.`,
                                          )
                                        } else {
                                          toast.success('Inscription approuvée')
                                        }
                                        if (pack?.skipped?.length) {
                                          toast.error(
                                            'Frais partiels',
                                            `${pack.skipped.length} barème(s) non attribués.`,
                                          )
                                        }
                                      },
                                    })}
                                    disabled={approveMutation.isPending || rejectMutation.isPending}
                                    title="Approuver"
                                    aria-label={`Approuver ${name}`}
                                    className="rounded-lg border border-teal-200 bg-teal-50 p-1.5 text-teal-700 transition-colors hover:bg-teal-100 disabled:opacity-50"
                                  >
                                    <CheckCircle size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectTarget(en)
                                      setRejectReason('')
                                    }}
                                    disabled={approveMutation.isPending || rejectMutation.isPending}
                                    title="Refuser"
                                    aria-label={`Refuser ${name}`}
                                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50"
                                  >
                                    <XCircle size={14} />
                                  </button>
                                </>
                              )}
                              {en.status === 'APPROVED' && (
                                <button
                                  type="button"
                                  onClick={() => finalizeMutation.mutate(en.id, {
                                    onSuccess: () => toast.success('Inscription finalisée'),
                                  })}
                                  disabled={finalizeMutation.isPending}
                                  title="Finaliser"
                                  aria-label={`Finaliser ${name}`}
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-50"
                                >
                                  <Flag size={14} />
                                </button>
                              )}
                              <RowActionsMenu
                                actions={[
                                  {
                                    id: 'view',
                                    label: 'Voir fiche',
                                    onClick: () => router.push(`/admin/students/${en.id}`),
                                  },
                                  {
                                    id: 'session',
                                    label: 'Inscrire à une session',
                                    onClick: () => { setSelectedId(en.id); setShowEnrollSession(true) },
                                  },
                                  {
                                    id: 'rentree',
                                    label: 'Pack rentrée',
                                    onClick: () => { setSelectedId(en.id); setShowRentreePack(true) },
                                  },
                                  {
                                    id: 'moratorium',
                                    label: 'Gérer le moratoire',
                                    onClick: () => { setSelectedId(en.id); setShowMoratorium(true) },
                                  },
                                  {
                                    id: 'sync',
                                    label: 'Modifier solde',
                                    onClick: () => {
                                      setSelectedId(en.id)
                                      setSyncConfirm({ studentId: en.id, name: formatStudentFullName(en) })
                                    },
                                  },
                                  {
                                    id: 'lock',
                                    label: en.isLocked ? 'Déverrouiller dossier' : 'Verrouiller dossier',
                                    onClick: () => setLockConfirm(en),
                                  },
                                  {
                                    id: 'promote',
                                    label: 'Promouvoir',
                                    onClick: () => setPromoteTarget(en),
                                  },
                                  {
                                    id: 'update',
                                    label: 'Modifier inscription',
                                    onClick: () => setUpdateTarget(en),
                                  },
                                  {
                                    id: 'transfer',
                                    label: 'Transférer (autre école)',
                                    onClick: () => setTransferTarget(en),
                                  },
                                  {
                                    id: 'reminder-pause',
                                    label: en.reminderPaused ? 'Reprendre rappels' : 'Suspendre rappels',
                                    onClick: () => reminderPauseMutation.mutate(
                                      { studentId: en.id, paused: !en.reminderPaused },
                                      {
                                        onSuccess: () => toast.success(en.reminderPaused ? 'Rappels repris' : 'Rappels suspendus'),
                                        onError: (err) => toast.error('Action impossible', getApiErrorMessage(err)),
                                      },
                                    ),
                                  },
                                  {
                                    id: 'purge',
                                    label: 'Purger dossier',
                                    danger: true,
                                    onClick: () => setPurgeConfirm(en),
                                  },
                                ]}
                              />
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <ListPagination page={page} totalPages={totalPages} total={total} onChange={setPage} unit="inscription(s)" />
            </>
          ) : (
            <ListEmpty
              icon={UserPlus}
              message="Aucune inscription trouvée"
              hint="Modifiez la recherche ou créez une nouvelle inscription."
            />
          )}
        </div>
      </div>

      <AnimatePresence>
        {selectedId != null && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-sm"
              onClick={() => setSelectedId(null)}
            />
            <motion.aside
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="fixed right-0 top-0 z-50 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            >
              <div className="relative overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-500 px-5 py-5 text-white">
                <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-bold ring-1 ring-white/30">
                      {initialsOf(detail ? formatRdcFullName(detail) : drawerStudentName)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-100">Détail de l’inscription</p>
                      <h2 className={cn('truncate font-semibold', fitTextClass(drawerStudentName, [22, 32]).replace('text-sm', 'text-base'))} title={drawerStudentName}>
                        {drawerStudentName}
                      </h2>
                      {detail?.matricule && <p className="font-mono text-xs text-emerald-50/90">{detail.matricule}</p>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Fermer"
                    className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {detailLoading ? (
                  <div className="space-y-3">{[...Array(4)].map((_, i) => <Sk key={i} className="h-12" />)}</div>
                ) : detail ? (
                  <>
                    <StudentFinanceBadges
                      debtAmount={(detail.feesBalance ?? 0) > 0 ? detail.feesBalance : undefined}
                      isPaymentLocked={detail.isPaymentLocked}
                      activeMoratoriumId={detail.activeMoratoriumId}
                      biometricStatus={detail.biometricStatus}
                      scholarshipPercent={detail.scholarshipPercent}
                    />
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Total frais', value: detail.totalFees ?? 0, cls: 'bg-zinc-50 ring-zinc-200/70 text-zinc-900' },
                        { label: 'Payé', value: detail.feesPaid ?? 0, cls: 'bg-emerald-50 ring-emerald-100 text-emerald-700' },
                        {
                          label: 'Solde',
                          value: detail.feesBalance ?? 0,
                          cls: (detail.feesBalance ?? 0) > 0 ? 'bg-red-50 ring-red-100 text-red-700' : 'bg-emerald-50 ring-emerald-100 text-emerald-700',
                        },
                      ].map(({ label, value, cls }) => (
                        <div key={label} className={cn('min-w-0 rounded-xl px-3 py-2.5 ring-1', cls)}>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p>
                          <Money value={fmtMoney(value)} className="font-bold" />
                        </div>
                      ))}
                    </div>
                    <div>
                      <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Sessions académiques</h3>
                      <SessionEnrollmentsTable
                        enrollments={detail.enrollments ?? []}
                        onSync={handleSync}
                        syncingId={syncingId}
                        compact
                      />
                    </div>
                  </>
                ) : (
                  <ListEmpty icon={UserPlus} message="Impossible de charger le détail." />
                )}
              </div>
              {detail && (
                <div className="flex flex-wrap gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => setShowEnrollSession(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                  >
                    <UserPlus size={13} /> Inscrire à une session
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMoratorium(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                  >
                    <PauseCircle size={13} /> Gérer le moratoire
                  </button>
                  {detail.enrollments?.[0]?.id && (
                    <button
                      type="button"
                      onClick={() => handleSync(detail.enrollments![0].id)}
                      disabled={syncingId != null}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                    >
                      {syncingId != null ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                      Recalculer solde
                    </button>
                  )}
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <EnrollmentCreateModal
        open={showModal}
        onClose={() => setShowModal(false)}
      />

      {selectedId != null && (
        <>
          <EnrollSessionDrawer
            open={showEnrollSession}
            studentId={selectedId}
            studentName={drawerStudentName}
            defaultClassId={detail?.classId ?? syncDetail?.classId}
            onClose={() => setShowEnrollSession(false)}
          />
          <RentreePackDrawer
            open={showRentreePack}
            studentId={selectedId}
            studentName={drawerStudentName}
            defaultClassId={detail?.classId ?? syncDetail?.classId}
            onClose={() => setShowRentreePack(false)}
          />
          <MoratoriumDrawer
            open={showMoratorium}
            studentId={selectedId}
            studentName={drawerStudentName}
            enrollmentId={detail?.enrollments?.[0]?.id ?? syncDetail?.enrollments?.[0]?.id}
            onClose={() => setShowMoratorium(false)}
          />
        </>
      )}

      {rejectTarget && (
        <ProfileModal
          icon={XCircle}
          tone="red"
          title="Refuser la pré-inscription"
          subtitle={formatStudentFullName(rejectTarget)}
          onClose={() => {
            setRejectTarget(null)
            setRejectReason('')
          }}
          footer={
            <>
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null)
                  setRejectReason('')
                }}
                className={MODAL_BTN_SECONDARY}
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={rejectMutation.isPending}
                onClick={() => {
                  const reason = rejectReason.trim()
                  if (reason.length < 3) {
                    toast.error('Motif requis', 'Indiquez au moins 3 caractères.')
                    return
                  }
                  rejectMutation.mutate(
                    { studentId: rejectTarget.id, reason },
                    {
                      onSuccess: () => {
                        toast.success('Pré-inscription refusée')
                        setRejectTarget(null)
                        setRejectReason('')
                      },
                      onError: (err) => toast.error('Refus impossible', getApiErrorMessage(err)),
                    },
                  )
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
              >
                {rejectMutation.isPending ? 'Envoi…' : 'Confirmer le refus'}
              </button>
            </>
          }
        >
          <label className="block">
            <span className={MODAL_LABEL}>Motif du refus *</span>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              placeholder="Au moins 3 caractères"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm focus:border-red-300 focus:outline-none focus:ring-2 focus:ring-red-200"
            />
          </label>
        </ProfileModal>
      )}

      <ConfirmDialog
        open={lockConfirm != null}
        title={lockConfirm?.isLocked ? 'Déverrouiller le dossier ?' : 'Verrouiller le dossier ?'}
        description={lockConfirm?.isLocked
          ? 'L\'élève pourra à nouveau être modifié et pointer sa présence.'
          : 'Les modifications du dossier seront bloquées jusqu\'au déverrouillage.'}
        impact={lockConfirm ? [`Élève : ${formatRdcFullName(lockConfirm)}`] : []}
        confirmLabel={lockConfirm?.isLocked ? 'Déverrouiller' : 'Verrouiller'}
        variant={lockConfirm?.isLocked ? 'default' : 'danger'}
        loading={toggleLockMutation.isPending}
        onConfirm={confirmToggleLock}
        onCancel={() => setLockConfirm(null)}
      />

      <ConfirmDialog
        open={syncConfirm != null}
        title="Recalculer le solde ?"
        description="Cette action recalcule les frais dus, payés et le solde à partir des paiements enregistrés."
        impact={syncConfirm ? [`Élève : ${syncConfirm.name}`] : []}
        confirmLabel="Recalculer"
        loading={syncMutation.isPending}
        onConfirm={confirmSyncBalance}
        onCancel={() => setSyncConfirm(null)}
      />

      <ConfirmDialog
        open={purgeConfirm != null}
        title="Purger le dossier ?"
        description="Cette action supprime définitivement toutes les données de l'élève (RGPD). Elle est irréversible."
        impact={purgeConfirm ? [`Élève : ${formatRdcFullName(purgeConfirm)}`] : []}
        confirmLabel="Purger définitivement"
        variant="danger"
        loading={purgeMutation.isPending}
        reasonLabel="Jeton de confirmation"
        reasonPlaceholder="Coller le jeton de confirmation fourni"
        reason={purgeToken}
        onReasonChange={setPurgeToken}
        confirmDisabled={!purgeToken.trim()}
        onConfirm={confirmPurge}
        onCancel={() => { setPurgeConfirm(null); setPurgeToken('') }}
      />

      {promoteTarget && <PromoteModal enrollment={promoteTarget} onClose={() => setPromoteTarget(null)} />}
      {updateTarget && <UpdateEnrollmentModal enrollment={updateTarget} onClose={() => setUpdateTarget(null)} />}
      {transferTarget && <TransferEnrollmentModal enrollment={transferTarget} onClose={() => setTransferTarget(null)} />}
    </div>
  )
}
