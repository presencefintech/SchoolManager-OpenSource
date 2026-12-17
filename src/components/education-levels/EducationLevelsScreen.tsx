'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Copy, GraduationCap, Layers, RefreshCw, School } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { AdminModuleHero } from '@/components/admin/shared/admin-module-hero'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  useClassLevels,
  useCopyNationalEducation,
  useEducationTree,
  useNationalEducationTree,
} from '@/lib/hooks/admin/education-levels'
import {
  academicYearsOf,
  classLevelSummary,
  copyNationalMessage,
} from '@/lib/education-levels/education-levels.utils'
import { ClassLevelsTable } from './ClassLevelsTable'
import { EducationReferentialEditor } from './EducationReferentialEditor'

type Tab = 'classes' | 'referential'

/**
 * Niveaux RDC de l'école : rattacher chaque classe à un niveau (cycle + année) du référentiel.
 * C'est ce niveau qui choisira la structure de l'année et le modèle de bulletin.
 */
export function EducationLevelsScreen({ canManage }: { canManage: boolean }) {
  const [tab, setTab] = useState<Tab>('classes')
  const [year, setYear] = useState<string>('')
  const [unattachedOnly, setUnattachedOnly] = useState(false)
  const [confirmCopy, setConfirmCopy] = useState(false)
  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  const tree = useEducationTree('school')
  const classes = useClassLevels({})
  const national = useNationalEducationTree(canManage)
  const copy = useCopyNationalEducation()

  function notify(text: string, tone: 'ok' | 'error' = 'ok') {
    setToast({ tone, text })
    window.setTimeout(() => setToast(null), 4000)
  }

  const allRows = useMemo(() => classes.data ?? [], [classes.data])
  const years = useMemo(() => academicYearsOf(allRows), [allRows])
  const activeYear = year || years[0] || ''
  const yearRows = useMemo(
    () => (activeYear ? allRows.filter((row) => row.academicYear === activeYear) : allRows),
    [allRows, activeYear],
  )
  const visibleRows = unattachedOnly ? yearRows.filter((row) => row.educationLevelId === null) : yearRows
  const summary = classLevelSummary(yearRows)

  const cycles = tree.data ?? []
  const nationalCycles = (national.data ?? []).filter((cycle) => cycle.isActive)
  const loading = tree.isLoading || classes.isLoading
  const error = tree.error ?? classes.error

  async function runCopy() {
    try {
      const result = await copy.mutateAsync(undefined)
      notify(copyNationalMessage(result))
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
    } finally {
      setConfirmCopy(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      <AdminModuleHero
        eyebrow="Structure"
        title="Niveaux RDC des classes"
        subtitle="Chaque classe est rattachée à un niveau (ex. Humanités — 4e année). Ce niveau choisira la structure de l’année et le modèle de bulletin."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                void tree.refetch()
                void classes.refetch()
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15 transition-colors"
            >
              <RefreshCw size={14} className={cn((tree.isFetching || classes.isFetching) && 'animate-spin')} />
              Actualiser
            </button>
            {canManage && (
              <button
                type="button"
                disabled={nationalCycles.length === 0}
                title={nationalCycles.length === 0 ? 'Le modèle national n’est pas encore saisi' : undefined}
                onClick={() => setConfirmCopy(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg bg-white text-emerald-950 hover:bg-emerald-50 transition-colors disabled:opacity-50"
              >
                <Copy size={14} />
                Copier le modèle national
              </button>
            )}
          </>
        }
        metrics={[
          { label: 'Classes', value: summary.total, loading, icon: School },
          { label: 'Rattachées', value: summary.attached, loading, icon: CheckCircle2 },
          {
            label: 'Non rattachées',
            value: summary.unattached,
            loading,
            icon: AlertTriangle,
            valueClassName: summary.unattached > 0 ? 'text-amber-300' : undefined,
          },
          { label: 'Cycles', value: cycles.filter((c) => c.isActive).length, loading, icon: Layers },
        ]}
      />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {getApiErrorMessage(error)}
        </div>
      )}

      {!loading && cycles.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {nationalCycles.length > 0
            ? 'Votre école n’a encore aucun niveau. Commencez par « Copier le modèle national », puis ajustez si besoin.'
            : 'Votre école n’a encore aucun niveau et le modèle national n’est pas encore saisi. Vous pouvez créer vos cycles dans l’onglet « Niveaux de l’école ».'}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-zinc-100 p-1">
          {(
            [
              ['classes', 'Classes', GraduationCap],
              ['referential', 'Niveaux de l’école', Layers],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                tab === key ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900',
              )}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        {tab === 'classes' && (
          <div className="flex flex-wrap items-center gap-3">
            {years.length > 1 && (
              <select
                aria-label="Année scolaire"
                value={activeYear}
                onChange={(e) => setYear(e.target.value)}
                className="h-9 rounded-lg border border-zinc-300 px-2 text-sm bg-white"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}
            <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={unattachedOnly}
                onChange={(e) => setUnattachedOnly(e.target.checked)}
                className="rounded border-zinc-300"
              />
              Non rattachées seulement
            </label>
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-12 bg-zinc-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : tab === 'classes' ? (
        <ClassLevelsTable rows={visibleRows} cycles={cycles} canManage={canManage} notify={notify} />
      ) : (
        <EducationReferentialEditor scope="school" cycles={cycles} canManage={canManage} notify={notify} />
      )}

      <ConfirmDialog
        open={confirmCopy}
        title="Copier le modèle national ?"
        description={`${nationalCycles.length} cycle(s) national(aux) seront ajoutés à votre école avec leurs niveaux. Ce que vous avez déjà saisi ou renommé est conservé, rien n’est dupliqué.`}
        confirmLabel="Copier"
        loading={copy.isPending}
        onConfirm={() => void runCopy()}
        onCancel={() => setConfirmCopy(false)}
      />

      {toast && (
        <div
          role="status"
          className={cn(
            'fixed bottom-5 left-1/2 -translate-x-1/2 z-[110] px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium',
            toast.tone === 'ok' ? 'bg-zinc-900 text-white' : 'bg-rose-600 text-white',
          )}
        >
          {toast.text}
        </div>
      )}
    </div>
  )
}
