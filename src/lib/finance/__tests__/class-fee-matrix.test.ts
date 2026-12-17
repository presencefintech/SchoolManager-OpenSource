import { classTotals, draftFromRow, feeKindLabel, pricesFromDraft } from '@/lib/finance/class-fee-matrix'
import type { ClassFeeMatrixRow } from '@/types/finance'

const categories = [
  { id: 1, code: 'STANDARD', name: 'Ancien', isSystem: true },
  { id: 2, code: 'NOUVEAU', name: 'nouveau', isSystem: false },
]

function row(p: Partial<ClassFeeMatrixRow> & Pick<ClassFeeMatrixRow, 'feeName' | 'prices'>): ClassFeeMatrixRow {
  return {
    feeKey: p.feeName.toLowerCase(),
    kind: 'UNIQUE',
    lineCount: 1,
    scope: { type: 'CLASS', id: 106, label: '7ème EB GEN', sectionName: 'SECONDAIRE' },
    currency: 'USD',
    firstDueDate: '2026-09-30',
    lastDueDate: '2026-09-30',
    editable: true,
    ...p,
  }
}

const fonctionnement = row({
  feeName: 'Frais de Fonctionnement',
  prices: [
    { categoryId: 1, code: 'STANDARD', name: 'Ancien', isStandard: true, ownPrice: true, amountPerLine: 40, yearTotal: 40 },
    { categoryId: 2, code: 'NOUVEAU', name: 'nouveau', isStandard: false, ownPrice: true, amountPerLine: 50, yearTotal: 50 },
  ],
})
const scolaire = row({
  feeName: 'Frais Scolaire',
  kind: 'MENSUEL',
  lineCount: 10,
  prices: [
    { categoryId: 1, code: 'STANDARD', name: 'Ancien', isStandard: true, ownPrice: true, amountPerLine: 85, yearTotal: 850 },
    { categoryId: 2, code: 'NOUVEAU', name: 'nouveau', isStandard: false, ownPrice: false, amountPerLine: 85, yearTotal: 850 },
  ],
})

describe('class-fee-matrix', () => {
  it('libellé du type d’échéancier', () => {
    expect(feeKindLabel(fonctionnement)).toBe('Unique')
    expect(feeKindLabel(scolaire)).toBe('Mensuel · 10 mois')
    expect(feeKindLabel({ kind: 'TRANCHES', lineCount: 3 })).toBe('3 tranches')
  })

  it('total de l’année par classe : 7ème EB GEN Ancien 890, Nouveau 900', () => {
    expect(classTotals([fonctionnement, scolaire], categories)).toEqual([
      { classId: 106, label: '7ème EB GEN', sectionName: 'SECONDAIRE', totals: { 1: 890, 2: 900 }, fees: 2 },
    ])
  })

  it('brouillon : prix actuels ; vide pour une catégorie qui paie le prix Standard', () => {
    expect(draftFromRow(fonctionnement)).toEqual({ 1: '40', 2: '50' })
    expect(draftFromRow(scolaire)).toEqual({ 1: '85', 2: '' })
  })

  it('enregistrement : virgule acceptée ; vide = prix Standard ; Standard obligatoire', () => {
    expect(pricesFromDraft(fonctionnement, { 1: '40', 2: '52,5' })).toEqual({
      prices: [
        { categoryId: 1, amount: 40 },
        { categoryId: 2, amount: 52.5 },
      ],
    })
    expect(pricesFromDraft(fonctionnement, { 1: '40', 2: '' })).toEqual({
      prices: [
        { categoryId: 1, amount: 40 },
        { categoryId: 2, amount: null },
      ],
    })
    expect(pricesFromDraft(fonctionnement, { 1: '', 2: '50' })).toEqual({ error: 'Le prix Ancien est obligatoire.' })
    expect(pricesFromDraft(fonctionnement, { 1: '40', 2: 'abc' })).toMatchObject({ error: expect.stringContaining('nouveau') })
  })
})
