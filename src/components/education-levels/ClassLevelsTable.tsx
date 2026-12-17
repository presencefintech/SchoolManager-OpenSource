'use client'

import { useMemo, useState } from 'react'
import { Save, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { useAssignClassLevels } from '@/lib/hooks/admin/education-levels'
import { levelOptionGroups, pendingAssignments } from '@/lib/education-levels/education-levels.utils'
import type { ClassLevelRow, EducationCycle } from '@/types/education-levels'

const CARD =
  'rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.08)]'

/**
 * Grille de rattachement : une ligne par classe, un niveau RDC à choisir.
 * Les choix restent en brouillon jusqu'à « Enregistrer » (un seul envoi pour toute la grille).
 */
export function ClassLevelsTable({
  rows,
  cycles,
  canManage,
  notify,
}: {
  rows: ClassLevelRow[]
  cycles: EducationCycle[]
  canManage: boolean
  notify: (text: string, tone?: 'ok' | 'error') => void
}) {
  const [drafts, setDrafts] = useState<Record<number, number | null>>({})
  const assign = useAssignClassLevels()

  const keepIds = useMemo(
    () => new Set(rows.map((row) => row.educationLevelId).filter((id): id is number => id !== null)),
    [rows],
  )
  const groups = useMemo(() => levelOptionGroups(cycles, keepIds), [cycles, keepIds])
  const pending = useMemo(() => pendingAssignments(rows, drafts), [rows, drafts])

  async function save() {
    if (pending.length === 0) return
    try {
      const result = await assign.mutateAsync(pending)
      setDrafts({})
      notify(`${result.updated} classe${result.updated > 1 ? 's' : ''} enregistrée${result.updated > 1 ? 's' : ''}`)
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
    }
  }

  if (rows.length === 0) {
    return <div className={cn(CARD, 'p-6 text-sm text-zinc-500 text-center')}>Aucune classe à afficher.</div>
  }

  return (
    <div className={cn(CARD, 'overflow-hidden')}>
      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-zinc-100 bg-zinc-50/60">
          <p className="text-sm text-zinc-600">
            {pending.length === 0
              ? 'Choisissez un niveau pour chaque classe, puis enregistrez.'
              : `${pending.length} modification${pending.length > 1 ? 's' : ''} non enregistrée${pending.length > 1 ? 's' : ''}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pending.length === 0 || assign.isPending}
              onClick={() => setDrafts({})}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 hover:bg-white disabled:opacity-40"
            >
              <Undo2 size={14} />
              Annuler
            </button>
            <button
              type="button"
              disabled={pending.length === 0 || assign.isPending}
              onClick={() => void save()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40"
            >
              <Save size={14} />
              Enregistrer
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-zinc-500 border-b border-zinc-100">
              <th className="px-4 py-2.5 font-semibold">Classe</th>
              <th className="px-4 py-2.5 font-semibold">Section / option</th>
              <th className="px-4 py-2.5 font-semibold">Niveau saisi à la création</th>
              <th className="px-4 py-2.5 font-semibold">Niveau RDC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.map((row) => {
              const value = row.classId in drafts ? drafts[row.classId] : row.educationLevelId
              const changed = row.classId in drafts && drafts[row.classId] !== row.educationLevelId
              return (
                <tr key={row.classId} className={cn(changed && 'bg-amber-50/60')}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-zinc-900">{row.className}</p>
                    {row.academicYear && <p className="text-xs text-zinc-500">{row.academicYear}</p>}
                  </td>
                  <td className="px-4 py-2.5 text-zinc-700">
                    {row.sectionName}
                    <span className="text-zinc-400"> · </span>
                    {row.optionName}
                  </td>
                  <td className="px-4 py-2.5 text-zinc-500">{row.freeLevel}</td>
                  <td className="px-4 py-2.5">
                    {canManage ? (
                      <select
                        aria-label={`Niveau RDC de ${row.className}`}
                        value={value ?? ''}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [row.classId]: e.target.value === '' ? null : Number(e.target.value),
                          }))
                        }
                        className={cn(
                          'h-9 w-full min-w-[14rem] rounded-lg border px-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40',
                          value === null ? 'border-amber-300 text-zinc-500' : 'border-zinc-300 text-zinc-900',
                        )}
                      >
                        <option value="">— Non rattachée —</option>
                        {groups.map((group) => (
                          <optgroup key={group.cycleId} label={group.cycleLabel}>
                            {group.options.map((option) => (
                              <option key={option.id} value={option.id}>
                                {group.cycleLabel} — {option.label}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    ) : row.educationLevelLabel ? (
                      <span className="text-zinc-900">
                        {row.cycleLabel} — {row.educationLevelLabel}
                      </span>
                    ) : (
                      <span className="text-amber-700">Non rattachée</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
