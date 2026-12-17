import { describe, expect, it } from '@jest/globals'
import {
  CANCEL_REASON_MAX,
  CANCEL_REASON_MIN,
  balanceStatus,
  canCancelSettlement,
  buildClearingCsvLines,
  clearingPositionKey,
  sumByCurrency,
  validateCancelReason,
} from '../clearing-display'

describe('balanceStatus', () => {
  it('distingue reste à reverser, à jour et trop reversé', () => {
    expect(balanceStatus({ balance: 120, outstanding: 120 })).toEqual({
      kind: 'due',
      amount: 120,
    })
    expect(balanceStatus({ balance: 0, outstanding: 0 })).toEqual({ kind: 'clear', amount: 0 })
    expect(balanceStatus({ balance: -35.5, outstanding: 0 })).toEqual({
      kind: 'overpaid',
      amount: 35.5,
    })
  })

  it('traite un écart d’arrondi comme à jour', () => {
    expect(balanceStatus({ balance: -0.004, outstanding: 0 }).kind).toBe('clear')
    expect(balanceStatus({ balance: 0.004, outstanding: 0 }).kind).toBe('clear')
  })

  it('reste lisible si l’API ne renvoie pas encore balance', () => {
    expect(balanceStatus({ outstanding: 80 })).toEqual({ kind: 'due', amount: 80 })
    expect(balanceStatus({ outstanding: 0 })).toEqual({ kind: 'clear', amount: 0 })
  })
})

describe('canCancelSettlement', () => {
  it('n’autorise l’annulation que d’un reversement réglé', () => {
    expect(canCancelSettlement({ status: 'SETTLED', cancelledAt: null })).toBe(true)
    expect(canCancelSettlement({ status: 'CANCELLED', cancelledAt: '2026-11-08T10:00:00Z' })).toBe(
      false,
    )
    expect(canCancelSettlement({ status: 'PENDING', cancelledAt: null })).toBe(false)
  })

  it('refuse si une date d’annulation existe malgré le statut', () => {
    expect(canCancelSettlement({ status: 'SETTLED', cancelledAt: '2026-11-08T10:00:00Z' })).toBe(
      false,
    )
  })
})

describe('validateCancelReason', () => {
  it('exige un motif d’au moins 5 caractères, espaces exclus aux bords', () => {
    expect(validateCancelReason('')).toMatch(/motif/i)
    expect(validateCancelReason('  abc  ')).toMatch(new RegExp(String(CANCEL_REASON_MIN)))
    expect(validateCancelReason('Doublon')).toBeNull()
    expect(validateCancelReason('  12345  ')).toBeNull()
  })

  it('refuse un motif trop long', () => {
    expect(validateCancelReason('x'.repeat(CANCEL_REASON_MAX))).toBeNull()
    expect(validateCancelReason('x'.repeat(CANCEL_REASON_MAX + 1))).toMatch(
      new RegExp(String(CANCEL_REASON_MAX)),
    )
  })
})

describe('clearingPositionKey', () => {
  it('sépare deux devises du même couple de sites', () => {
    const usd = clearingPositionKey({ fromSchoolId: 1, toSchoolId: 2, currency: 'USD' })
    const cdf = clearingPositionKey({ fromSchoolId: 1, toSchoolId: 2, currency: 'CDF' })
    expect(usd).not.toBe(cdf)
  })
})

describe('buildClearingCsvLines', () => {
  const totals = (outstanding: number) => ({
    grossCollected: outstanding,
    settledAmount: 0,
    collectedToDate: outstanding,
    settledToDate: 0,
    balance: outstanding,
    outstanding,
  })

  it('ajoute le solde par ligne et des totaux par devise, sans additionner les devises', () => {
    const lines = buildClearingCsvLines({
      currency: 'USD',
      positions: [
        {
          fromSchoolName: 'Hub',
          toSchoolName: 'Campus A',
          grossCollected: 100,
          settledAmount: 40,
          settledToDate: 140,
          balance: -40,
          outstanding: 0,
          currency: 'USD',
          paymentCount: 3,
        },
      ],
      totals: totals(10),
      totalsByCurrency: { USD: totals(10), CDF: totals(5000) },
    })
    expect(lines[0]).toBe(
      'from;to;gross;settled;settled_to_date;balance;outstanding;currency;payments',
    )
    expect(lines[1]).toBe('Hub;Campus A;100;40;140;-40;0;USD;3')
    expect(lines).toContain('TOTAL_OUTSTANDING;10;USD')
    expect(lines).toContain('TOTAL_OUTSTANDING;5000;CDF')
  })

  it('retombe sur les totaux de la devise principale sans détail par devise', () => {
    const lines = buildClearingCsvLines({
      currency: 'USD',
      positions: [],
      totals: totals(7),
    })
    expect(lines).toContain('TOTAL_OUTSTANDING;7;USD')
  })

  it('neutralise les points-virgules dans les noms', () => {
    const lines = buildClearingCsvLines({
      currency: 'USD',
      positions: [
        {
          fromSchoolName: 'Hub; Nord',
          toSchoolName: 'B',
          grossCollected: 1,
          settledAmount: 0,
          settledToDate: 0,
          balance: 1,
          outstanding: 1,
          currency: 'USD',
          paymentCount: 1,
        },
      ],
      totals: totals(1),
    })
    expect(lines[1].startsWith('Hub, Nord;B;')).toBe(true)
  })
})

describe('sumByCurrency', () => {
  it('additionne par devise, jamais entre devises', () => {
    expect(
      sumByCurrency([
        { amount: 100, count: 2, currency: 'USD' },
        { amount: 50000, count: 3, currency: 'CDF' },
        { amount: 20.5, count: 1, currency: 'usd' },
      ]),
    ).toEqual([
      { currency: 'USD', amount: 120.5, count: 3 },
      { currency: 'CDF', amount: 50000, count: 3 },
    ]);
  });

  it('ignore les lignes à zéro et rend une liste vide sans montant', () => {
    expect(sumByCurrency([{ amount: 0, count: 0, currency: 'USD' }])).toEqual([])
    expect(sumByCurrency([])).toEqual([])
  });

  it('arrondit au centime', () => {
    expect(
      sumByCurrency([
        { amount: 0.1, count: 1, currency: 'USD' },
        { amount: 0.2, count: 1, currency: 'USD' },
      ])[0].amount,
    ).toBe(0.3);
  });
});
