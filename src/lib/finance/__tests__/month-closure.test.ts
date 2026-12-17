import {
  calendarMonthBounds,
  canCloseMonth,
  closureBannerText,
  closureCheckTitle,
  closuresNewestFirst,
  monthLabelFr,
  previousCalendarMonth,
  readyToClose,
} from '../month-closure'

describe('mois calendaires', () => {
  it('donne les bornes exactes, années bissextiles comprises', () => {
    expect(calendarMonthBounds('2026-11')).toEqual({ from: '2026-11-01', to: '2026-11-30', reportMonth: '2026-11' })
    expect(calendarMonthBounds('2028-02').to).toBe('2028-02-29')
    expect(calendarMonthBounds('2026-12').to).toBe('2026-12-31')
  })

  it('propose le mois précédent, y compris en janvier', () => {
    expect(previousCalendarMonth(new Date(2026, 11, 7))).toBe('2026-11')
    expect(previousCalendarMonth(new Date(2027, 0, 3))).toBe('2026-12')
  })

  it('écrit le mois en français', () => {
    expect(monthLabelFr('2026-08')).toBe('août 2026')
    expect(monthLabelFr('n/a')).toBe('n/a')
  })
})

describe('canCloseMonth', () => {
  it('suit la règle stricte du serveur', () => {
    for (const role of ['ADMIN', 'DIRECTOR', 'SUPER_ADMIN']) expect(canCloseMonth(role)).toBe(true)
    for (const role of ['FINANCE', 'MANAGER', 'PROMOTER', 'IT', null]) expect(canCloseMonth(role)).toBe(false)
  })
})

describe('vérifications', () => {
  it('n’autorise la clôture que si toutes passent', () => {
    expect(readyToClose([{ code: 'MONTH_NOT_ENDED', ok: true, message: '' }])).toBe(true)
    expect(
      readyToClose([
        { code: 'MONTH_NOT_ENDED', ok: true, message: '' },
        { code: 'OPEN_CASH_SESSIONS', ok: false, message: '1 caisse ouverte' },
      ]),
    ).toBe(false)
    expect(readyToClose([])).toBe(false)
    expect(readyToClose(undefined)).toBe(false)
  })

  it('titre connu, ou code brut pour une vérification future', () => {
    expect(closureCheckTitle({ code: 'OPEN_CASH_SESSIONS' })).toBe('Aucune caisse ouverte')
    expect(closureCheckTitle({ code: 'NOUVEAU_CONTROLE' })).toBe('NOUVEAU_CONTROLE')
  })
})

describe('closureBannerText', () => {
  const base = { closedAt: '2026-12-02T09:30:00.000Z', snapshotSha256: 'abcdef0123456789ffff' }

  it('nomme la personne qui a clôturé', () => {
    expect(closureBannerText({ ...base, origin: 'MANUAL', closedByName: 'Grâce KABILA' })).toBe(
      'Mois clôturé le 2 décembre 2026 par Grâce KABILA. Document figé, réimprimé à l’identique. Empreinte abcdef0123456789.',
    )
  })

  it('reste correct sans nom, et distingue le gel initial', () => {
    expect(closureBannerText({ ...base, origin: 'MANUAL', closedByName: null })).toContain('par la direction')
    expect(closureBannerText({ ...base, origin: 'INITIAL_FREEZE' })).toContain('lors de la mise en place')
  })
})

it('trie les clôtures du plus récent au plus ancien', () => {
  const row = (month: string) => ({ month, origin: 'MANUAL' as const, closedAt: '', closedById: 1, snapshotSha256: '' })
  expect(closuresNewestFirst([row('2026-09'), row('2026-11'), row('2026-10')]).map((r) => r.month)).toEqual([
    '2026-11',
    '2026-10',
    '2026-09',
  ])
})
