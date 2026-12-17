'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowRight, Loader2, ShieldAlert, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatMoney, type FinanceCurrencyCode } from '@/lib/finance/currency'
import { useToast } from '@/providers/toast-provider'
import { useStudentProfileCategories } from '@/lib/hooks/admin/fee-creation'
import { describeCategoryError } from '@/lib/admin/student-categories/errors'
import { useApplyCategoryChange, usePreviewCategoryChange } from '@/lib/admin/student-categories/hooks'
import {
  MAX_REASON_LENGTH,
  applyState,
  categoryLabel,
  signedDelta,
  summarizeApplyResult,
} from '@/lib/admin/student-categories/review-logic'
import type { CategoryChangePreview } from '@/lib/admin/student-categories/types'

/**
 * Changer la catégorie d'un lot d'élèves : choix de la catégorie → aperçu serveur avant / après
 * (aucune écriture) → application. Une baisse de frais hors Admin part en demande de validation.
 */
export function ChangeCategoryDialog({
  studentIds,
  initialCategoryId,
  onClose,
}: {
  studentIds: number[]
  initialCategoryId?: number
  onClose: () => void
}) {
  const toast = useToast()
  const { data: categories = [] } = useStudentProfileCategories()
  const [categoryId, setCategoryId] = useState<number | null>(initialCategoryId ?? null)
  const [reason, setReason] = useState('')
  const [preview, setPreview] = useState<CategoryChangePreview | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const previewMutation = usePreviewCategoryChange()
  const apply = useApplyCategoryChange()
  // Identifiant de la dernière demande d'aperçu : une réponse lente d'un ancien choix est ignorée.
  const requestSeq = useRef(0)
  const submitting = apply.isPending

  const runPreview = (target: number) => {
    const seq = ++requestSeq.current
    setPreview(null)
    setPreviewError(null)
    previewMutation.mutate(
      { studentIds, categoryId: target },
      {
        onSuccess: (data) => {
          if (seq === requestSeq.current) setPreview(data)
        },
        onError: (err) => {
          if (seq === requestSeq.current) setPreviewError(describeCategoryError(err).message)
        },
      },
    )
  }

  useEffect(() => {
    if (categoryId != null) runPreview(categoryId)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relancé seulement au changement de catégorie
  }, [categoryId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, submitting])

  const stale = categoryId == null || previewMutation.isPending || preview?.toCategory.id !== categoryId
  const state = applyState({ preview, previewStale: stale, reason, submitting })
  const currency = (preview?.currency ?? 'USD') as FinanceCurrencyCode
  const money = (n: number) => formatMoney(n, currency)

  const submit = () => {
    if (state.disabled || !preview || categoryId == null) return
    apply.mutate(
      { studentIds, categoryId, reason: state.reasonRequired ? reason.trim() : null },
      {
        onSuccess: (result) => {
          const view = summarizeApplyResult(result)
          if (view.tone === 'warning') toast.warning(view.title, view.message)
          else toast.success(view.title, view.message)
          onClose()
        },
        onError: (err) => {
          const view = describeCategoryError(err)
          toast.error(view.title, view.message)
          if (view.refresh) runPreview(categoryId)
        },
      },
    )
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-category-title"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4">
          <div>
            <h2 id="change-category-title" className="text-base font-semibold text-zinc-900">
              Changer la catégorie {studentIds.length > 1 ? `de ${studentIds.length} élèves` : 'de l’élève'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Rien n’est enregistré avant « Appliquer ». Les paiements déjà reçus ne sont jamais modifiés.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-50 hover:text-zinc-700 disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <label className="block text-xs font-semibold text-zinc-700">
            Nouvelle catégorie
            <select
              value={categoryId ?? ''}
              onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}
              disabled={submitting}
              className="mt-1 block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-normal text-zinc-900 focus:border-zinc-400 focus:outline-none"
            >
              <option value="">Choisir…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {categoryLabel({ name: c.name, abbreviation: c.abbreviation ?? null })}
                </option>
              ))}
            </select>
          </label>

          {categoryId == null ? null : previewMutation.isPending ? (
            <div className="flex items-center gap-2 rounded-xl bg-zinc-50 px-4 py-6 text-sm text-zinc-500">
              <Loader2 size={16} className="animate-spin" /> Calcul des frais avant / après…
            </div>
          ) : previewError ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div className="flex-1">
                {previewError}{' '}
                <button type="button" className="font-semibold underline" onClick={() => runPreview(categoryId)}>
                  Réessayer
                </button>
              </div>
            </div>
          ) : preview ? (
            <>
              <section className="grid gap-2 sm:grid-cols-4" aria-label="Résumé de l’aperçu">
                <Stat label="Élèves" value={String(preview.summary.students)} />
                <Stat label="Total avant" value={money(preview.summary.totalBefore)} />
                <Stat label="Total après" value={money(preview.summary.totalAfter)} />
                <Stat
                  label="Écart"
                  value={signedDelta(preview.summary.delta, money)}
                  tone={preview.summary.delta < 0 ? 'down' : preview.summary.delta > 0 ? 'up' : undefined}
                />
              </section>

              {preview.summary.requiresApproval > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <ShieldAlert size={16} className="mt-0.5 shrink-0" />
                  <p>
                    <strong>{preview.summary.requiresApproval}</strong> changement(s) baissent les frais : ils seront
                    soumis à un Admin, qui validera ou refusera. La catégorie actuelle reste appliquée d’ici là.
                  </p>
                </div>
              )}
              {preview.summary.overpayment > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <p>
                    Trop-perçu de <strong>{money(preview.summary.overpayment)}</strong> après changement : à rembourser
                    ou reporter par la comptabilité.
                  </p>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-zinc-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-zinc-50 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Élève</th>
                      <th className="px-3 py-2 font-semibold">Catégorie</th>
                      <th className="px-3 py-2 text-right font-semibold">Avant</th>
                      <th className="px-3 py-2 text-right font-semibold">Après</th>
                      <th className="px-3 py-2 text-right font-semibold">Écart</th>
                      <th className="px-3 py-2 font-semibold">Effet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {preview.items.map((i) => (
                      <tr key={i.studentId} className={cn(i.error && 'bg-red-50/60')}>
                        <td className="px-3 py-2">
                          <p className="font-medium text-zinc-900">{i.fullName}</p>
                          <p className="text-[11px] text-zinc-500">{[i.className, i.matricule].filter(Boolean).join(' · ') || '—'}</p>
                        </td>
                        <td className="px-3 py-2 text-xs text-zinc-700">
                          <span className="inline-flex items-center gap-1">
                            {categoryLabel(i.fromCategory)} <ArrowRight size={12} className="text-zinc-400" /> {categoryLabel(i.toCategory)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-zinc-600">{money(i.totalBefore)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-zinc-900">{money(i.totalAfter)}</td>
                        <td
                          className={cn(
                            'px-3 py-2 text-right font-semibold tabular-nums',
                            i.delta < 0 ? 'text-amber-700' : i.delta > 0 ? 'text-emerald-700' : 'text-zinc-500',
                          )}
                        >
                          {signedDelta(i.delta, money)}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {i.error ? (
                            <span className="text-red-700">{i.error}</span>
                          ) : i.sameCategory ? (
                            <span className="text-zinc-600">Confirmée</span>
                          ) : i.requiresApproval ? (
                            <span className="font-semibold text-amber-800">Validation Admin</span>
                          ) : (
                            <span className="text-emerald-700">Appliquée</span>
                          )}
                          {i.overpayment > 0 && <span className="block text-red-700">Trop-perçu {money(i.overpayment)}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {state.reasonRequired && (
                <label className="block text-xs font-semibold text-zinc-700">
                  Motif pour l’Admin (obligatoire)
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value.slice(0, MAX_REASON_LENGTH))}
                    disabled={submitting}
                    rows={2}
                    placeholder="Ex. : enfant d’enseignant confirmé par la direction, dossier vérifié le 26/11"
                    className="mt-1 block w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm font-normal text-zinc-900 focus:border-zinc-400 focus:outline-none"
                  />
                </label>
              )}
            </>
          ) : null}
        </div>

        <footer className="flex flex-col gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
          {state.hint && categoryId != null && <p className="flex-1 text-xs text-zinc-500">{state.hint}</p>}
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={state.disabled}
            aria-busy={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            {state.label}
          </button>
        </footer>
      </div>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3 py-2">
      <p className="text-[11px] text-zinc-500">{label}</p>
      <p
        className={cn(
          'mt-0.5 text-base font-bold tabular-nums',
          tone === 'down' ? 'text-amber-700' : tone === 'up' ? 'text-emerald-700' : 'text-zinc-900',
        )}
      >
        {value}
      </p>
    </div>
  )
}
