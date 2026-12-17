'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, Flag, Loader2, RotateCcw, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { useAddRdcHolidays, useRdcHolidays } from '@/lib/hooks/use-admin'
import { shortDate } from '@/lib/admin/school-calendar/calendar.utils'
import type { RdcHolidayProposal } from '@/types/school-calendar'

/**
 * Jours fériés RDC proposés pour une année civile.
 * L'école coche ceux qu'elle applique : rien n'est ajouté sans elle.
 */
export function RdcHolidaysModal({
  years,
  onClose,
  onAdded,
}: {
  /** Années civiles couvertes par l'année scolaire affichée (ex. 2026 et 2027). */
  years: [number, number]
  onClose: () => void
  onAdded: (message: string) => void
}) {
  const [year, setYear] = useState(years[1])
  const { data, isLoading, isError, error, refetch } = useRdcHolidays(year, true)
  // Référence stable : un `= []` par défaut relancerait l'effet ci-dessous à chaque rendu.
  const proposals = useMemo(() => data ?? [], [data])
  const addHolidays = useAddRdcHolidays()
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Nouvelle année ou nouvelle liste : on coche par défaut les jours de semaine pas encore ajoutés.
  useEffect(() => {
    setPicked(new Set(proposals.filter((p) => !p.added && !p.removed && !p.onWeekend).map((p) => p.code)))
    setSubmitError(null)
  }, [proposals])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !addHolidays.isPending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [addHolidays.isPending, onClose])

  const addable = useMemo(() => proposals.filter((p) => !p.added), [proposals])
  const count = picked.size

  function toggle(p: RdcHolidayProposal) {
    if (p.added) return
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(p.code)) next.delete(p.code)
      else next.add(p.code)
      return next
    })
  }

  async function submit() {
    if (count === 0 || addHolidays.isPending) return
    setSubmitError(null)
    try {
      const result = await addHolidays.mutateAsync({ year, codes: [...picked] })
      onAdded(
        result.added === 0
          ? 'Ces jours fériés étaient déjà au calendrier.'
          : `${result.added} jour${result.added > 1 ? 's' : ''} férié${result.added > 1 ? 's' : ''} ${year} ajouté${result.added > 1 ? 's' : ''}`,
      )
    } catch (err) {
      setSubmitError(getApiErrorMessage(err))
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rdc-holidays-title"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col ring-1 ring-zinc-200/80"
      >
        <div className="flex items-start justify-between gap-3 px-6 py-5 border-b border-zinc-100 bg-gradient-to-r from-zinc-50 to-white">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700/80">
              Calendrier scolaire
            </p>
            <h2 id="rdc-holidays-title" className="text-lg font-semibold text-zinc-900 mt-0.5 flex items-center gap-2">
              <Flag size={17} className="text-rose-500" />
              Jours fériés RDC
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={addHolidays.isPending}
            className="p-2 rounded-xl hover:bg-zinc-100 text-zinc-400 transition-colors disabled:opacity-40"
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 ring-1 ring-amber-200 px-3.5 py-3 text-xs text-amber-950">
            <AlertTriangle size={15} className="text-amber-600 mt-0.5 flex-shrink-0" />
            <p className="leading-relaxed">
              Liste proposée, à vérifier avec les textes officiels de l’année : une ordonnance peut
              ajouter ou déplacer un jour férié. Cochez seulement ceux que votre école applique.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-zinc-100 p-1" role="tablist" aria-label="Année">
            {years.map((y) => (
              <button
                key={y}
                type="button"
                role="tab"
                aria-selected={year === y}
                onClick={() => setYear(y)}
                className={cn(
                  'px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors',
                  year === y ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700',
                )}
              >
                {y}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="space-y-2" aria-busy="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-12 rounded-xl bg-zinc-100 animate-pulse" />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-xl bg-rose-50 ring-1 ring-rose-200 px-4 py-3 text-sm text-rose-800">
              <p>{getApiErrorMessage(error)}</p>
              <button type="button" onClick={() => refetch()} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold underline">
                <RotateCcw size={12} /> Réessayer
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100 rounded-xl ring-1 ring-zinc-200 overflow-hidden">
              {proposals.map((p) => {
                const checked = p.added || picked.has(p.code)
                return (
                  <li key={p.code}>
                    <label
                      className={cn(
                        'flex items-center gap-3 px-4 py-3 transition-colors',
                        p.added ? 'bg-zinc-50 cursor-default' : 'cursor-pointer hover:bg-zinc-50',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={p.added}
                        onChange={() => toggle(p)}
                        className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500 disabled:opacity-60"
                      />
                      <span className="w-24 flex-shrink-0 text-xs font-semibold tabular-nums text-zinc-500">
                        {shortDate(p.date)}
                      </span>
                      <span className={cn('flex-1 text-sm', p.added ? 'text-zinc-500' : 'text-zinc-900')}>
                        {p.title}
                      </span>
                      {p.added ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <Check size={12} /> Ajouté
                        </span>
                      ) : p.removed ? (
                        <span className="text-[11px] font-medium text-zinc-500">Retiré par l’école</span>
                      ) : p.onWeekend ? (
                        <span className="text-[11px] font-medium text-zinc-400">Week-end</span>
                      ) : null}
                    </label>
                  </li>
                )
              })}
            </ul>
          )}

          {!isLoading && !isError && addable.length === 0 && proposals.length > 0 && (
            <p className="text-sm text-emerald-800 bg-emerald-50 ring-1 ring-emerald-200 rounded-xl px-3.5 py-2.5">
              Tous les jours fériés {year} sont déjà au calendrier.
            </p>
          )}
          {submitError && (
            <p role="alert" className="text-sm text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3.5 py-2.5">
              {submitError}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-zinc-100 bg-zinc-50/60">
          <p className="text-xs text-zinc-500">
            Les jours tombant un week-end ne changent rien aux cours.
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={count === 0 || addHolidays.isPending}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-colors disabled:opacity-50 flex-shrink-0"
          >
            {addHolidays.isPending && <Loader2 size={15} className="animate-spin" />}
            {count === 0 ? 'Aucun jour coché' : `Ajouter ${count} jour${count > 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  )
}
