import { formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import type { AmountByCurrency } from '@/lib/finance/disbursements/types'

/** Les deux devises, dans l'ordre d'affichage. Jamais additionnées. */
export const CURRENCIES = ['USD', 'CDF'] as const

export const countOf = (by: AmountByCurrency | null | undefined) => (by ? by.USD.count + by.CDF.count : 0)

/**
 * Lignes à afficher pour un montant en deux devises : seulement les devises présentes ;
 * « 0 $ » quand il n'y a rien du tout (jamais un total converti).
 */
export function currencyLines(by: AmountByCurrency | null | undefined): string[] {
  if (!by) return []
  const lines = CURRENCIES.filter((c) => by[c].amount !== 0 || by[c].count > 0).map((c) => formatAmount(by[c].amount, c))
  return lines.length ? lines : [formatAmount(0, 'USD')]
}

/** Une ligne : « 10,00 $ · 20 000 FC ». */
export const currencyInline = (by: AmountByCurrency | null | undefined) => currencyLines(by).join(' · ')

/** a − b devise par devise (ex. encaissé local = encaissé − cross-site), jamais négatif. */
export function subtractByCurrency(a: AmountByCurrency, b: AmountByCurrency): AmountByCurrency {
  const sub = (c: 'USD' | 'CDF') => ({
    amount: Math.max(0, Math.round((a[c].amount - b[c].amount) * 100) / 100),
    count: Math.max(0, a[c].count - b[c].count),
  })
  return { USD: sub('USD'), CDF: sub('CDF') }
}

/** Ordre de tri sans mélanger les devises : dollars d'abord, puis francs. */
export const compareByCurrencyDesc = (a: AmountByCurrency | undefined, b: AmountByCurrency | undefined) =>
  (b?.USD.amount ?? 0) - (a?.USD.amount ?? 0) || (b?.CDF.amount ?? 0) - (a?.CDF.amount ?? 0)
