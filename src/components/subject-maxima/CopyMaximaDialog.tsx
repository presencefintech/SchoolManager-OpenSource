'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { getApiErrorMessage } from '@/lib/api/client'
import type { Notify } from '@/components/grading-schemes/StatusToast'
import { useCopyClassMaxima } from '@/lib/hooks/admin/subject-maxima'
import { copyMessage } from '@/lib/subject-maxima/subject-maxima.utils'
import type { ClassMaxima } from '@/types/subject-maxima'

type Props = {
  source: ClassMaxima
  targets: { id: number; name: string }[]
  notify: Notify
  onClose: () => void
}

/** Copie la grille d'une classe vers d'autres classes de la même année (leur grille est remplacée). */
export function CopyMaximaDialog({ source, targets, notify, onClose }: Props) {
  const [selected, setSelected] = useState<number[]>([])
  const copy = useCopyClassMaxima()
  const allSelected = selected.length === targets.length && targets.length > 0

  function toggle(id: number) {
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
  }

  async function run() {
    try {
      const result = await copy.mutateAsync({
        fromClassId: source.classId,
        toClassIds: selected,
        academicYear: source.academicYear,
      })
      notify(copyMessage(result.copiedTo.length, result.rows))
      onClose()
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-maxima-title"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden"
      >
        <div className="p-4 sm:p-6 overflow-y-auto min-h-0 flex-1 space-y-3">
          <h3 id="copy-maxima-title" className="text-base font-semibold text-zinc-900">
            Copier la grille de {source.className}
          </h3>
          <p className="text-sm text-zinc-600">
            Les {source.rows.length} branche(s) et leurs maxima sont copiées pour {source.academicYear}. La grille des
            classes choisies est <strong>remplacée</strong>.
          </p>
          <label className="flex items-center gap-2 text-sm font-medium text-zinc-800">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(e) => setSelected(e.target.checked ? targets.map((t) => t.id) : [])}
              className="h-4 w-4 accent-emerald-600"
            />
            Toutes les classes ({targets.length})
          </label>
          <ul className="max-h-64 overflow-y-auto rounded-lg border border-zinc-100 divide-y divide-zinc-100">
            {targets.map((t) => (
              <li key={t.id}>
                <label className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50">
                  <input
                    type="checkbox"
                    checked={selected.includes(t.id)}
                    onChange={() => toggle(t.id)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  {t.name}
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col-reverse sm:flex-row gap-2 p-4 sm:p-6 pt-0 sm:pt-0 border-t border-zinc-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={copy.isPending}
            className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => void run()}
            disabled={copy.isPending || selected.length === 0}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
          >
            {copy.isPending && <Loader2 size={14} className="animate-spin" />}
            Copier vers {selected.length || '…'} classe(s)
          </button>
        </div>
      </div>
    </div>
  )
}
