import { applyState, categoryLabel, signedDelta, summarizeApplyResult } from '../review-logic'
import type { CategoryChangePreview } from '../types'

const N = { id: 2, code: 'NOUVEAU', name: 'Nouveau', abbreviation: 'N' }

function preview(summary: Partial<CategoryChangePreview['summary']>): CategoryChangePreview {
  return {
    sessionId: 7,
    currency: 'USD',
    toCategory: N,
    items: [],
    summary: {
      students: 3,
      unchanged: 0,
      totalBefore: 0,
      totalAfter: 0,
      delta: 0,
      lowering: 0,
      requiresApproval: 0,
      overpayment: 0,
      errors: 0,
      ...summary,
    },
  }
}

describe('applyState (bouton « Appliquer » de l’aperçu)', () => {
  it('désactivé sans aperçu, aperçu périmé ou pendant l’envoi', () => {
    expect(applyState({ preview: null, previewStale: false, reason: '', submitting: false }).disabled).toBe(true)
    expect(applyState({ preview: preview({}), previewStale: true, reason: '', submitting: false }).disabled).toBe(true)
    const sending = applyState({ preview: preview({}), previewStale: false, reason: '', submitting: true })
    expect(sending).toMatchObject({ disabled: true, label: 'Enregistrement…' })
  })

  it('hausse ou égalité : applicable directement, sans motif', () => {
    const s = applyState({ preview: preview({ students: 3 }), previewStale: false, reason: '', submitting: false })
    expect(s).toMatchObject({ disabled: false, reasonRequired: false, label: 'Appliquer à 3 élèves' })
  })

  it('baisse hors Admin : motif obligatoire d’au moins 3 caractères', () => {
    const p = preview({ students: 3, lowering: 1, requiresApproval: 1 })
    expect(applyState({ preview: p, previewStale: false, reason: ' ok ', submitting: false })).toMatchObject({
      disabled: true,
      reasonRequired: true,
    })
    expect(applyState({ preview: p, previewStale: false, reason: 'Fils d’enseignant', submitting: false })).toMatchObject({
      disabled: false,
      label: 'Appliquer à 2 élèves et soumettre 1 à l’Admin',
    })
  })

  it('tout en erreur : rien à appliquer', () => {
    const s = applyState({ preview: preview({ students: 2, errors: 2 }), previewStale: false, reason: '', submitting: false })
    expect(s).toMatchObject({ disabled: true, hint: 'Aucun élève ne peut être traité.' })
  })

  it('libellé au singulier pour un seul envoi en validation', () => {
    const s = applyState({ preview: preview({ students: 1, requiresApproval: 1 }), previewStale: false, reason: 'motif', submitting: false })
    expect(s.label).toBe('Soumettre 1 à l’Admin')
  })
})

describe('summarizeApplyResult', () => {
  it('succès complet', () => {
    expect(
      summarizeApplyResult({ applied: 2, confirmed: 1, pending: 1, failed: 0, results: [], summary: preview({}).summary }),
    ).toEqual({ tone: 'success', title: 'Catégories enregistrées', message: '2 changés · 1 confirmé · 1 en attente de validation Admin' })
  })

  it('échec partiel : avertissement avec la première cause', () => {
    const r = summarizeApplyResult({
      applied: 1,
      confirmed: 0,
      pending: 0,
      failed: 1,
      results: [{ studentId: 9, outcome: 'failed', message: 'Élève introuvable dans cet établissement.' }],
      summary: preview({}).summary,
    })
    expect(r.tone).toBe('warning')
    expect(r.message).toBe('1 changé · 1 en échec — Élève introuvable dans cet établissement.')
  })
})

describe('affichage', () => {
  it('libellé de catégorie avec abréviation', () => {
    expect(categoryLabel(N)).toBe('Nouveau (N)')
    expect(categoryLabel({ name: 'A.E.E', abbreviation: 'A.E.E' })).toBe('A.E.E')
    expect(categoryLabel(null)).toBe('—')
  })

  it('écart signé', () => {
    const fmt = (n: number) => `${n} $`
    expect(signedDelta(120, fmt)).toBe('+120 $')
    expect(signedDelta(-80, fmt)).toBe('−80 $')
    expect(signedDelta(0, fmt)).toBe('0 $')
  })
})
