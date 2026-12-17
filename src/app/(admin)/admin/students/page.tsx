'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  GraduationCap, CheckCircle, XCircle, Clock,
  AlertTriangle, Wallet, ImagePlus, Users, ClipboardCheck,
} from 'lucide-react'
import { NumeroCourtBadge } from '@/components/students/NumeroCourtBadge'
import { NumeroCourtBackfillBanner } from '@/components/admin/students/numero-court-backfill-banner'
import { cn } from '@/lib/utils'
import { formatStudentFullName } from '@/lib/utils/student-name.util'
import {
  useStudents, useStudentDashboard, useClasses,
  useStudentApplications, useApproveApplication, useRejectApplication, useDebtors, useArchiveStudent,
} from '@/lib/hooks/use-admin'
import { useSchoolMoney } from '@/lib/finance/use-school-money'
import { AdminMultiCriteriaSearch } from '@/components/admin/shared/admin-multi-criteria-search'
import { useMultiCriteriaSearch } from '@/lib/hooks/use-multi-criteria-search'
import { StudentFinanceBadges } from '@/components/admin/students/student-finance-badges'
import { ParentActivationButton } from '@/components/admin/students/ParentActivationButton'
import { RowActionsMenu } from '@/components/admin/shared/row-actions-menu'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/providers/toast-provider'
import { useAuth } from '@/providers/auth-provider'
import { isItDesk, canItManageStudentOps } from '@/types/auth'
import { enrollmentsApi } from '@/lib/admin/api/enrollments.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { triggerBlobDownload } from '@/lib/download-blob'
import { printPdfBlob } from '@/lib/finance/download-blob'
import type { StudentListItem } from '@/types/admin'
import { ProfileModal } from '@/components/admin/students/profile-ui'
import { StudentCategoryBadge, useStudentCategoryDisplay } from '@/components/admin/students/student-category-badge'
import { CategoryReviewBanner } from '@/components/admin/student-categories/category-review-banner'
import { NeedsReviewBadge, UnpricedBadge } from '@/components/admin/student-categories/category-alerts'
import { useUnpricedStudents } from '@/lib/admin/student-categories/hooks'
import {
  Avatar, ClassPill, FitText, HERO_BTN_GLASS, HeroStat, LIST_CARD, LIST_ROW, LIST_TH,
  ListEmpty, ListHero, ListPagination, ListSkeleton, ListTabs, StatusPill,
} from '@/components/admin/shared/list-ui'

const STUDENT_FILTER_DEFAULTS = { search: '', status: '', classId: '' }

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  ACTIVE:     { label: 'Actif',        cls: 'bg-emerald-50 text-emerald-700' },
  INACTIVE:   { label: 'Inactif',      cls: 'bg-zinc-100 text-zinc-500' },
  SUSPENDED:  { label: 'Suspendu',     cls: 'bg-red-50 text-red-700' },
  PRE_ENROLL: { label: 'Pré-inscrit',  cls: 'bg-indigo-50 text-indigo-700' },
}

const APP_STATUS_CFG: Record<string, { label: string; cls: string }> = {
  PENDING:  { label: 'En attente', cls: 'bg-amber-50 text-amber-700' },
  APPROVED: { label: 'Approuvé',   cls: 'bg-emerald-50 text-emerald-700' },
  REJECTED: { label: 'Refusé',     cls: 'bg-red-50 text-red-700' },
}

type Tab = 'list' | 'applications' | 'debtors'

function StudentsPageInner() {
  const { format: formatMoney } = useSchoolMoney()
  const router = useRouter()
  const searchParams = useSearchParams()
  const toast = useToast()
  const { user } = useAuth()
  const deskOnly = isItDesk(user?.role)
  const canMediaOps = canItManageStudentOps(user?.role)
  const [tab, setTab] = useState<Tab>('list')
  const {
    draft: filterDraft,
    applied: filters,
    setField: setFilterField,
    apply: applyFilters,
    applyValues,
    reset: resetFilters,
    removeFilter,
  } = useMultiCriteriaSearch(STUDENT_FILTER_DEFAULTS)
  const [page, setPage] = useState(1)

  // Click-to-search depuis badge N° Court : `/admin/students?q=104` (soft nav)
  const urlQ = (searchParams.get('q') ?? searchParams.get('search') ?? '').trim()
  useEffect(() => {
    if (!urlQ) return
    if (String(filters.search ?? '') === urlQ) return
    applyValues({ ...STUDENT_FILTER_DEFAULTS, search: urlQ })
    setPage(1)
    setTab('list')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync URL → filters only when q changes
  }, [urlQ])
  const [appFilter, setAppFilter] = useState<string>('PENDING')
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [archiveTarget, setArchiveTarget] = useState<StudentListItem | null>(null)
  const archiveMutation = useArchiveStudent()
  // Catégorie d'élève (Ancien, Nouveau…) : affichée seulement si l'école en utilise.
  const categoryDisplay = useStudentCategoryDisplay()
  // Élèves dont la catégorie n'a pas de tarif dans leur classe (silencieux si non disponible).
  const { index: unpricedIndex } = useUnpricedStudents(categoryDisplay.show)

  const limit = 20
  const { data: dashboard } = useStudentDashboard()
  const { data: classes = [] } = useClasses()
  const { data: studentsData, isLoading: loadingStudents } = useStudents({
    search: filters.search ? String(filters.search) : undefined,
    status: filters.status ? String(filters.status) : undefined,
    classId: filters.classId ? Number(filters.classId) : undefined,
    page,
    limit,
  })
  const { data: applications, isLoading: loadingApps } = useStudentApplications({ status: appFilter })
  const applicationItems = applications?.data ?? []
  const approveMutation = useApproveApplication()
  const rejectMutation = useRejectApplication()
  const { data: debtors = [], isLoading: loadingDebtors } = useDebtors()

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
    if (filters.classId) {
      const name = classes.find((c) => c.id === Number(filters.classId))?.name ?? filters.classId
      chips.push({ id: 'classId', label: `Classe : ${name}` })
    }
    return chips
  }, [filters, classes])

  const stats = dashboard?.stats
  const students: StudentListItem[] = studentsData?.data ?? []
  const totalPages = studentsData?.totalPages ?? 1
  const total = studentsData?.total ?? 0

  async function handleApprove(id: number) {
    await approveMutation.mutateAsync(id)
  }

  async function handleArchive() {
    if (!archiveTarget) return
    try {
      await archiveMutation.mutateAsync(archiveTarget.id)
      toast.success('Élève archivé', 'Restaurable depuis « Doublons & corbeille ».')
      setArchiveTarget(null)
    } catch (error) {
      toast.error('Archivage impossible', getApiErrorMessage(error))
    }
  }

  async function handleReject() {
    if (rejectId === null) return
    await rejectMutation.mutateAsync({ id: rejectId, reason: rejectReason || undefined })
    setRejectId(null)
    setRejectReason('')
  }

  const pendingApplications = appFilter === 'PENDING' ? applicationItems.length : undefined

  function studentActions(s: StudentListItem) {
    return [
      {
        id: 'view',
        label: 'Voir fiche',
        onClick: () => router.push(`/admin/students/${s.id}`),
      },
      ...(!deskOnly
        ? [
            {
              id: 'balance',
              label: 'Modifier solde',
              onClick: () => router.push(`/admin/enrollments?studentId=${s.id}`),
            },
          ]
        : []),
      {
        id: 'card',
        label: 'Imprimer carte',
        onClick: () => {
          void (async () => {
            try {
              const { blob, filename } = await enrollmentsApi.downloadStudentCardPdf(s.id)
              try {
                await printPdfBlob(blob)
                toast.success('Badge scolaire', filename)
              } catch {
                triggerBlobDownload(blob, filename)
                toast.info('Badge scolaire', 'PDF téléchargé — ouvrez-le pour imprimer.')
              }
            } catch (error) {
              toast.error('Badge scolaire', getApiErrorMessage(error))
            }
          })()
        },
      },
      {
        id: 'certificate',
        label: 'Attestation de scolarité',
        onClick: () => {
          void (async () => {
            try {
              const { blob, filename } = await enrollmentsApi.downloadEnrollmentCertificatePdf(s.id)
              triggerBlobDownload(blob, filename)
              toast.success('Attestation', filename)
            } catch (error) {
              toast.error('Attestation', getApiErrorMessage(error))
            }
          })()
        },
      },
      {
        id: 'fiche',
        label: 'Fiche d’inscription',
        onClick: () => {
          void (async () => {
            try {
              const { blob, filename } = await enrollmentsApi.downloadStudentFichePdf(s.id)
              triggerBlobDownload(blob, filename)
              toast.success('Fiche d’inscription', filename)
            } catch (error) {
              toast.error('Fiche d’inscription', getApiErrorMessage(error))
            }
          })()
        },
      },
      {
        id: 'exit',
        label: 'Certificat de radiation',
        onClick: () => router.push(`/admin/students/${s.id}?doc=exit`),
      },
      {
        id: 'summons',
        label: 'Convocation parent',
        onClick: () => router.push(`/admin/students/${s.id}?doc=summons`),
      },
      {
        id: 'pickup',
        label: 'Cartes parent',
        onClick: () => router.push(`/admin/students/${s.id}?doc=pickup`),
      },
      {
        id: 'pass',
        label: 'Autorisation de sortie',
        onClick: () => router.push(`/admin/students/${s.id}?doc=pass`),
      },
      ...(!deskOnly
        ? [
            {
              id: 'archive',
              label: 'Archiver (doublon / erreur)',
              danger: true,
              onClick: () => setArchiveTarget(s),
            },
          ]
        : []),
    ]
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/40 via-zinc-50 to-zinc-100/80">
      <ListHero
        eyebrow="Scolarité"
        title="Élèves"
        subtitle="Recherche, fiches, candidatures et débiteurs de l’école"
        actions={
          canMediaOps ? (
            <Link href="/admin/students/batch-photos" className={HERO_BTN_GLASS}>
              <ImagePlus size={15} />
              Import groupé de photos
            </Link>
          ) : undefined
        }
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <HeroStat icon={GraduationCap} label="Total" value={stats ? stats.total : '—'} hint="élèves enregistrés" />
          <HeroStat
            icon={CheckCircle}
            label="Actifs"
            value={stats ? stats.active : '—'}
            hint={stats && stats.total ? `${Math.round((stats.active / stats.total) * 100)} % de l’effectif` : undefined}
          />
          <HeroStat icon={XCircle} label="Inactifs" value={stats ? stats.inactive : '—'} />
          <HeroStat icon={AlertTriangle} label="Suspendus" value={stats ? stats.suspended : '—'} />
        </div>
      </ListHero>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <NumeroCourtBackfillBanner />
        <CategoryReviewBanner />

        <ListTabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'list', label: 'Liste', icon: Users },
            { id: 'applications', label: 'Candidatures', icon: ClipboardCheck, badge: pendingApplications },
            ...(!deskOnly ? [{ id: 'debtors' as Tab, label: 'Débiteurs', icon: Wallet, badge: debtors.length }] : []),
          ]}
        />

        {tab === 'list' && (
          <div className="space-y-4">
            <AdminMultiCriteriaSearch
              title="Rechercher un élève"
              primaryPlaceholder="Nom, N° Court, matricule, téléphone…"
              values={filterDraft}
              onChange={(id, value) => setFilterField(id as keyof typeof STUDENT_FILTER_DEFAULTS, value)}
              onApply={handleApplyFilters}
              onReset={handleResetFilters}
              activeChips={filterChips}
              onRemoveChip={(id) => {
                removeFilter(id as keyof typeof STUDENT_FILTER_DEFAULTS)
                setPage(1)
              }}
              resultCount={total}
              loading={loadingStudents}
              fields={[
                {
                  id: 'status',
                  type: 'select',
                  label: 'Statut',
                  options: Object.entries(STATUS_CFG).map(([value, { label }]) => ({ value, label })),
                },
                {
                  id: 'classId',
                  type: 'select',
                  label: 'Classe',
                  options: classes.map((c) => ({ value: String(c.id), label: c.name })),
                },
              ]}
            />

            <div className={LIST_CARD}>
              {loadingStudents ? (
                <ListSkeleton rows={8} />
              ) : students.length > 0 ? (
                <>
                  {/* Colonnes de largeur fixe : un nom long rétrécit au lieu de décaler les autres colonnes */}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[860px] table-fixed">
                      <colgroup>
                        <col className="w-[38%]" />
                        <col className="w-[16%]" />
                        <col className="w-[12%]" />
                        <col className="w-[14%]" />
                        <col className="w-[20%]" />
                      </colgroup>
                      <thead>
                        <tr className="border-b border-zinc-100 bg-zinc-50/70">
                          <th className={cn(LIST_TH, 'pl-5 text-left')}>Élève</th>
                          <th className={cn(LIST_TH, 'text-left')}>Classe</th>
                          <th className={cn(LIST_TH, 'text-left')}>Statut</th>
                          <th className={cn(LIST_TH, 'text-left')}>Matricule</th>
                          <th className={cn(LIST_TH, 'pr-5 text-right')}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((s) => {
                          const sc = STATUS_CFG[s.status] ?? { label: s.status, cls: 'bg-zinc-100 text-zinc-500' }
                          const name = formatStudentFullName(s) || `Élève #${s.id}`
                          return (
                            <tr key={s.id} className={LIST_ROW}>
                              <td className="py-3 pl-5 pr-4 align-middle">
                                <div className="flex min-w-0 items-center gap-3">
                                  <Link href={`/admin/students/${s.id}`} tabIndex={-1} aria-hidden>
                                    <Avatar name={name} />
                                  </Link>
                                  <div className="min-w-0 flex-1">
                                    <Link href={`/admin/students/${s.id}`} className="block min-w-0 hover:text-emerald-700">
                                      <FitText text={name} className="font-semibold leading-snug text-zinc-900 hover:text-emerald-700" />
                                    </Link>
                                    <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
                                      <NumeroCourtBadge numeroCourt={s.numeroCourt} size="sm" navigateOnClick={false} />
                                      {categoryDisplay.show && (
                                        <StudentCategoryBadge
                                          code={s.studentCategory}
                                          label={categoryDisplay.labelFor(s.studentCategory, s.studentCategoryName)}
                                        />
                                      )}
                                      {categoryDisplay.show && s.studentCategoryNeedsReview && <NeedsReviewBadge />}
                                      {unpricedIndex.get(s.id) && <UnpricedBadge entry={unpricedIndex.get(s.id)!} />}
                                      <StudentFinanceBadges
                                        debtAmount={s.debtAmount}
                                        isPaymentLocked={s.isPaymentLocked}
                                        activeMoratoriumId={s.activeMoratoriumId}
                                        biometricStatus={s.biometricStatus}
                                        scholarshipPercent={s.scholarshipPercent}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 align-middle">
                                <ClassPill name={s.className} />
                              </td>
                              <td className="px-4 py-3 align-middle">
                                <StatusPill label={sc.label} className={sc.cls} />
                              </td>
                              <td className="px-4 py-3 align-middle">
                                <FitText text={s.matricule} steps={[12, 16]} className="font-mono text-zinc-500" />
                              </td>
                              <td className="py-3 pl-4 pr-5 align-middle">
                                <div className="flex items-center justify-end gap-2">
                                  <ParentActivationButton studentId={s.id} studentName={name} />
                                  <RowActionsMenu actions={studentActions(s)} />
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  <ListPagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
                </>
              ) : (
                <ListEmpty
                  icon={GraduationCap}
                  message="Aucun élève trouvé"
                  hint="Modifiez la recherche ou les filtres (statut, classe)."
                />
              )}
            </div>
          </div>
        )}

        {tab === 'applications' && (
          <div className="space-y-4">
            <div className="inline-flex gap-1 rounded-xl border border-zinc-200/70 bg-white p-1 shadow-sm">
              {(['PENDING', 'APPROVED', 'REJECTED'] as const).map((s) => {
                const cfg = APP_STATUS_CFG[s]
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setAppFilter(s)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                      appFilter === s ? 'bg-zinc-900 text-white shadow-sm' : 'text-zinc-600 hover:bg-zinc-50',
                    )}
                  >
                    {cfg.label}
                  </button>
                )
              })}
            </div>

            <div className={LIST_CARD}>
              {loadingApps ? (
                <ListSkeleton rows={4} />
              ) : applicationItems.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] table-fixed">
                    <colgroup>
                      <col className="w-[34%]" />
                      <col className="w-[26%]" />
                      <col className="w-[14%]" />
                      <col className="w-[12%]" />
                      {appFilter === 'PENDING' && <col className="w-[14%]" />}
                    </colgroup>
                    <thead>
                      <tr className="border-b border-zinc-100 bg-zinc-50/70">
                        <th className={cn(LIST_TH, 'pl-5 text-left')}>Candidat</th>
                        <th className={cn(LIST_TH, 'text-left')}>Contact</th>
                        <th className={cn(LIST_TH, 'text-left')}>Soumis le</th>
                        <th className={cn(LIST_TH, 'text-left')}>Statut</th>
                        {appFilter === 'PENDING' && <th className={cn(LIST_TH, 'pr-5 text-right')}>Décision</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {applicationItems.map((app) => {
                        const cfg = APP_STATUS_CFG[app.status] ?? { label: app.status, cls: 'bg-zinc-100 text-zinc-500' }
                        const name = formatStudentFullName(app)
                        return (
                          <tr key={app.id} className={LIST_ROW}>
                            <td className="py-3 pl-5 pr-4 align-middle">
                              <div className="flex min-w-0 items-center gap-3">
                                <Avatar name={name} />
                                <FitText text={name} className="min-w-0 flex-1 font-semibold text-zinc-900" />
                              </div>
                            </td>
                            <td className="px-4 py-3 align-middle">
                              <FitText text={app.email ?? app.phone} steps={[22, 30]} className="text-zinc-600" />
                            </td>
                            <td className="px-4 py-3 align-middle text-xs tabular-nums text-zinc-500">
                              {new Date(app.submittedAt).toLocaleDateString('fr-FR')}
                            </td>
                            <td className="px-4 py-3 align-middle">
                              <StatusPill label={cfg.label} className={cfg.cls} />
                            </td>
                            {appFilter === 'PENDING' && (
                              <td className="py-3 pl-4 pr-5 align-middle">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleApprove(app.id)}
                                    disabled={approveMutation.isPending}
                                    title="Approuver"
                                    aria-label={`Approuver ${name}`}
                                    className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-50"
                                  >
                                    <CheckCircle size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRejectId(app.id)}
                                    title="Refuser"
                                    aria-label={`Refuser ${name}`}
                                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 transition-colors hover:bg-red-100"
                                  >
                                    <XCircle size={15} />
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
                <ListEmpty
                  icon={Clock}
                  message={`Aucune pré-inscription ${appFilter === 'PENDING' ? 'en attente' : appFilter === 'APPROVED' ? 'approuvée' : 'refusée'}`}
                  hint="Les candidatures envoyées par les parents apparaissent ici."
                />
              )}
            </div>
          </div>
        )}

        {tab === 'debtors' && !deskOnly && (
          <div className={LIST_CARD}>
            {loadingDebtors ? (
              <ListSkeleton rows={6} />
            ) : debtors.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] table-fixed">
                  <colgroup>
                    <col className="w-[34%]" />
                    <col className="w-[16%]" />
                    <col className="w-[16%]" />
                    <col className="w-[18%]" />
                    <col className="w-[16%]" />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50/70">
                      <th className={cn(LIST_TH, 'pl-5 text-left')}>Élève</th>
                      <th className={cn(LIST_TH, 'text-left')}>Classe</th>
                      <th className={cn(LIST_TH, 'text-right')}>Dû</th>
                      <th className={cn(LIST_TH, 'text-right')}>Payé</th>
                      <th className={cn(LIST_TH, 'pr-5 text-right')}>Solde</th>
                    </tr>
                  </thead>
                  <tbody>
                    {debtors.map((d) => {
                      const name = formatStudentFullName(d)
                      const ratio = d.totalDue > 0 ? Math.min(100, Math.max(0, (d.totalPaid / d.totalDue) * 100)) : 0
                      return (
                        <tr
                          key={d.studentId}
                          className={cn(LIST_ROW, 'cursor-pointer')}
                          onClick={() => router.push(`/admin/students/${d.studentId}`)}
                        >
                          <td className="py-3 pl-5 pr-4 align-middle">
                            <div className="flex min-w-0 items-center gap-3">
                              <Avatar name={name} tone="red" />
                              <FitText text={name} className="min-w-0 flex-1 font-semibold text-zinc-900" />
                            </div>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <ClassPill name={d.className} />
                          </td>
                          <td className="px-4 py-3 text-right align-middle text-[13px] tabular-nums text-zinc-700">
                            {formatMoney(d.totalDue)}
                          </td>
                          <td className="px-4 py-3 text-right align-middle">
                            <span className="block text-[13px] tabular-nums text-emerald-700">{formatMoney(d.totalPaid)}</span>
                            <span className="ml-auto mt-1 block h-1 w-20 overflow-hidden rounded-full bg-zinc-100">
                              <span className="block h-full rounded-full bg-emerald-400" style={{ width: `${ratio}%` }} />
                            </span>
                          </td>
                          <td className="py-3 pl-4 pr-5 text-right align-middle text-[13px] font-bold tabular-nums text-red-600">
                            {formatMoney(d.balance)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <ListEmpty icon={Wallet} message="Aucun débiteur" hint="Tous les élèves sont à jour de leurs paiements." />
            )}
          </div>
        )}
      </div>

      {rejectId !== null && (
        <ProfileModal
          icon={XCircle}
          tone="red"
          title="Refuser la candidature"
          subtitle="Le motif est facultatif"
          onClose={() => { setRejectId(null); setRejectReason('') }}
          footer={
            <>
              <button
                type="button"
                onClick={() => { setRejectId(null); setRejectReason('') }}
                className="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleReject}
                disabled={rejectMutation.isPending}
                className="inline-flex items-center justify-center rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
              >
                Confirmer le refus
              </button>
            </>
          }
        >
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-zinc-600">Motif</span>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              rows={3}
              placeholder="Ex. dossier incomplet"
              className="w-full resize-none rounded-xl border border-zinc-200 px-3 py-2 text-sm focus:border-red-300 focus:outline-none focus:ring-2 focus:ring-red-200"
            />
          </label>
        </ProfileModal>
      )}
      <ConfirmDialog
        open={archiveTarget != null}
        title="Archiver cet élève ?"
        description="La fiche disparaît des listes mais reste conservée (paiements, présences). Pour regrouper deux fiches d’un même élève, utilisez plutôt la fusion."
        impact={archiveTarget ? [`Élève : ${formatStudentFullName(archiveTarget)}`] : []}
        confirmLabel="Archiver"
        variant="danger"
        loading={archiveMutation.isPending}
        onConfirm={handleArchive}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  )
}

export default function StudentsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50 animate-pulse" />}>
      <StudentsPageInner />
    </Suspense>
  )
}
