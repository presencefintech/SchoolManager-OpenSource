'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, Copy, ListChecks, RefreshCw, Sigma, Ban } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { adminGradesApi } from '@/lib/admin/api/grades.api'
import { AdminModuleHero } from '@/components/admin/shared/admin-module-hero'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { StatusToast, useStatusToast } from '@/components/grading-schemes/StatusToast'
import { useClassMaxima, useClassPeriods } from '@/lib/hooks/admin/subject-maxima'
import { copyTargets, formatMax, gridTotals, toDraft } from '@/lib/subject-maxima/subject-maxima.utils'
import { MaximaGrid } from './MaximaGrid'
import { CopyMaximaDialog } from './CopyMaximaDialog'
import { ColumnsReadiness } from './ColumnsReadiness'

/**
 * Maxima des matières (bulletin RDC) : pour chaque classe, le maximum d'une période de travaux
 * journaliers et celui de l'examen de chaque branche. Aucun maximum par défaut.
 */
export function SubjectMaximaScreen({ canManage }: { canManage: boolean }) {
  const { toast, notify } = useStatusToast()
  const [classId, setClassId] = useState<number | null>(null)
  const [pendingClassId, setPendingClassId] = useState<number | null>(null)
  const [dirty, setDirty] = useState(false)
  const [copyOpen, setCopyOpen] = useState(false)

  const contextQuery = useQuery({
    queryKey: ['admin', 'grades', 'context'],
    queryFn: () => adminGradesApi.context(),
    staleTime: 60_000,
  })
  const classes = useMemo(
    () =>
      [...(contextQuery.data?.classes ?? [])].sort(
        (a, b) => (b.academicYear ?? '').localeCompare(a.academicYear ?? '') || a.name.localeCompare(b.name, 'fr'),
      ),
    [contextQuery.data],
  )
  const subjects = contextQuery.data?.subjects ?? []
  const activeClassId = classId ?? classes[0]?.id ?? null
  const activeClass = classes.find((c) => c.id === activeClassId) ?? null

  const maximaQuery = useClassMaxima(activeClassId)
  const periodsQuery = useClassPeriods(activeClassId)
  const periods = periodsQuery.data?.periods ?? []

  const saved = maximaQuery.data
  const savedDraft = useMemo(() => toDraft(saved), [saved])
  const totals = gridTotals(savedDraft, periods)
  const targets = saved ? copyTargets(classes, saved.classId, saved.academicYear) : []

  const loading = contextQuery.isLoading || (activeClassId != null && maximaQuery.isLoading)
  const error = contextQuery.error ?? maximaQuery.error
  const fetching = contextQuery.isFetching || maximaQuery.isFetching || periodsQuery.isFetching

  function chooseClass(id: number) {
    if (id === activeClassId) return
    if (dirty) setPendingClassId(id)
    else setClassId(id)
  }

  function refresh() {
    void contextQuery.refetch()
    void maximaQuery.refetch()
    void periodsQuery.refetch()
  }

  const actions = (
    <>
      <button
        type="button"
        onClick={refresh}
        className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15"
      >
        <RefreshCw size={14} className={cn(fetching && 'animate-spin')} />
        Actualiser
      </button>
      {canManage && (
        <button
          type="button"
          disabled={!saved || saved.rows.length === 0 || dirty || targets.length === 0}
          title={
            dirty
              ? 'Enregistrez d’abord la grille'
              : targets.length === 0
                ? 'Aucune autre classe de la même année'
                : undefined
          }
          onClick={() => setCopyOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg bg-white text-emerald-950 hover:bg-emerald-50 disabled:opacity-50"
        >
          <Copy size={14} />
          Copier vers d’autres classes
        </button>
      )}
    </>
  )

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      <AdminModuleHero
        eyebrow="Bulletin"
        title="Maxima des matières"
        subtitle="Sur combien compte chaque branche dans une classe : le maximum d’une période et celui de l’examen, comme sur le bulletin. Ils remplacent les coefficients."
        actions={actions}
        metrics={[
          { label: 'Classe', value: activeClass?.name ?? '—', loading: contextQuery.isLoading, icon: BookOpen },
          { label: 'Matières réglées', value: savedDraft.length, loading, icon: ListChecks },
          { label: 'Sans examen', value: savedDraft.filter((r) => r.noExam).length, loading, icon: Ban },
          {
            label: 'Maximum de l’année',
            value: totals.yearMax == null ? '—' : formatMax(totals.yearMax),
            loading: loading || periodsQuery.isLoading,
            icon: Sigma,
          },
        ]}
      />

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex flex-wrap items-center justify-between gap-3">
          <span>{getApiErrorMessage(error)}</span>
          <button type="button" onClick={refresh} className="font-medium underline underline-offset-2">
            Réessayer
          </button>
        </div>
      )}

      {!contextQuery.isLoading && !contextQuery.error && classes.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Aucune classe active dans votre école.
        </div>
      )}

      {classes.length > 0 && (
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm text-zinc-700">
            Classe
            <select
              value={activeClassId ?? ''}
              onChange={(e) => chooseClass(Number(e.target.value))}
              className="h-9 min-w-[16rem] rounded-lg border border-zinc-300 px-2 text-sm bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.academicYear ? ` — ${c.academicYear}` : ''}
                </option>
              ))}
            </select>
          </label>
          <StructureLine
            loading={periodsQuery.isLoading}
            error={periodsQuery.error}
            schemeLabel={periodsQuery.data?.schemeLabel}
            periods={periods}
          />
        </div>
      )}

      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Chargement">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-12 bg-zinc-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        saved &&
        !error && (
          <>
            <MaximaGrid
              // Repart de la grille enregistrée à chaque changement de classe ou rechargement.
              key={`${saved.classId}-${maximaQuery.dataUpdatedAt}`}
              saved={saved}
              subjects={subjects}
              periods={periods}
              canManage={canManage}
              notify={notify}
              onDirtyChange={setDirty}
            />
            {!dirty && <ColumnsReadiness classId={saved.classId} />}
          </>
        )
      )}

      {copyOpen && saved && (
        <CopyMaximaDialog
          source={saved}
          targets={targets}
          notify={notify}
          onClose={() => setCopyOpen(false)}
        />
      )}

      <ConfirmDialog
        open={pendingClassId !== null}
        title="Abandonner les modifications ?"
        description="La grille de cette classe a des modifications non enregistrées. Elles seront perdues si vous changez de classe."
        confirmLabel="Abandonner"
        variant="danger"
        onConfirm={() => {
          setClassId(pendingClassId)
          setPendingClassId(null)
          setDirty(false)
        }}
        onCancel={() => setPendingClassId(null)}
      />

      <StatusToast toast={toast} />
    </div>
  )
}

function StructureLine({
  loading,
  error,
  schemeLabel,
  periods,
}: {
  loading: boolean
  error: unknown
  schemeLabel?: string
  periods: { kind: string }[]
}) {
  if (loading) return <span className="text-sm text-zinc-400 pb-2">Structure de l’année…</span>
  if (error) {
    return (
      <p className="text-sm text-amber-800 pb-2 max-w-xl">
        {getApiErrorMessage(error)}{' '}
        <Link href="/admin/structure-annee" className="font-medium underline underline-offset-2">
          Structure de l’année
        </Link>
      </p>
    )
  }
  const dailyWork = periods.filter((p) => p.kind === 'DAILY_WORK').length
  const exams = periods.filter((p) => p.kind === 'EXAM').length
  return (
    <p className="text-sm text-zinc-600 pb-2">
      {schemeLabel} · {dailyWork} période(s), {exams} examen(s)
    </p>
  )
}
