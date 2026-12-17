'use client'

import { useState } from 'react'
import { AlertTriangle, Link2, Loader2, RefreshCw } from 'lucide-react'
import { useToast } from '@/providers/toast-provider'
import { useUpdateStudentProfileCategory } from '@/lib/hooks/admin/fee-creation'
import { describeAbbreviationIssue } from '@/lib/admin/student-categories/abbreviations'
import { describeCategoryError } from '@/lib/admin/student-categories/errors'
import {
  planMapping,
  rowsLabel,
  suggestCategory,
  type UnknownImportCategory,
} from '@/lib/admin/student-categories/import-unknown'
import { categoryLabel } from '@/lib/admin/student-categories/review-logic'
import type { StudentProfileCategoryItem } from '@/types/finance'

/**
 * Catégories du fichier que l'école ne connaît pas : les lignes sont refusées. On propose de
 * rattacher chaque écriture (« Nvx ») à une catégorie existante en l'ajoutant à ses équivalences,
 * puis l'analyse est relancée. Jamais de création de catégorie ici : elle n'aurait pas de prix.
 */
export function UnknownImportCategories({
  unknown,
  categories,
  canMap,
  reanalyzing,
  onReanalyze,
}: {
  unknown: UnknownImportCategory[]
  categories: StudentProfileCategoryItem[]
  /** false = rôle sans droit sur le référentiel, ou import pour une autre école (super-admin). */
  canMap: boolean
  reanalyzing: boolean
  onReanalyze: () => void
}) {
  const toast = useToast()
  const update = useUpdateStudentProfileCategory()
  const [choice, setChoice] = useState<Record<string, number>>({})
  const [busyValue, setBusyValue] = useState<string | null>(null)
  if (unknown.length === 0) return null

  const totalRows = unknown.reduce((n, u) => n + u.rows.length, 0)
  const matchable = categories.map((c) => ({ ...c, abbreviation: c.abbreviation ?? null, aliases: c.aliases ?? [] }))

  const map = async (u: UnknownImportCategory, targetId: number) => {
    const target = matchable.find((c) => c.id === targetId)
    if (!target || busyValue) return
    const plan = planMapping(matchable, target, u.spellings)
    if (!plan.ok) {
      toast.error('Rattachement impossible', plan.issues.map(describeAbbreviationIssue).join(' '))
      return
    }
    setBusyValue(u.value)
    try {
      await update.mutateAsync({ id: target.id, aliases: plan.aliases })
      toast.success('Écriture reconnue', `« ${u.value} » sera lu comme « ${target.name} ». Analyse relancée.`)
      onReanalyze()
    } catch (err) {
      const view = describeCategoryError(err)
      toast.error(view.title, view.message)
    } finally {
      setBusyValue(null)
    }
  }

  return (
    <section className="rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-xs" aria-labelledby="unknown-categories-title">
      <div className="flex items-start gap-2">
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-red-600" />
        <div className="flex-1">
          <p id="unknown-categories-title" className="text-sm font-semibold text-red-900">
            {unknown.length} catégorie{unknown.length > 1 ? 's' : ''} inconnue{unknown.length > 1 ? 's' : ''} dans le fichier ·{' '}
            {totalRows} ligne{totalRows > 1 ? 's' : ''} refusée{totalRows > 1 ? 's' : ''}
          </p>
          <p className="mt-0.5 text-red-800">
            {canMap
              ? 'Indiquez à quelle catégorie de l’école correspond chaque écriture : elle sera reconnue pour cet import et les suivants.'
              : 'Demandez à la comptabilité ou à un Admin d’ajouter ces écritures (Factures & Frais › Catégories d’élèves), puis relancez l’analyse.'}
          </p>
        </div>
        {!canMap && (
          <button
            type="button"
            onClick={onReanalyze}
            disabled={reanalyzing}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 font-semibold text-red-700 disabled:opacity-40"
          >
            <RefreshCw size={12} className={reanalyzing ? 'animate-spin' : ''} /> Relancer l’analyse
          </button>
        )}
      </div>

      <ul className="mt-3 divide-y divide-red-100 overflow-hidden rounded-lg border border-red-100 bg-white">
        {unknown.map((u) => {
          const suggested = suggestCategory(u.value, matchable)
          const selected = choice[u.value] ?? suggested?.id ?? 0
          const busy = busyValue === u.value
          return (
            <li key={u.value} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm font-semibold text-zinc-900">« {u.spellings.join(' », « ')} »</p>
                <p className="text-zinc-500">
                  {u.rows.length} ligne{u.rows.length > 1 ? 's' : ''} ({rowsLabel(u.rows)})
                  {suggested && !choice[u.value] && <span className="text-emerald-700"> · suggestion : {suggested.name}</span>}
                </p>
              </div>
              {canMap && (
                <div className="flex shrink-0 items-center gap-2">
                  <select
                    value={selected || ''}
                    onChange={(e) => setChoice((prev) => ({ ...prev, [u.value]: Number(e.target.value) }))}
                    disabled={busy || reanalyzing}
                    aria-label={`Catégorie pour « ${u.value} »`}
                    className="rounded-lg border border-zinc-200 bg-white px-2 py-1"
                  >
                    <option value="">Correspond à…</option>
                    {matchable.map((c) => (
                      <option key={c.id} value={c.id}>
                        {categoryLabel(c)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void map(u, selected)}
                    disabled={!selected || busyValue != null || reanalyzing}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1 font-semibold text-white hover:bg-zinc-800 disabled:opacity-40"
                  >
                    {busy ? <Loader2 size={12} className="animate-spin" /> : <Link2 size={12} />} Rattacher
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-zinc-500">
        Une catégorie vraiment nouvelle se crée avec ses prix dans Factures &amp; Frais : créée ici, elle n’aurait aucun tarif.
      </p>
    </section>
  )
}
