import type { CategoryApplyResult, CategoryChangePreview, CategoryRef } from './types'

export const MIN_REASON_LENGTH = 3
export const MAX_REASON_LENGTH = 500
/** Plafond serveur d'un lot (MAX_BULK_STUDENTS). */
export const MAX_BATCH = 100

export function categoryLabel(c: Pick<CategoryRef, 'name' | 'abbreviation'> | null | undefined): string {
  if (!c) return '—'
  return c.abbreviation && c.abbreviation !== c.name ? `${c.name} (${c.abbreviation})` : c.name
}

export type ApplyState = {
  disabled: boolean
  /** Raison affichée sous le bouton quand il est désactivé. */
  hint: string | null
  reasonRequired: boolean
  label: string
}

/**
 * Bouton « Appliquer » de l'aperçu : jamais actif sans aperçu à jour, pendant un envoi, ou sans
 * motif quand une baisse de frais part en validation Admin.
 */
export function applyState(input: {
  preview: CategoryChangePreview | null
  previewStale: boolean
  reason: string
  submitting: boolean
}): ApplyState {
  const { preview, previewStale, reason, submitting } = input
  const reasonRequired = (preview?.summary.requiresApproval ?? 0) > 0
  const base = { reasonRequired }
  if (submitting) return { ...base, disabled: true, hint: null, label: 'Enregistrement…' }
  if (!preview || previewStale) return { ...base, disabled: true, hint: 'Calcul de l’aperçu en cours…', label: 'Appliquer' }

  const s = preview.summary
  const actionable = s.students - s.errors
  if (actionable <= 0) return { ...base, disabled: true, hint: 'Aucun élève ne peut être traité.', label: 'Appliquer' }
  const trimmed = reason.trim()
  if (reasonRequired && trimmed.length < MIN_REASON_LENGTH) {
    return { ...base, disabled: true, hint: 'Motif obligatoire : une baisse de frais sera soumise à un Admin.', label: 'Appliquer' }
  }

  const direct = actionable - s.requiresApproval
  const parts: string[] = []
  if (direct > 0) parts.push(`Appliquer à ${direct} élève${direct > 1 ? 's' : ''}`)
  if (s.requiresApproval > 0) parts.push(`soumettre ${s.requiresApproval} à l’Admin`)
  const label = parts.join(' et ')
  return { ...base, disabled: false, hint: null, label: label.charAt(0).toUpperCase() + label.slice(1) }
}

/** Compte rendu d'un lot, en une phrase. `tone` = gravité du toast. */
export function summarizeApplyResult(result: CategoryApplyResult): { tone: 'success' | 'warning'; title: string; message: string } {
  const parts: string[] = []
  if (result.applied) parts.push(`${result.applied} changé${result.applied > 1 ? 's' : ''}`)
  if (result.confirmed) parts.push(`${result.confirmed} confirmé${result.confirmed > 1 ? 's' : ''}`)
  if (result.pending) parts.push(`${result.pending} en attente de validation Admin`)
  if (result.failed) parts.push(`${result.failed} en échec`)
  const message = parts.join(' · ') || 'Aucun changement.'
  if (result.failed > 0) {
    const first = result.results.find((r) => r.outcome === 'failed')?.message
    return { tone: 'warning', title: 'Traitement partiel', message: first ? `${message} — ${first}` : message }
  }
  return { tone: 'success', title: 'Catégories enregistrées', message }
}

/** Écart signé lisible : « +120 », « −80 », « 0 ». */
export function signedDelta(delta: number, format: (n: number) => string): string {
  if (delta === 0) return format(0)
  return `${delta > 0 ? '+' : '−'}${format(Math.abs(delta))}`
}
