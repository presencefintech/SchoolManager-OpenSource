'use client'

import { useQuery } from '@tanstack/react-query'
import { getApiErrorMessage } from '@/lib/api/client'
import { GRADE_ENTRY_SOURCE_LABELS } from '@/lib/grades/locked-override'
import { formatHistoryDate, formatHistoryValue, roleLabel } from '@/lib/grades/history.utils'
import type { GradeHistory, GradeHistoryQuery } from '@/types/grade-history'

type Props = {
  query: GradeHistoryQuery
  studentLabel: string
  load: (q: GradeHistoryQuery) => Promise<GradeHistory>
  onClose: () => void
}

/** Historique d'une case : qui, quand, par quel canal, avant → après, motif, dérogation. */
export function GradeHistoryDialog({ query, studentLabel, load, onClose }: Props) {
  const history = useQuery({
    queryKey: ['grade-history', query.evaluationId, query.studentId],
    queryFn: () => load(query),
    staleTime: 0,
  })
  const h = history.data

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Historique de la note"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="w-full max-w-lg max-h-[80vh] overflow-auto rounded-xl bg-white p-5 shadow-xl dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-slate-50">Historique de la note</h2>
            <p className="text-sm text-zinc-600 dark:text-slate-300">
              {studentLabel}
              {h ? ` — ${h.evaluationTitle} (/${String(h.maxScore).replace('.', ',')})` : ''}
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Fermer
          </button>
        </div>

        {history.isLoading && <p className="mt-4 text-sm text-zinc-500">Chargement…</p>}
        {history.isError && <p className="mt-4 text-sm text-red-600">{getApiErrorMessage(history.error)}</p>}

        {h && (
          <>
            <p className="mt-3 text-sm">
              Note actuelle : <strong className="tabular-nums">{formatHistoryValue(h.current)}</strong>
            </p>
            {h.untrackedOrigin && (
              <p className="mt-2 rounded-md bg-zinc-100 px-2 py-1.5 text-xs text-zinc-600 dark:bg-slate-800 dark:text-slate-300">
                Cette note a été saisie avant le suivi des premières saisies : sa création n’apparaît pas ci-dessous.
              </p>
            )}
            {h.entries.length === 0 && !h.untrackedOrigin && (
              <p className="mt-3 text-sm text-zinc-500">Aucune saisie pour cette case.</p>
            )}
            <ol className="mt-3 space-y-2">
              {[...h.entries].reverse().map((e, i) => (
                <li
                  key={`${e.at}-${i}`}
                  className={
                    e.lockedOverride
                      ? 'rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-sm dark:border-amber-700 dark:bg-amber-950/40'
                      : 'rounded-lg border border-zinc-200 p-2.5 text-sm dark:border-slate-700'
                  }
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-slate-50">
                      {e.kind === 'CREATE'
                        ? `Saisie : ${formatHistoryValue(e.to)}`
                        : `${formatHistoryValue(e.from)} → ${formatHistoryValue(e.to)}`}
                    </span>
                    <span className="text-xs text-zinc-500">{formatHistoryDate(e.at)}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-600 dark:text-slate-300">
                    {e.author.name ?? 'Compte sans nom'} ({roleLabel(e.author.role)}) · {GRADE_ENTRY_SOURCE_LABELS[e.source] ?? e.source}
                  </div>
                  {e.lockedOverride && (
                    <div className="mt-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                      Dérogation : période verrouillée
                    </div>
                  )}
                  {e.reason && <div className="mt-1 text-xs italic text-zinc-700 dark:text-slate-200">Motif : {e.reason}</div>}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  )
}
