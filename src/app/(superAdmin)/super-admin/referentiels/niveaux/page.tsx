'use client'

import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { useEducationTree } from '@/lib/hooks/admin/education-levels'
import { EducationReferentialEditor } from '@/components/education-levels/EducationReferentialEditor'

/** Modèle national des niveaux RDC : les écoles le copient puis l'ajustent. */
export default function NationalEducationLevelsPage() {
  const tree = useEducationTree('national')
  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  function notify(text: string, tone: 'ok' | 'error' = 'ok') {
    setToast({ tone, text })
    window.setTimeout(() => setToast(null), 4000)
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Référentiels</p>
          <h1 className="text-2xl font-bold text-zinc-900 mt-1">Niveaux RDC — modèle national</h1>
          <p className="text-sm text-zinc-600 mt-1 max-w-2xl">
            Cycles (Maternelle, Primaire, Éducation de base, Humanités…) et leurs années. Chaque école copie ce
            modèle puis l’ajuste ; une modification ici ne change pas les copies déjà faites.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void tree.refetch()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg ring-1 ring-zinc-200 hover:bg-zinc-50"
        >
          <RefreshCw size={14} className={cn(tree.isFetching && 'animate-spin')} />
          Actualiser
        </button>
      </div>

      {tree.error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {getApiErrorMessage(tree.error)}
        </div>
      ) : tree.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-zinc-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <EducationReferentialEditor scope="national" cycles={tree.data ?? []} canManage notify={notify} />
      )}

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
