'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Ban,
  BookOpen,
  CheckSquare,
  CreditCard,
  Download,
  GraduationCap,
  Loader2,
  Printer,
  RefreshCw,
  Square,
  UserCheck,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatStudentFullName } from '@/lib/utils/student-name.util'
import { getApiErrorMessage } from '@/lib/api/client'
import { triggerBlobDownload } from '@/lib/download-blob'
import { printPdfBlob } from '@/lib/finance/download-blob'
import { enrollmentsApi } from '@/lib/admin/api/enrollments.api'
import { schoolsApi } from '@/lib/admin/api/schools.api'
import { AdminModuleHero } from '@/components/admin/shared/admin-module-hero'
import { useClasses, useEnrollmentsByClass, useSecurityAction } from '@/lib/hooks/use-admin'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useQuery } from '@tanstack/react-query'
import { useToast } from '@/providers/toast-provider'
import { AlertTriangle } from 'lucide-react'
import { QrBackfillBanner } from '@/components/admin/students/qr-backfill-banner'
import {
  cardIneligibleHint,
  cardPrintLock,
  isCardEligible,
  summarizeCardIneligibility,
} from '@/lib/admin/card-eligibility'

type BusyAction = 'class-print' | 'class-dl' | 'sel-print' | 'sel-dl' | 'one' | null

export default function StudentCardsPage() {
  return (
    <Suspense fallback={null}>
      <StudentCardsPageContent />
    </Suspense>
  )
}

function StudentCardsPageContent() {
  const toast = useToast()
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialClassId = Number(searchParams.get('classId') ?? '') || 0

  const [classId, setClassId] = useState(initialClassId)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState<BusyAction>(null)
  /** Élève dont la carte est en cours d'impression : seule sa ligne affiche la roue. */
  const [busyStudentId, setBusyStudentId] = useState<number | null>(null)

  /** Élève à bloquer ou à réactiver (boîte de confirmation ouverte). */
  const [statusTarget, setStatusTarget] = useState<{ id: number; name: string; action: 'BLOCK' | 'UNBLOCK' } | null>(null)
  const [blockReason, setBlockReason] = useState('')
  const securityMutation = useSecurityAction()

  const { data: classes = [], isLoading: classesLoading } = useClasses({ isActive: true })
  const { data: students = [], isLoading: studentsLoading, refetch, isFetching } = useEnrollmentsByClass(classId)
  const { data: entitlements } = useQuery({
    queryKey: ['admin', 'school-entitlements'],
    queryFn: () => schoolsApi.getEntitlements(),
    staleTime: 60_000,
  })
  const printLock = cardPrintLock(entitlements)
  const printLocked = printLock != null

  useEffect(() => {
    const fromUrl = Number(searchParams.get('classId') ?? '') || 0
    if (fromUrl && fromUrl !== classId) setClassId(fromUrl)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  useEffect(() => {
    setSelected(new Set())
  }, [classId])

  const eligible = useMemo(() => students.filter(isCardEligible), [students])
  const skipped = students.length - eligible.length
  const skippedSummary = useMemo(() => summarizeCardIneligibility(students), [students])
  const selectedIds = useMemo(() => Array.from(selected), [selected])
  const allEligibleSelected = eligible.length > 0 && eligible.every((s) => selected.has(s.id))

  function selectClass(nextId: number) {
    setClassId(nextId)
    const params = new URLSearchParams(searchParams.toString())
    if (nextId) params.set('classId', String(nextId))
    else params.delete('classId')
    const qs = params.toString()
    router.replace(qs ? `/admin/cards?${qs}` : '/admin/cards', { scroll: false })
  }

  function toggleStudent(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAllEligible() {
    if (allEligibleSelected) {
      setSelected(new Set())
      return
    }
    setSelected(new Set(eligible.map((s) => s.id)))
  }

  function openStatusDialog(student: (typeof students)[number], action: 'BLOCK' | 'UNBLOCK') {
    setBlockReason('')
    setStatusTarget({ id: student.id, name: formatStudentFullName(student), action })
  }

  async function confirmStatusChange() {
    if (!statusTarget) return
    const { id, name, action } = statusTarget
    try {
      if (action === 'BLOCK') {
        // Bloquer une carte (doublon, carte perdue) n'envoie pas d'alerte aux parents.
        await securityMutation.mutateAsync({ id, action, reason: blockReason.trim(), notifyParents: false })
        setSelected((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        toast.success('Élève bloqué', `${name} n'apparaît plus parmi les cartes imprimables.`)
      } else {
        await securityMutation.mutateAsync({ id, action })
        toast.success('Élève réactivé', `La carte de ${name} peut être imprimée.`)
      }
      setStatusTarget(null)
      void refetch()
    } catch (err) {
      toast.error('Action impossible', getApiErrorMessage(err))
    }
  }

  async function runPdf(
    action: BusyAction,
    factory: () => Promise<{ blob: Blob; filename: string }>,
    mode: 'print' | 'download',
    studentId: number | null = null,
  ) {
    setBusy(action)
    setBusyStudentId(studentId)
    try {
      const { blob, filename } = await factory()
      if (mode === 'download') {
        triggerBlobDownload(blob, filename)
        toast.success('PDF prêt', filename)
      } else {
        const outcome = await printPdfBlob(blob, filename)
        if (outcome === 'downloaded') {
          toast.success('PDF téléchargé', `Impression directe impossible : ouvrez ${filename} pour imprimer.`)
        } else {
          toast.success('Impression', 'Dialogue d’impression ouvert')
        }
      }
    } catch (error) {
      toast.error('Badges scolaires', getApiErrorMessage(error))
    } finally {
      setBusy(null)
      setBusyStudentId(null)
    }
  }

  const selectedClass = classes.find((c) => c.id === classId)
  const loadingList = Boolean(classId) && (studentsLoading || isFetching)
  const noEligibleInClass = classId > 0 && !loadingList && students.length > 0 && eligible.length === 0

  return (
    <div className="min-h-full bg-[#e8ecf4]">
      <AdminModuleHero
        eyebrow="Guichet"
        title="Badges scolaires"
        subtitle="Feuilles A4 · 8 cartes CR80 par page · matricule et QR requis"
        actions={
          <button
            type="button"
            onClick={() => refetch()}
            disabled={!classId || loadingList}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={14} className={cn(isFetching && 'animate-spin')} />
            Actualiser
          </button>
        }
        quickLinks={[
          { href: '/admin/students', label: 'Élèves', icon: GraduationCap },
          { href: '/admin/classes', label: 'Classes', icon: BookOpen },
        ]}
        metrics={[
          {
            label: 'Élèves',
            value: classId ? students.length : '—',
            loading: loadingList,
            icon: GraduationCap,
          },
          {
            label: 'Imprimables',
            value: classId ? eligible.length : '—',
            loading: loadingList,
            icon: CreditCard,
          },
          {
            label: 'Sélection',
            value: selectedIds.length,
            icon: CheckSquare,
          },
        ]}
      />

      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-6 space-y-4">
        <p className="text-xs text-zinc-600 rounded-xl border border-zinc-200 bg-white px-4 py-3">
          Cette page imprime les <strong className="font-medium text-zinc-800">badges scolaires</strong> (présence du matin).
          Les cartes parent (photo + QR) s’impriment depuis la{' '}
          <Link href="/admin/desk" className="font-medium text-emerald-700 hover:text-emerald-900">
            fiche élève
          </Link>
          , après déclaration des personnes autorisées — jamais ici.
        </p>

        {printLock ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">{printLock.title}</p>
              <p className="text-xs mt-1 text-amber-800">
                {printLock.detail} Les boutons d&apos;impression restent inactifs en attendant.
              </p>
            </div>
          </div>
        ) : null}
        <QrBackfillBanner />
        <div className="bg-white rounded-xl border border-zinc-200 p-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 min-w-0">
            <span className="block text-xs font-medium text-zinc-600 mb-1.5">Classe</span>
            <select
              value={classId || ''}
              onChange={(e) => selectClass(Number(e.target.value) || 0)}
              disabled={classesLoading}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400"
            >
              <option value="">— Choisir une classe —</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.studentCount != null ? ` · ${c.studentCount} élève${c.studentCount > 1 ? 's' : ''}` : ''}
                </option>
              ))}
            </select>
          </label>
          {classId > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!eligible.length || busy != null || printLocked}
                onClick={() =>
                  runPdf('class-print', () => enrollmentsApi.downloadClassCardsPdf(classId), 'print')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy === 'class-print' ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                Imprimer la classe
              </button>
              <button
                type="button"
                disabled={!eligible.length || busy != null || printLocked}
                onClick={() =>
                  runPdf('class-dl', () => enrollmentsApi.downloadClassCardsPdf(classId), 'download')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                {busy === 'class-dl' ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                PDF classe
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0 || busy != null || printLocked}
                onClick={() =>
                  runPdf('sel-print', () => enrollmentsApi.downloadBatchCardsPdf(selectedIds), 'print')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                {busy === 'sel-print' ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                Imprimer la sélection
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0 || busy != null || printLocked}
                onClick={() =>
                  runPdf('sel-dl', () => enrollmentsApi.downloadBatchCardsPdf(selectedIds), 'download')
                }
                title={selectedIds.length === 0 ? 'Cochez d’abord des élèves dans la liste' : undefined}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                {busy === 'sel-dl' ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                PDF sélection
              </button>
            </div>
          )}
        </div>

        {noEligibleInClass && !printLocked ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Aucun élève imprimable dans {selectedClass?.name ?? 'cette classe'}</p>
              <p className="text-xs mt-1 text-amber-800">
                {skippedSummary.map((s) => `${s.reason} (${s.count})`).join(' · ')}. Le motif et la marche à
                suivre sont indiqués sur chaque ligne.
              </p>
            </div>
          </div>
        ) : null}

        {!classId ? (
          <div className="bg-white rounded-xl border border-dashed border-zinc-300 p-14 text-center">
            <CreditCard size={40} className="mx-auto text-zinc-300 mb-3" />
            <p className="text-base font-semibold text-zinc-800">Choisissez une classe</p>
            <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">
              Imprimez toutes les cartes d’une classe, ou une sélection d’élèves au guichet.
            </p>
          </div>
        ) : loadingList ? (
          <div className="bg-white rounded-xl border border-zinc-200 p-10 text-center text-sm text-zinc-400">
            Chargement des élèves…
          </div>
        ) : students.length === 0 ? (
          <div className="bg-white rounded-xl border border-zinc-200 p-10 text-center text-sm text-zinc-500">
            Aucun élève dans {selectedClass?.name ?? 'cette classe'}.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-zinc-100">
              <button
                type="button"
                onClick={toggleAllEligible}
                className="inline-flex items-center gap-2 text-sm font-medium text-zinc-700 hover:text-zinc-900"
              >
                {allEligibleSelected ? <CheckSquare size={16} className="text-emerald-600" /> : <Square size={16} />}
                {allEligibleSelected ? 'Tout désélectionner' : 'Sélectionner les imprimables'}
              </button>
              {skipped > 0 && (
                <p className="text-xs text-amber-700">
                  {skipped} élève{skipped > 1 ? 's' : ''} non imprimable{skipped > 1 ? 's' : ''} :{' '}
                  {skippedSummary.map((s) => `${s.reason} (${s.count})`).join(' · ')}
                </p>
              )}
            </div>
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                  <th className="px-4 py-2.5 w-10" />
                  <th className="px-4 py-2.5 text-left">Élève</th>
                  <th className="px-4 py-2.5 text-left">Matricule</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {students.map((student) => {
                  const ok = isCardEligible(student)
                  return (
                    <tr key={student.id} className={cn(!ok && 'bg-zinc-50/70 text-zinc-400')}>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          disabled={!ok}
                          onClick={() => toggleStudent(student.id)}
                          className="disabled:opacity-30"
                          title={ok ? 'Sélectionner' : cardIneligibleHint(student)}
                          aria-label={ok ? `Sélectionner ${formatStudentFullName(student)}` : cardIneligibleHint(student)}
                        >
                          {selected.has(student.id) ? (
                            <CheckSquare size={16} className="text-emerald-600" />
                          ) : (
                            <Square size={16} />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/admin/students/${student.id}`}
                          className="font-medium text-zinc-800 hover:text-emerald-700"
                        >
                          {formatStudentFullName(student)}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">{student.matricule ?? '—'}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                        {!ok && (
                          <span className="text-xs text-amber-700">{cardIneligibleHint(student)}</span>
                        )}
                        {student.status === 'SUSPENDED' && (
                          <button
                            type="button"
                            disabled={securityMutation.isPending}
                            onClick={() => openStatusDialog(student, 'UNBLOCK')}
                            aria-label={`Réactiver ${formatStudentFullName(student)}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            <UserCheck size={12} />
                            Réactiver
                          </button>
                        )}
                        {ok && (
                          <button
                            type="button"
                            disabled={busy != null || printLocked}
                            onClick={() =>
                              runPdf(
                                'one',
                                () => enrollmentsApi.downloadStudentCardPdf(student.id),
                                'print',
                                student.id,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 disabled:opacity-50"
                            title={
                              printLocked
                                ? "Service d'impression non actif. Contacter le support."
                                : undefined
                            }
                          >
                            {busyStudentId === student.id ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Printer size={12} />
                            )}
                            Imprimer
                          </button>
                        )}
                        {student.status === 'ACTIVE' && (
                          <button
                            type="button"
                            disabled={securityMutation.isPending}
                            onClick={() => openStatusDialog(student, 'BLOCK')}
                            aria-label={`Bloquer ${formatStudentFullName(student)}`}
                            title="Bloquer cet élève (doublon, carte perdue…)"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Ban size={12} />
                            Bloquer
                          </button>
                        )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            </div>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={statusTarget != null}
        title={statusTarget?.action === 'BLOCK' ? `Bloquer ${statusTarget.name} ?` : `Réactiver ${statusTarget?.name ?? ''} ?`}
        description={
          statusTarget?.action === 'BLOCK'
            ? "L'élève passe au statut « suspendu » : sa carte ne s'imprime plus. Les parents ne sont pas prévenus."
            : "L'élève redevient actif et sa carte peut de nouveau être imprimée."
        }
        impact={statusTarget?.action === 'BLOCK' ? ['Réversible à tout moment avec « Réactiver ».', 'Action inscrite au journal de sécurité.'] : ['Action inscrite au journal de sécurité.']}
        confirmLabel={statusTarget?.action === 'BLOCK' ? 'Bloquer' : 'Réactiver'}
        variant={statusTarget?.action === 'BLOCK' ? 'danger' : 'default'}
        loading={securityMutation.isPending}
        reasonLabel="Motif (obligatoire)"
        reasonPlaceholder="Ex. : doublon de la fiche de MARIA BENICIEL"
        reason={blockReason}
        onReasonChange={statusTarget?.action === 'BLOCK' ? setBlockReason : undefined}
        confirmDisabled={statusTarget?.action === 'BLOCK' && blockReason.trim().length < 3}
        onConfirm={() => void confirmStatusChange()}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  )
}
