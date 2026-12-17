import {
  billingMonthCount,
  billingMonthOptions,
  billingWindowError,
  formatMonthYear,
  schoolYearSpan,
} from '@/lib/finance/billing-window'

describe('billing-window', () => {
  it('libellés français', () => {
    expect(formatMonthYear('2026-10')).toBe('octobre 2026')
    expect(formatMonthYear('2027-07', true)).toBe('juil. 2027')
  })

  it('années civiles de l’année scolaire', () => {
    expect(schoolYearSpan('2026-2027')).toEqual([2026, 2027])
    expect(schoolYearSpan('Année 2026')).toEqual([2026, 2027])
  })

  it('24 mois proposés, de janvier à décembre', () => {
    const options = billingMonthOptions('2026-2027')
    expect(options).toHaveLength(24)
    expect(options[0]).toEqual({ value: '2026-01', label: 'janvier 2026' })
    expect(options[23].value).toBe('2027-12')
  })

  it('compte les mois et valide la période', () => {
    expect(billingMonthCount('2026-10', '2027-07')).toBe(10)
    expect(billingMonthCount('2026-09', '2027-07')).toBe(11)
    expect(billingWindowError('2026-10', '2027-07')).toBeNull()
    expect(billingWindowError('2027-02', '2026-10')).toMatch(/après/)
    expect(billingWindowError('2026-08', '2027-08')).toMatch(/12 mois/)
    expect(billingWindowError('', '2027-06')).toMatch(/Choisissez/)
  })
})
