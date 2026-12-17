'use client'

import { useState, type FormEvent } from 'react'
import type { EvaluationType } from '@/types/teacher-grades'
import { SHEET_TEXTS as T } from '@/lib/gradebook-sheet/texts'
import { newClientRef, type PendingColumn } from '@/lib/gradebook-sheet/sheet.utils'

type Props = {
  periodKind: 'DAILY_WORK' | 'EXAM'
  suggestedTitle: string
  today: string
  onAdd: (column: PendingColumn) => void
  onClose: () => void
}

const TYPES: EvaluationType[] = ['INTERRO', 'DEVOIR', 'TP', 'EXAMEN']

/** Colonne recopiée du cahier : titre, type, barème, date. Créée sur place, envoyée avec ses notes. */
export function AddColumnDialog({ periodKind, suggestedTitle, today, onAdd, onClose }: Props) {
  const [title, setTitle] = useState(suggestedTitle)
  const [type, setType] = useState<EvaluationType>(periodKind === 'EXAM' ? 'EXAMEN' : 'INTERRO')
  const [maxScore, setMaxScore] = useState('')
  const [date, setDate] = useState(today)
  const [error, setError] = useState<string | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    const max = Number(maxScore.replace(',', '.'))
    if (title.trim().length < 2) return setError(T.columnTitleRequired)
    if (!Number.isFinite(max) || max <= 0 || max > 1000) return setError(T.columnMaxRequired)
    if (!date) return setError(T.columnDateRequired)
    onAdd({ clientRef: newClientRef(), title: title.trim(), type, maxScore: max, evaluatedAt: date })
  }

  const field = 'w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500'
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-column-title"
        onSubmit={submit}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-3"
      >
        <h3 id="add-column-title" className="text-base font-semibold text-zinc-900">
          {T.newColumnTitle}
        </h3>
        <label className="block text-sm text-zinc-700">
          {T.columnTitle}
          <input autoFocus className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm text-zinc-700">
            {T.columnType}
            <select className={field} value={type} onChange={(e) => setType(e.target.value as EvaluationType)}>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {T.types[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-zinc-700">
            {T.columnMax}
            <input className={field} inputMode="decimal" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} />
          </label>
        </div>
        <label className="block text-sm text-zinc-700">
          {T.columnDate}
          <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-lg text-zinc-700 hover:bg-zinc-100">
            {T.cancel}
          </button>
          <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-sky-600 text-white font-medium hover:bg-sky-700">
            {T.create}
          </button>
        </div>
      </form>
    </div>
  )
}
