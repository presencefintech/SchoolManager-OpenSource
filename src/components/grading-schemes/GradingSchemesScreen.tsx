'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, CalendarRange, Copy, History, Layers, ListTree, Plus, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { AdminModuleHero } from '@/components/admin/shared/admin-module-hero'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useClassLevels, useEducationTree } from '@/lib/hooks/admin/education-levels'
import {
  useCopyGradingYear,
  useCopyNationalGrading,
  useGradingSchemes,
  useNationalGradingSchemes,
} from '@/lib/hooks/admin/grading-schemes'
import { academicYearsOf } from '@/lib/education-levels/education-levels.utils'
import {
  copyNationalMessage,
  copyYearMessage,
  gradingYearSummary,
  gradingYears,
  previousYearWithSchemes,
  schemesOfYear,
} from '@/lib/grading-schemes/grading-schemes.utils'
import type { GradingScheme, GradingScope } from '@/types/grading-schemes'
import { CycleAssignments } from './CycleAssignments'
import { SchemeEditor } from './SchemeEditor'
import { StatusToast, useStatusToast } from './StatusToast'

type Selection = number | 'new' | null
type Confirm = 'copy-national' | 'copy-year' | null

/**
 * Structure de l'année : divisions et périodes (avec leurs dates pour une école),
 * puis le choix de la structure de chaque cycle.
 * - école : par année scolaire, copie du modèle national ou reprise de l'année précédente ;
 * - national (super-admin) : modèle sans dates, que les écoles copient.
 */
export function GradingSchemesScreen({ scope, canManage }: { scope: GradingScope; canManage: boolean }) {
  const school = scope === 'school'
  const { toast, notify } = useStatusToast()
  const [year, setYear] = useState('')
  const [selection, setSelection] = useState<Selection>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)

  const schemesQuery = useGradingSchemes(scope)
  const cyclesQuery = useEducationTree(scope)
  // Les années viennent des classes de l'école (rien n'est deviné).
  const classesQuery = useClassLevels({}, school)
  const nationalQuery = useNationalGradingSchemes(school && canManage)
  const copyNational = useCopyNationalGrading()
  const copyYear = useCopyGradingYear()

  const allSchemes = useMemo(() => schemesQuery.data ?? [], [schemesQuery.data])
  const years = useMemo(
    () => (school ? gradingYears(academicYearsOf(classesQuery.data ?? []), allSchemes) : []),
    [school, classesQuery.data, allSchemes],
  )
  const activeYear = school ? year || years[0] || '' : ''
  const schemes = useMemo(
    () => (school ? schemesOfYear(allSchemes, activeYear) : allSchemes),
    [school, allSchemes, activeYear],
  )
  const summary = gradingYearSummary(schemes)
  const cycles = cyclesQuery.data ?? []
  const activeCycles = cycles.filter((cycle) => cycle.isActive)
  const previousYear = school && activeYear ? previousYearWithSchemes(allSchemes, activeYear) : null
  const nationalCount = (nationalQuery.data ?? []).filter((s) => s.isActive).length

  const loading = schemesQuery.isLoading || cyclesQuery.isLoading || (school && classesQuery.isLoading)
  const error = schemesQuery.error ?? cyclesQuery.error ?? (school ? classesQuery.error : null)
  const fetching = schemesQuery.isFetching || cyclesQuery.isFetching
  const yearMissing = school && !loading && !activeYear

  const selected: GradingScheme | null =
    typeof selection === 'number' ? (schemes.find((s) => s.id === selection) ?? null) : null
  const editing = selection === 'new' || selected !== null

  function refresh() {
    void schemesQuery.refetch()
    void cyclesQuery.refetch()
    if (school) void classesQuery.refetch()
  }

  async function runConfirm() {
    try {
      if (confirm === 'copy-national') {
        notify(copyNationalMessage(await copyNational.mutateAsync(activeYear)))
      } else if (confirm === 'copy-year' && previousYear) {
        notify(copyYearMessage(await copyYear.mutateAsync({ fromYear: previousYear, toYear: activeYear }), previousYear))
      }
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
    } finally {
      setConfirm(null)
    }
  }

  const actions = (
    <>
      <button
        type="button"
        onClick={refresh}
        className={cn(
          'inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors',
          school ? 'bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15' : 'ring-1 ring-zinc-200 hover:bg-zinc-50',
        )}
      >
        <RefreshCw size={14} className={cn(fetching && 'animate-spin')} />
        Actualiser
      </button>
      {canManage && school && previousYear && (
        <button
          type="button"
          disabled={!activeYear}
          onClick={() => setConfirm('copy-year')}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15 disabled:opacity-50"
        >
          <History size={14} />
          Reprendre {previousYear}
        </button>
      )}
      {canManage && school && (
        <button
          type="button"
          disabled={!activeYear || nationalCount === 0}
          title={nationalCount === 0 ? 'Le modèle national n’est pas encore saisi' : undefined}
          onClick={() => setConfirm('copy-national')}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg bg-white text-emerald-950 hover:bg-emerald-50 disabled:opacity-50"
        >
          <Copy size={14} />
          Copier le modèle national
        </button>
      )}
    </>
  )

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      {school ? (
        <AdminModuleHero
          eyebrow="Structure"
          title="Structure de l’année"
          subtitle="Semestres ou trimestres, périodes et leurs dates, puis la structure de chaque cycle. Une évaluation ne peut être rangée que dans une période datée."
          actions={actions}
          metrics={[
            { label: 'Année', value: activeYear || '—', loading, icon: CalendarRange },
            { label: 'Structures', value: summary.structures, loading, icon: ListTree },
            {
              label: 'Cycles couverts',
              value: `${summary.cyclesWithStructure} / ${activeCycles.length}`,
              loading,
              icon: Layers,
              valueClassName: summary.cyclesWithStructure < activeCycles.length ? 'text-amber-300' : undefined,
            },
            {
              label: 'Périodes sans dates',
              value: summary.periodsWithoutDates,
              loading,
              icon: AlertTriangle,
              valueClassName: summary.periodsWithoutDates > 0 ? 'text-amber-300' : undefined,
            },
          ]}
        />
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Référentiels</p>
            <h1 className="text-2xl font-bold text-zinc-900 mt-1">Structure de l’année — modèle national</h1>
            <p className="text-sm text-zinc-600 mt-1 max-w-2xl">
              Divisions et périodes de chaque cycle, sans dates. Chaque école copie ce modèle pour une année puis
              saisit ses dates ; une modification ici ne change pas les copies déjà faites.
            </p>
          </div>
          <div className="flex gap-2">{actions}</div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex flex-wrap items-center justify-between gap-3">
          <span>{getApiErrorMessage(error)}</span>
          <button type="button" onClick={refresh} className="font-medium underline underline-offset-2">
            Réessayer
          </button>
        </div>
      )}

      {!loading && !error && activeCycles.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {school ? (
            <>
              Aucun cycle dans votre école : copiez d’abord le modèle national dans{' '}
              <Link href="/admin/niveaux" className="font-medium underline underline-offset-2">
                Niveaux RDC
              </Link>
              .
            </>
          ) : (
            <>
              Aucun cycle national : saisissez-les d’abord dans{' '}
              <Link href="/super-admin/referentiels/niveaux" className="font-medium underline underline-offset-2">
                Niveaux RDC
              </Link>
              .
            </>
          )}
        </div>
      )}

      {yearMissing && !error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Aucune classe n’a d’année scolaire : la structure se prépare pour l’année des classes.
        </div>
      )}

      {school && years.length > 1 && (
        <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
          Année scolaire
          <select
            value={activeYear}
            onChange={(e) => {
              setYear(e.target.value)
              setSelection(null)
            }}
            className="h-9 rounded-lg border border-zinc-300 px-2 text-sm bg-white"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      )}

      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Chargement">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 bg-zinc-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        !error &&
        !yearMissing && (
          <>
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-zinc-900">Structure de chaque cycle</h2>
              <CycleAssignments
                scope={scope}
                cycles={cycles}
                schemes={schemes}
                academicYear={school ? activeYear : undefined}
                canManage={canManage}
                notify={notify}
              />
            </section>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-zinc-900">
                  Structures {school ? `de ${activeYear}` : 'nationales'}
                </h2>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setSelection('new')}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50"
                  >
                    <Plus size={14} /> Nouvelle structure
                  </button>
                )}
              </div>

              {schemes.length === 0 && selection !== 'new' && (
                <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">
                  {school
                    ? 'Aucune structure pour cette année. Copiez le modèle national, reprenez une année précédente ou créez-en une.'
                    : 'Aucune structure nationale. Créez-en une, puis choisissez-la pour chaque cycle.'}
                </p>
              )}

              {schemes.length > 0 && (
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Structures">
                  {schemes.map((scheme) => (
                    <button
                      key={scheme.id}
                      type="button"
                      role="tab"
                      aria-selected={selection === scheme.id}
                      onClick={() => setSelection(scheme.id)}
                      className={cn(
                        'rounded-xl px-3 py-2 text-left text-sm ring-1 transition-colors',
                        selection === scheme.id
                          ? 'bg-emerald-50 ring-emerald-300 text-emerald-950'
                          : 'bg-white ring-zinc-200 hover:bg-zinc-50 text-zinc-800',
                        !scheme.isActive && 'opacity-60',
                      )}
                    >
                      <span className="block font-medium">{scheme.label}</span>
                      <span className="block text-xs text-zinc-500">
                        {scheme.divisions.length} division(s) ·{' '}
                        {scheme.divisions.reduce((n, d) => n + d.periods.length, 0)} période(s)
                        {!scheme.isActive && ' · désactivée'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {editing && (
                <SchemeEditor
                  // Repart de la structure enregistrée quand on change de sélection ou d'année.
                  key={`${activeYear}-${selection}`}
                  scope={scope}
                  scheme={selected}
                  academicYear={school ? activeYear : undefined}
                  canManage={canManage}
                  notify={notify}
                  onSaved={(saved) => setSelection(saved.id)}
                  onCancelNew={() => setSelection(null)}
                />
              )}
            </section>
          </>
        )
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'copy-year' ? `Reprendre la structure de ${previousYear} ?` : 'Copier le modèle national ?'}
        description={
          confirm === 'copy-year'
            ? `Les structures de ${previousYear} et le choix de chaque cycle sont repris pour ${activeYear}, avec des dates décalées d’un an à vérifier. Ce qui existe déjà pour ${activeYear} est conservé.`
            : `Les structures nationales (${nationalCount}) sont copiées pour ${activeYear}, sans dates. Le choix déjà fait pour un cycle est conservé, rien n’est dupliqué.`
        }
        confirmLabel={confirm === 'copy-year' ? 'Reprendre' : 'Copier'}
        loading={copyNational.isPending || copyYear.isPending}
        onConfirm={() => void runConfirm()}
        onCancel={() => setConfirm(null)}
      />

      <StatusToast toast={toast} />
    </div>
  )
}
