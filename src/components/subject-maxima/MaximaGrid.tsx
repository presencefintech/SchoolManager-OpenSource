'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import type { Notify } from '@/components/grading-schemes/StatusToast'
import { useSaveClassMaxima } from '@/lib/hooks/admin/subject-maxima'
import {
  draftProblems,
  formatMax,
  gridTotals,
  isDraftDirty,
  moveRow,
  newDraftRow,
  rowProblem,
  toDraft,
  toPayload,
  yearMax,
} from '@/lib/subject-maxima/subject-maxima.utils'
import type { ClassMaxima, ClassPeriod, MaximaDraftRow } from '@/types/subject-maxima'

type Props = {
  saved: ClassMaxima
  subjects: { id: number; name: string }[]
  periods: ClassPeriod[]
  canManage: boolean
  notify: Notify
  onDirtyChange: (dirty: boolean) => void
}

const inputClass =
  'h-9 w-24 rounded-lg border px-2 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:bg-zinc-50 disabled:text-zinc-500'

/** Grille des maxima d'une classe : saisie, ordre du bulletin, ajout et retrait de branches. */
export function MaximaGrid({ saved, subjects, periods, canManage, notify, onDirtyChange }: Props) {
  const initial = useMemo(() => toDraft(saved), [saved])
  const [rows, setRows] = useState<MaximaDraftRow[]>(initial)
  const [toAdd, setToAdd] = useState('')
  const [showProblems, setShowProblems] = useState(false)
  const save = useSaveClassMaxima(saved.classId)

  const dirty = isDraftDirty(rows, initial)
  const problems = draftProblems(rows)
  const totals = gridTotals(rows, periods)
  const available = subjects
    .filter((s) => !rows.some((r) => r.subjectId === s.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))

  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  // Prévient avant de quitter la page avec une grille non enregistrée.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function update(index: number, patch: Partial<MaximaDraftRow>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  function addSubject() {
    const subject = available.find((s) => String(s.id) === toAdd)
    if (!subject) return
    setRows((current) => [...current, newDraftRow(subject)])
    setToAdd('')
  }

  async function submit() {
    if (problems.length > 0) {
      setShowProblems(true)
      notify(`${problems.length} ligne(s) incomplète(s) : complétez-les avant d’enregistrer.`, 'error')
      return
    }
    try {
      await save.mutateAsync(toPayload(rows, saved.academicYear))
      setShowProblems(false)
      notify(`Maxima de ${saved.className} enregistrés.`)
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
    }
  }

  return (
    <section className="space-y-3">
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-3 py-2.5 text-left font-semibold">Branche</th>
              <th className="px-3 py-2.5 text-right font-semibold">Max. d’une période</th>
              <th className="px-3 py-2.5 text-right font-semibold">Max. de l’examen</th>
              <th className="px-3 py-2.5 text-center font-semibold">Sans examen</th>
              <th className="px-3 py-2.5 text-right font-semibold">Max. de l’année</th>
              {canManage && <th className="px-3 py-2.5" aria-label="Actions" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={canManage ? 6 : 5} className="px-3 py-8 text-center text-zinc-500">
                  Aucune branche dans la grille de {saved.className} pour {saved.academicYear}.
                  {canManage && ' Ajoutez les branches enseignées ci-dessous, ou copiez la grille d’une autre classe.'}
                </td>
              </tr>
            )}
            {rows.map((row, index) => {
              const problem = rowProblem(row)
              const flagged = showProblems && problem != null
              const year = yearMax(row, periods)
              return (
                <tr key={row.subjectId} className={cn(flagged && 'bg-rose-50/60')}>
                  <td className="px-3 py-2">
                    <span className="font-medium text-zinc-900">{row.subjectName}</span>
                    {flagged && <span className="block text-xs text-rose-700">{problem}</span>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      inputMode="decimal"
                      aria-label={`Maximum d’une période — ${row.subjectName}`}
                      value={row.dailyWorkMax}
                      disabled={!canManage}
                      onChange={(e) => update(index, { dailyWorkMax: e.target.value })}
                      className={cn(inputClass, flagged && !row.dailyWorkMax.trim() ? 'border-rose-400' : 'border-zinc-300')}
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    {row.noExam ? (
                      <span className="inline-block w-24 text-right text-zinc-400">—</span>
                    ) : (
                      <input
                        inputMode="decimal"
                        aria-label={`Maximum de l’examen — ${row.subjectName}`}
                        value={row.examMax}
                        disabled={!canManage}
                        onChange={(e) => update(index, { examMax: e.target.value })}
                        className={cn(inputClass, flagged && !row.examMax.trim() ? 'border-rose-400' : 'border-zinc-300')}
                      />
                    )}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      aria-label={`${row.subjectName} sans examen`}
                      checked={row.noExam}
                      disabled={!canManage}
                      onChange={(e) => update(index, { noExam: e.target.checked })}
                      className="h-4 w-4 accent-emerald-600"
                    />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-zinc-700">
                    {year == null ? '—' : formatMax(year)}
                  </td>
                  {canManage && (
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <IconButton label="Monter" disabled={index === 0} onClick={() => setRows((r) => moveRow(r, index, -1))}>
                          <ArrowUp size={14} />
                        </IconButton>
                        <IconButton
                          label="Descendre"
                          disabled={index === rows.length - 1}
                          onClick={() => setRows((r) => moveRow(r, index, 1))}
                        >
                          <ArrowDown size={14} />
                        </IconButton>
                        <IconButton
                          label={`Retirer ${row.subjectName}`}
                          onClick={() => setRows((r) => r.filter((_, i) => i !== index))}
                          danger
                        >
                          <Trash2 size={14} />
                        </IconButton>
                      </div>
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="bg-zinc-50 text-sm">
              <tr>
                <td className="px-3 py-2.5 font-semibold text-zinc-900" colSpan={4}>
                  Maximum général de l’année
                  {totals.incomplete > 0 && (
                    <span className="ml-2 text-xs font-normal text-amber-700">
                      ({totals.incomplete} ligne(s) incomplète(s) non comptée(s))
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                  {totals.yearMax == null ? '—' : formatMax(totals.yearMax)}
                </td>
                {canManage && <td />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <select
              value={toAdd}
              onChange={(e) => setToAdd(e.target.value)}
              aria-label="Branche à ajouter"
              className="h-9 min-w-[14rem] rounded-lg border border-zinc-300 px-2 text-sm bg-white"
            >
              <option value="">{available.length ? 'Ajouter une branche…' : 'Toutes les branches sont dans la grille'}</option>
              {available.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addSubject}
              disabled={!toAdd}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50 disabled:opacity-50"
            >
              <Plus size={14} /> Ajouter
            </button>
          </div>

          <div className="flex items-center gap-2">
            {dirty && (
              <button
                type="button"
                onClick={() => {
                  setRows(initial)
                  setShowProblems(false)
                }}
                disabled={save.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50"
              >
                <Undo2 size={14} /> Annuler les modifications
              </button>
            )}
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!dirty || save.isPending}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
            >
              {save.isPending && <Loader2 size={14} className="animate-spin" />}
              Enregistrer la grille
            </button>
          </div>
        </div>
      )}

      {canManage && dirty && rows.length < initial.length && (
        <p className="text-xs text-zinc-500">
          Une branche retirée ne figurera plus au bulletin de cette classe ; ses notes déjà saisies bloqueront le calcul
          tant qu’elle n’est pas remise dans la grille.
        </p>
      )}
    </section>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'h-8 w-8 inline-flex items-center justify-center rounded-lg ring-1 ring-zinc-200 disabled:opacity-40',
        danger ? 'text-rose-700 hover:bg-rose-50' : 'text-zinc-600 hover:bg-zinc-50',
      )}
    >
      {children}
    </button>
  )
}
