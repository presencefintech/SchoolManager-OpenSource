'use client'

import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useClassColumnsResults } from '@/lib/hooks/admin/subject-maxima'

/**
 * État du calcul du bulletin pour la classe : prêt, ou les réglages qui manquent
 * (branche notée sans maxima, épreuve d'examen d'une branche sans examen…).
 * Rien ne s'affiche si la structure de l'année manque (déjà signalé plus haut) ou sans droit de lecture.
 */
export function ColumnsReadiness({ classId }: { classId: number }) {
  const query = useClassColumnsResults(classId, true)
  if (query.isLoading || query.error || !query.data) return null
  const { ready, problems } = query.data

  if (ready) {
    return (
      <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
        <span>Calcul du bulletin possible : chaque branche notée dans cette classe a ses maxima.</span>
      </div>
    )
  }
  return (
    <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 space-y-1.5">
      <p className="flex items-center gap-2 font-medium">
        <AlertTriangle size={16} className="shrink-0" />
        Le bulletin ne peut pas encore être calculé pour cette classe :
      </p>
      <ul className="list-disc pl-8 space-y-0.5">
        {problems.map((p, i) => (
          <li key={`${p.code}-${p.subjectId ?? ''}-${p.evaluationId ?? i}`}>{p.message}</li>
        ))}
      </ul>
    </div>
  )
}
