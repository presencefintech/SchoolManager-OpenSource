import type { AmountByCurrency, PromoterOverview } from '@/lib/finance/disbursements/types'
import { compareByCurrencyDesc, currencyInline, currencyLines, subtractByCurrency } from '../currency-split'
import { overviewTodos } from '../promoter-overview.utils'

const by = (usd: number, cdf: number, nUsd = usd ? 1 : 0, nCdf = cdf ? 1 : 0): AmountByCurrency => ({
  USD: { amount: usd, count: nUsd },
  CDF: { amount: cdf, count: nCdf },
})

const empty = (): PromoterOverview['totals'] => ({
  collectedToday: by(0, 0),
  collectedMonth: by(0, 0),
  expensesPaidMonth: by(0, 0),
  pendingRequests: by(0, 0),
  openAdvances: by(0, 0),
  openAdvancesOver30Days: by(0, 0),
  openCashVariances: { count: 0, varianceUsd: 0, varianceCdf: 0 },
  uncheckedOpenSessions: 0,
  paidWithoutReceiptOver48h: 0,
})

describe('currency-split', () => {
  it('10 $ et 20 000 FC restent deux montants, jamais 20 010', () => {
    expect(currencyLines(by(10, 20000))).toEqual(['10,00 $', '20 000 FC'])
    expect(currencyInline(by(10, 20000))).toBe('10,00 $ · 20 000 FC')
  })
  it('une seule devise présente : une seule ligne ; rien : « 0,00 $ »', () => {
    expect(currencyLines(by(0, 150000))).toEqual(['150 000 FC'])
    expect(currencyLines(by(0, 0))).toEqual(['0,00 $'])
    expect(currencyLines(undefined)).toEqual([])
  })
  it('soustraction devise par devise, jamais négative', () => {
    expect(subtractByCurrency(by(10, 20000, 2, 1), by(4, 30000, 1, 2))).toEqual(by(6, 0, 1, 0))
  })
  it('tri : dollars d’abord, francs pour départager', () => {
    const rows = [by(5, 0), by(5, 9000), by(20, 0)]
    expect(rows.sort(compareByCurrencyDesc).map((r) => [r.USD.amount, r.CDF.amount])).toEqual([[20, 0], [5, 9000], [5, 0]])
  })
})

describe('overviewTodos', () => {
  it('rien à signaler : liste vide', () => {
    expect(overviewTodos(empty())).toEqual([])
  })
  it('décisions d’abord, avec le bon lien', () => {
    const t = { ...empty(), pendingRequests: by(60, 150000), openCashVariances: { count: 1, varianceUsd: 0, varianceCdf: -2000 } }
    const items = overviewTodos(t)
    expect(items.map((i) => i.key)).toEqual(['pending', 'variances'])
    expect(items[0]).toMatchObject({ title: '2 dépenses à décider', detail: '60,00 $ · 150 000 FC', href: '/admin/finance/approbations' })
    expect(items[1]).toMatchObject({ title: '1 écart de caisse à trancher', detail: 'Écart -2 000 FC', href: '/admin/finance/approbations?tab=checks' })
  })
  it('constats sans lien quand la comptabilité doit agir', () => {
    const t = { ...empty(), openAdvancesOver30Days: by(25, 0), paidWithoutReceiptOver48h: 2, uncheckedOpenSessions: 1 }
    const items = overviewTodos(t)
    expect(items.map((i) => i.key)).toEqual(['advances', 'receipts', 'unchecked'])
    expect(items.every((i) => i.href === null)).toBe(true)
    expect(items[0].detail).toBe('Reste dû 25,00 $')
  })
})
