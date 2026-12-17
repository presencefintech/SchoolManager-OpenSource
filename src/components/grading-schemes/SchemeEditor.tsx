'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { cleanLabel } from '@/lib/education-levels/education-levels.utils'
import { useCreateGradingScheme, useUpdateGradingScheme } from '@/lib/hooks/admin/grading-schemes'
import {
  PERIOD_KIND_LABELS,
  draftProblems,
  emptyDraft,
  isDraftDirty,
  moveItem,
  newDivision,
  newPeriod,
  toDivisionsPayload,
  toDraft,
  type DivisionDraft,
  type PeriodDraft,
  type SchemeDraft,
} from '@/lib/grading-schemes/grading-schemes.utils'
import type { GradingPeriodKind, GradingScheme, GradingScope } from '@/types/grading-schemes'
import type { Notify } from './StatusToast'

const input =
  'h-9 w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-sm disabled:bg-zinc-50 disabled:text-zinc-500'
const iconButton =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-30 disabled:hover:bg-transparent'

type Props = {
  scope: GradingScope
  /** null = nouvelle structure. */
  scheme: GradingScheme | null
  /** Année de l'école (obligatoire pour créer une structure d'école). */
  academicYear?: string
  canManage: boolean
  notify: Notify
  onSaved: (scheme: GradingScheme) => void
  onCancelNew?: () => void
}

/**
 * Édition d'une structure : divisions et périodes dans l'ordre du bulletin, dates pour une école.
 * Tout est enregistré d'un coup ; le serveur vérifie doublons, ordre et chevauchement des dates.
 */
export function SchemeEditor({ scope, scheme, academicYear, canManage, notify, onSaved, onCancelNew }: Props) {
  const national = scope === 'national'
  const [draft, setDraft] = useState<SchemeDraft>(() => (scheme ? toDraft(scheme) : emptyDraft()))
  const [serverError, setServerError] = useState<string | null>(null)
  const create = useCreateGradingScheme(scope)
  const update = useUpdateGradingScheme(scope)
  const saving = create.isPending || update.isPending

  const problems = useMemo(() => draftProblems(draft), [draft])
  const dirty = useMemo(() => isDraftDirty(draft, scheme, national), [draft, scheme, national])
  const readOnly = !canManage || saving

  function change(next: SchemeDraft) {
    setDraft(next)
    setServerError(null)
  }

  function patchDivision(key: string, patch: Partial<DivisionDraft>) {
    change({ ...draft, divisions: draft.divisions.map((d) => (d.key === key ? { ...d, ...patch } : d)) })
  }

  function patchPeriod(divisionKey: string, periodKey: string, patch: Partial<PeriodDraft>) {
    const division = draft.divisions.find((d) => d.key === divisionKey)
    if (!division) return
    patchDivision(divisionKey, {
      periods: division.periods.map((p) => (p.key === periodKey ? { ...p, ...patch } : p)),
    })
  }

  function addPeriod(divisionKey: string, kind: GradingPeriodKind) {
    const division = draft.divisions.find((d) => d.key === divisionKey)
    if (division) patchDivision(divisionKey, { periods: [...division.periods, newPeriod(kind)] })
  }

  async function save() {
    if (problems.length > 0) return
    const divisions = toDivisionsPayload(draft, national)
    try {
      const saved = scheme
        ? await update.mutateAsync({
            id: scheme.id,
            payload: { label: cleanLabel(draft.label), isActive: draft.isActive, divisions },
          })
        : await create.mutateAsync({
            label: cleanLabel(draft.label),
            ...(national ? {} : { academicYear }),
            divisions,
          })
      setDraft(toDraft(saved))
      setServerError(null)
      notify(scheme ? 'Structure enregistrée.' : 'Structure créée.')
      onSaved(saved)
    } catch (err) {
      // L'erreur reste affichée dans l'éditeur, avec la saisie intacte.
      setServerError(getApiErrorMessage(err))
    }
  }

  function reset() {
    if (scheme) change(toDraft(scheme))
    else onCancelNew?.()
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-4" aria-busy={saving}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex-1 min-w-[16rem] space-y-1">
          <span className="text-xs font-medium text-zinc-600">Nom de la structure</span>
          <input
            className={input}
            value={draft.label}
            disabled={readOnly}
            placeholder="ex. Humanités — 2 semestres"
            onChange={(e) => change({ ...draft, label: e.target.value })}
          />
        </label>
        {scheme && (
          <label className="inline-flex h-9 items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              className="rounded border-zinc-300"
              checked={draft.isActive}
              disabled={readOnly}
              onChange={(e) => change({ ...draft, isActive: e.target.checked })}
            />
            Active
          </label>
        )}
      </div>

      {scheme && scheme.cycles.length > 0 && (
        <p className="text-xs text-zinc-500">
          S’applique à : <span className="font-medium text-zinc-700">{scheme.cycles.map((c) => c.label).join(', ')}</span>
        </p>
      )}

      {draft.divisions.length === 0 && (
        <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">
          Aucune division. Ajoutez par exemple « Premier semestre », puis ses périodes.
        </p>
      )}

      <ol className="space-y-3">
        {draft.divisions.map((division, i) => {
          const used = division.periods.some((p) => p.evaluationCount > 0)
          return (
            <li key={division.key} className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 space-y-3">
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex-1 min-w-[12rem] space-y-1">
                  <span className="text-xs font-medium text-zinc-600">Division {i + 1}</span>
                  <input
                    className={input}
                    value={division.label}
                    disabled={readOnly}
                    placeholder="ex. Premier semestre"
                    onChange={(e) => patchDivision(division.key, { label: e.target.value })}
                  />
                </label>
                <label className="w-40 space-y-1">
                  <span className="text-xs font-medium text-zinc-600">Libellé court</span>
                  <input
                    className={input}
                    value={division.shortLabel}
                    disabled={readOnly}
                    placeholder="facultatif"
                    onChange={(e) => patchDivision(division.key, { shortLabel: e.target.value })}
                  />
                </label>
                {canManage && (
                  <div className="flex items-center">
                    <button
                      type="button"
                      className={iconButton}
                      aria-label="Monter la division"
                      disabled={readOnly || i === 0}
                      onClick={() => change({ ...draft, divisions: moveItem(draft.divisions, i, -1) })}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      aria-label="Descendre la division"
                      disabled={readOnly || i === draft.divisions.length - 1}
                      onClick={() => change({ ...draft, divisions: moveItem(draft.divisions, i, 1) })}
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className={cn(iconButton, 'hover:text-rose-600')}
                      aria-label="Retirer la division"
                      title={used ? 'Des évaluations sont rangées dans cette division' : undefined}
                      disabled={readOnly || used}
                      onClick={() =>
                        change({ ...draft, divisions: draft.divisions.filter((d) => d.key !== division.key) })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>

              {division.periods.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-zinc-500">
                        <th className="px-1 pb-1 font-medium">Période</th>
                        <th className="px-1 pb-1 font-medium w-28">Libellé court</th>
                        <th className="px-1 pb-1 font-medium w-44">Nature</th>
                        {!national && <th className="px-1 pb-1 font-medium w-36">Début</th>}
                        {!national && <th className="px-1 pb-1 font-medium w-36">Fin</th>}
                        {canManage && <th className="w-24" />}
                      </tr>
                    </thead>
                    <tbody>
                      {division.periods.map((period, j) => (
                        <tr key={period.key} className="align-top">
                          <td className="p-1">
                            <input
                              className={input}
                              aria-label="Nom de la période"
                              value={period.label}
                              disabled={readOnly}
                              placeholder={period.kind === 'EXAM' ? 'ex. Examen du 1er semestre' : 'ex. 1ère période'}
                              onChange={(e) => patchPeriod(division.key, period.key, { label: e.target.value })}
                            />
                            {period.evaluationCount > 0 && (
                              <span className="mt-0.5 block text-[11px] text-zinc-500">
                                {period.evaluationCount} évaluation(s)
                              </span>
                            )}
                          </td>
                          <td className="p-1">
                            <input
                              className={input}
                              aria-label="Libellé court"
                              value={period.shortLabel}
                              disabled={readOnly}
                              placeholder={period.kind === 'EXAM' ? 'Ex.' : '1ère P'}
                              onChange={(e) => patchPeriod(division.key, period.key, { shortLabel: e.target.value })}
                            />
                          </td>
                          <td className="p-1">
                            <select
                              className={input}
                              aria-label="Nature de la période"
                              value={period.kind}
                              disabled={readOnly}
                              onChange={(e) =>
                                patchPeriod(division.key, period.key, { kind: e.target.value as GradingPeriodKind })
                              }
                            >
                              {(Object.keys(PERIOD_KIND_LABELS) as GradingPeriodKind[]).map((kind) => (
                                <option key={kind} value={kind}>
                                  {PERIOD_KIND_LABELS[kind]}
                                </option>
                              ))}
                            </select>
                          </td>
                          {!national && (
                            <td className="p-1">
                              <input
                                type="date"
                                className={cn(input, !period.startsOn && 'border-amber-300')}
                                aria-label="Début"
                                value={period.startsOn}
                                disabled={readOnly}
                                onChange={(e) => patchPeriod(division.key, period.key, { startsOn: e.target.value })}
                              />
                            </td>
                          )}
                          {!national && (
                            <td className="p-1">
                              <input
                                type="date"
                                className={cn(input, !period.endsOn && 'border-amber-300')}
                                aria-label="Fin"
                                value={period.endsOn}
                                min={period.startsOn || undefined}
                                disabled={readOnly}
                                onChange={(e) => patchPeriod(division.key, period.key, { endsOn: e.target.value })}
                              />
                            </td>
                          )}
                          {canManage && (
                            <td className="p-1 whitespace-nowrap">
                              <button
                                type="button"
                                className={iconButton}
                                aria-label="Monter la période"
                                disabled={readOnly || j === 0}
                                onClick={() =>
                                  patchDivision(division.key, { periods: moveItem(division.periods, j, -1) })
                                }
                              >
                                <ArrowUp size={14} />
                              </button>
                              <button
                                type="button"
                                className={iconButton}
                                aria-label="Descendre la période"
                                disabled={readOnly || j === division.periods.length - 1}
                                onClick={() =>
                                  patchDivision(division.key, { periods: moveItem(division.periods, j, 1) })
                                }
                              >
                                <ArrowDown size={14} />
                              </button>
                              <button
                                type="button"
                                className={cn(iconButton, 'hover:text-rose-600')}
                                aria-label="Retirer la période"
                                title={
                                  period.evaluationCount > 0
                                    ? `${period.evaluationCount} évaluation(s) : impossible de la retirer`
                                    : undefined
                                }
                                disabled={readOnly || period.evaluationCount > 0}
                                onClick={() =>
                                  patchDivision(division.key, {
                                    periods: division.periods.filter((p) => p.key !== period.key),
                                  })
                                }
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {canManage && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => addPeriod(division.key, 'DAILY_WORK')}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    <Plus size={13} /> Période de travaux journaliers
                  </button>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => addPeriod(division.key, 'EXAM')}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    <Plus size={13} /> Examen
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      {canManage && (
        <button
          type="button"
          disabled={readOnly}
          onClick={() => change({ ...draft, divisions: [...draft.divisions, newDivision()] })}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50 disabled:opacity-50"
        >
          <Plus size={14} /> Ajouter une division
        </button>
      )}

      {canManage && dirty && problems.length > 0 && (
        <ul className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 space-y-0.5">
          {problems.map((problem) => (
            <li key={problem} className="flex gap-2">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              {problem}
            </li>
          ))}
        </ul>
      )}

      {serverError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {serverError}
        </div>
      )}

      {canManage && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-3">
          <button
            type="button"
            disabled={saving || (!dirty && Boolean(scheme))}
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50 disabled:opacity-50"
          >
            <Undo2 size={14} /> Annuler
          </button>
          <button
            type="button"
            disabled={saving || !dirty || problems.length > 0}
            onClick={() => void save()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            {scheme ? 'Enregistrer' : 'Créer la structure'}
          </button>
        </div>
      )}
    </section>
  )
}
