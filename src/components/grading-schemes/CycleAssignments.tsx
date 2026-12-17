'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { getApiErrorMessage } from '@/lib/api/client'
import { useAssignGradingScheme } from '@/lib/hooks/admin/grading-schemes'
import { assignmentsByCycle } from '@/lib/grading-schemes/grading-schemes.utils'
import type { EducationCycle } from '@/types/education-levels'
import type { GradingScheme, GradingScope } from '@/types/grading-schemes'
import type { Notify } from './StatusToast'

type Props = {
  scope: GradingScope
  cycles: EducationCycle[]
  /** Structures de l'année (ou nationales). */
  schemes: GradingScheme[]
  academicYear?: string
  canManage: boolean
  notify: Notify
}

/** Choix de la structure de chaque cycle, enregistré à chaque changement. */
export function CycleAssignments({ scope, cycles, schemes, academicYear, canManage, notify }: Props) {
  const assign = useAssignGradingScheme(scope)
  const [pendingCycle, setPendingCycle] = useState<number | null>(null)
  const current = assignmentsByCycle(schemes)
  const choices = schemes.filter((scheme) => scheme.isActive)
  const activeCycles = cycles.filter((cycle) => cycle.isActive)

  async function choose(cycle: EducationCycle, value: string) {
    setPendingCycle(cycle.id)
    try {
      await assign.mutateAsync({
        ...(academicYear ? { academicYear } : {}),
        cycleId: cycle.id,
        schemeId: value ? Number(value) : null,
      })
      notify(value ? `Structure choisie pour « ${cycle.label} ».` : `Structure retirée pour « ${cycle.label} ».`)
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
    } finally {
      setPendingCycle(null)
    }
  }

  if (activeCycles.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-5 text-sm text-zinc-500">
        Aucun cycle actif. Les cycles se gèrent dans « Niveaux RDC ».
      </p>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
          <tr>
            <th className="px-4 py-2 font-medium">Cycle</th>
            <th className="px-4 py-2 font-medium">Structure de l’année</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {activeCycles.map((cycle) => {
            const selected = current.get(cycle.id)
            const busy = pendingCycle === cycle.id
            return (
              <tr key={cycle.id}>
                <td className="px-4 py-2.5 font-medium text-zinc-900">{cycle.label}</td>
                <td className="px-4 py-2">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Structure du cycle ${cycle.label}`}
                      className="h-9 w-full max-w-sm rounded-lg border border-zinc-300 bg-white px-2 text-sm disabled:bg-zinc-50"
                      value={selected ?? ''}
                      disabled={!canManage || assign.isPending}
                      onChange={(e) => void choose(cycle, e.target.value)}
                    >
                      <option value="">— Aucune —</option>
                      {choices.map((scheme) => (
                        <option key={scheme.id} value={scheme.id}>
                          {scheme.label}
                        </option>
                      ))}
                    </select>
                    {busy && <Loader2 size={15} className="animate-spin text-zinc-400" aria-label="Enregistrement" />}
                    {!busy && selected === undefined && (
                      <span className="text-xs font-medium text-amber-700">à choisir</span>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
