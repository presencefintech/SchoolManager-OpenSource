/**
 * Affichage de la compensation entre sites (écran Direction, export CSV).
 * Le calcul du solde est fait par le backend ; ici on ne fait que le présenter.
 */

/** Bornes du motif d'annulation, identiques au backend (5 à 500 caractères après trim). */
export const CANCEL_REASON_MIN = 5
export const CANCEL_REASON_MAX = 500

/** En dessous d'un demi-centime, l'écart est un arrondi : on affiche « À jour ». */
const EPSILON = 0.005

export type BalanceStatus =
  | { kind: 'due'; amount: number }
  | { kind: 'clear'; amount: 0 }
  | { kind: 'overpaid'; amount: number }

/**
 * Reste à reverser, à jour ou trop reversé.
 * `balance` peut manquer si l'API n'a pas encore été déployée : on se rabat sur `outstanding`.
 */
export function balanceStatus(p: { balance?: number | null; outstanding: number }): BalanceStatus {
  const balance =
    typeof p.balance === 'number' && Number.isFinite(p.balance) ? p.balance : p.outstanding
  if (balance >= EPSILON) return { kind: 'due', amount: Math.max(p.outstanding, balance) }
  if (balance <= -EPSILON) return { kind: 'overpaid', amount: Math.abs(balance) }
  return { kind: 'clear', amount: 0 }
}

/** Seul un reversement réglé et pas encore annulé peut être annulé. */
export function canCancelSettlement(s: { status: string; cancelledAt?: string | null }): boolean {
  return s.status === 'SETTLED' && !s.cancelledAt
}

/** Message d'erreur à afficher, ou `null` si le motif est acceptable. */
export function validateCancelReason(raw: string): string | null {
  const reason = raw.trim()
  if (reason.length === 0) return 'Indiquez le motif de l’annulation.'
  if (reason.length < CANCEL_REASON_MIN) {
    return `Le motif doit faire au moins ${CANCEL_REASON_MIN} caractères.`
  }
  if (reason.length > CANCEL_REASON_MAX) {
    return `Le motif ne doit pas dépasser ${CANCEL_REASON_MAX} caractères.`
  }
  return null
}

/** Une position = un couple de sites ET une devise. */
export function clearingPositionKey(p: {
  fromSchoolId: number
  toSchoolId: number
  currency: string
}): string {
  return `${p.fromSchoolId}:${p.toSchoolId}:${p.currency}`
}

type CsvTotals = { outstanding: number; grossCollected: number; settledAmount: number }

export type ClearingCsvInput = {
  currency: string
  positions: Array<{
    fromSchoolName: string
    toSchoolName: string
    grossCollected: number
    settledAmount: number
    settledToDate?: number
    balance?: number
    outstanding: number
    currency: string
    paymentCount: number
  }>
  totals: CsvTotals
  totalsByCurrency?: Record<string, CsvTotals>
}

function csvCell(value: string | number | undefined): string {
  if (value === undefined) return ''
  return String(value).replace(/[;\r\n]+/g, ',')
}

/** Lignes du CSV comptable ; les totaux sont donnés par devise, jamais additionnés entre devises. */
export function buildClearingCsvLines(input: ClearingCsvInput): string[] {
  const header = [
    'from',
    'to',
    'gross',
    'settled',
    'settled_to_date',
    'balance',
    'outstanding',
    'currency',
    'payments',
  ].join(';')

  const rows = input.positions.map((p) =>
    [
      p.fromSchoolName,
      p.toSchoolName,
      p.grossCollected,
      p.settledAmount,
      p.settledToDate,
      p.balance,
      p.outstanding,
      p.currency,
      p.paymentCount,
    ]
      .map(csvCell)
      .join(';'),
  )

  const byCurrency: Array<[string, CsvTotals]> =
    input.totalsByCurrency && Object.keys(input.totalsByCurrency).length > 0
      ? Object.entries(input.totalsByCurrency)
      : [[input.currency, input.totals]]

  const totals = byCurrency.flatMap(([code, t]) => [
    ['TOTAL_GROSS', t.grossCollected, code].map(csvCell).join(';'),
    ['TOTAL_SETTLED', t.settledAmount, code].map(csvCell).join(';'),
    ['TOTAL_OUTSTANDING', t.outstanding, code].map(csvCell).join(';'),
  ])

  return [header, ...rows, '', ...totals]
}

export type CurrencyTotal = { currency: string; amount: number; count: number }

/**
 * Additionne des montants devise par devise (jamais une devise avec une autre).
 * Lignes à zéro ignorées ; ordre : premier rencontré d'abord.
 */
export function sumByCurrency(
  items: Array<{ amount: number; count: number; currency: string }>,
): CurrencyTotal[] {
  const byCurrency = new Map<string, CurrencyTotal>()
  for (const item of items) {
    if (!(item.amount > 0) && !(item.count > 0)) continue
    const currency = String(item.currency || 'USD').toUpperCase()
    const acc = byCurrency.get(currency) ?? { currency, amount: 0, count: 0 }
    acc.amount += Number(item.amount) || 0
    acc.count += Number(item.count) || 0
    byCurrency.set(currency, acc)
  }
  return [...byCurrency.values()].map((t) => ({
    ...t,
    amount: Math.round((t.amount + Number.EPSILON) * 100) / 100,
  }))
}
