import { buildFreeAmountPayload, describeAllocation, type FreeAmountAllocation } from '../free-amount'

const base = {
  studentId: 9,
  amount: 1,
  method: 'CASH' as const,
  sessionId: 2,
  feeStructureId: 3,
  fees: [{ feeStructureId: 3, amount: 1 }],
}

const alloc = (currency: 'USD' | 'CDF', amounts: Array<[string, number, boolean]>): FreeAmountAllocation => ({
  currency,
  total: amounts.reduce((s, [, a]) => s + a, 0),
  maxAllocatable: 999_999,
  lines: amounts.map(([label, amount, partial]) => ({
    feeStructureId: 3,
    obligationId: null,
    monthYear: null,
    label,
    categoryName: 'Minerval',
    dueDate: null,
    remainingBefore: amount,
    amount,
    partial,
  })),
})

describe('buildFreeAmountPayload', () => {
  it('payload sans barème ni lignes, avec allocation et devise', () => {
    const p = buildFreeAmountPayload(base, 75, 'USD')
    expect(p).toMatchObject({ studentId: 9, amount: 75, allocation: 'OLDEST_FIRST', amountCurrency: 'USD' })
    expect('feeStructureId' in p).toBe(false)
    expect('fees' in p).toBe(false)
  })
})

describe('describeAllocation', () => {
  it('FC sans décimales, $ avec deux décimales, mention (partiel) ou (solde)', () => {
    const fc = describeAllocation(alloc('CDF', [['sept. 2026', 50_000, false], ['oct. 2026', 25_000, true]])).map((s) =>
      s.replace(/[  ]/g, ' '),
    )
    expect(fc).toEqual(['sept. 2026 : 50 000 FC (solde)', 'oct. 2026 : 25 000 FC (partiel)'])
    const usd = describeAllocation(alloc('USD', [['sept. 2026', 12.5, true]])).map((s) => s.replace(/[  ]/g, ' '))
    expect(usd).toEqual(['sept. 2026 : 12,50 $ (partiel)'])
  })

  it('sans libellé de mois : nom de la catégorie', () => {
    const a = alloc('USD', [['', 10, false]])
    a.lines[0].label = null
    a.lines[0].categoryName = 'Uniforme'
    expect(describeAllocation(a)[0].replace(/[  ]/g, ' ')).toBe('Uniforme : 10,00 $ (solde)')
  })
})
