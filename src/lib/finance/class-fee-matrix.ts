import type { ClassFeeMatrixCategory, ClassFeeMatrixRow } from '@/types/finance'

/** Libellé du type d'échéancier : « Unique », « Mensuel · 10 mois », « 3 tranches ». */
export function feeKindLabel(row: Pick<ClassFeeMatrixRow, 'kind' | 'lineCount'>): string {
  if (row.kind === 'UNIQUE') return 'Unique'
  if (row.kind === 'MENSUEL') return `Mensuel · ${row.lineCount} mois`
  return `${row.lineCount} tranches`
}

export type ClassTotal = {
  classId: number | null
  label: string
  sectionName: string | null
  /** Total de l'année par catégorie d'élève (id → montant), tous frais confondus. */
  totals: Record<number, number>
  fees: number
}

/** Total de l'année par classe et par catégorie d'élève, tous frais confondus. */
export function classTotals(rows: ClassFeeMatrixRow[], categories: ClassFeeMatrixCategory[]): ClassTotal[] {
  const byClass = new Map<string, ClassTotal>()
  for (const row of rows) {
    const key = `${row.scope.type}:${row.scope.id ?? ''}`
    const current =
      byClass.get(key) ??
      ({
        classId: row.scope.type === 'CLASS' ? row.scope.id : null,
        label: row.scope.label,
        sectionName: row.scope.sectionName,
        totals: Object.fromEntries(categories.map((c) => [c.id, 0])),
        fees: 0,
      } satisfies ClassTotal)
    for (const p of row.prices) {
      current.totals[p.categoryId] = Math.round(((current.totals[p.categoryId] ?? 0) + p.yearTotal) * 100) / 100
    }
    current.fees += 1
    byClass.set(key, current)
  }
  return [...byClass.values()]
}

export type PriceDraft = Record<number, string>

/** Brouillon d'édition : prix par échéance actuels ; vide pour une catégorie sans prix propre. */
export function draftFromRow(row: ClassFeeMatrixRow): PriceDraft {
  return Object.fromEntries(
    row.prices.map((p) => [p.categoryId, p.ownPrice && p.amountPerLine != null ? String(p.amountPerLine) : '']),
  )
}

const isAmount = (raw: string) => {
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) && n > 0 && Math.round(n * 100) === n * 100
}

/** Prix à envoyer (null = paie le prix Standard), ou message d'erreur. */
export function pricesFromDraft(
  row: ClassFeeMatrixRow,
  draft: PriceDraft,
): { prices: Array<{ categoryId: number; amount: number | null }> } | { error: string } {
  const prices: Array<{ categoryId: number; amount: number | null }> = []
  for (const p of row.prices) {
    const raw = (draft[p.categoryId] ?? '').trim()
    if (!raw) {
      if (p.isStandard) return { error: `Le prix ${p.name} est obligatoire.` }
      prices.push({ categoryId: p.categoryId, amount: null })
      continue
    }
    if (!isAmount(raw)) return { error: `Prix ${p.name} invalide (montant positif, 2 décimales au plus).` }
    prices.push({ categoryId: p.categoryId, amount: Number(raw.replace(',', '.')) })
  }
  return { prices }
}
