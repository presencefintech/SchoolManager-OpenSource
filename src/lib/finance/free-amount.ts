/**
 * Montant libre au guichet : le serveur répartit la somme sur les échéances de l'élève,
 * de la plus ancienne à la plus récente (POST /finance/payments/allocation-preview puis /process).
 */
import type { FinanceCurrencyCode } from '@/lib/finance/currency'

export type FreeAmountAllocationLine = {
  feeStructureId: number | null
  obligationId: number | null
  monthYear: string | null
  label: string | null
  categoryName: string
  dueDate: string | null
  remainingBefore: number
  amount: number
  partial: boolean
}

export type FreeAmountAllocation = {
  currency: 'USD' | 'CDF'
  total: number
  maxAllocatable: number
  lines: FreeAmountAllocationLine[]
}

/** Corps de /process pour un montant libre : jamais de barème ni de lignes, le serveur les calcule. */
export function buildFreeAmountPayload<T extends { amount: number; feeStructureId?: unknown; fees?: unknown }>(
  base: T,
  amount: number,
  currency: FinanceCurrencyCode,
): Omit<T, 'feeStructureId' | 'fees'> & { allocation: 'OLDEST_FIRST'; amountCurrency: 'USD' | 'CDF' } {
  const rest: Record<string, unknown> = { ...base }
  delete rest.feeStructureId
  delete rest.fees
  return {
    ...rest,
    amount: Number(amount.toFixed(2)),
    allocation: 'OLDEST_FIRST',
    amountCurrency: currency === 'CDF' ? 'CDF' : 'USD',
  } as Omit<T, 'feeStructureId' | 'fees'> & { allocation: 'OLDEST_FIRST'; amountCurrency: 'USD' | 'CDF' }
}

function formatAmount(amount: number, currency: 'USD' | 'CDF'): string {
  return currency === 'CDF'
    ? `${amount.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} FC`
    : `${amount.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
}

/** « sept. 2026 : 50 000 FC (solde) » — une ligne par échéance touchée. */
export function describeAllocation(a: FreeAmountAllocation): string[] {
  return a.lines.map(
    (l) => `${l.label || l.categoryName} : ${formatAmount(l.amount, a.currency)} (${l.partial ? 'partiel' : 'solde'})`,
  )
}
