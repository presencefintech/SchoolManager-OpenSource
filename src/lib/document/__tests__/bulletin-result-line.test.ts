import { bulletinResultLine } from '../verify-document'

describe('bulletinResultLine', () => {
  it('résume trimestre, moyenne et décision', () => {
    expect(
      bulletinResultLine({ termLabel: '1er trimestre', percentage: 68.4, decisionLabel: 'Admis(e)' }),
    ).toMatch(/^1er trimestre · 68,4\s%\s?· Admis\(e\)$/)
  })

  it('omet ce qui manque', () => {
    expect(bulletinResultLine({ termLabel: '2e trimestre', percentage: null, decisionLabel: null })).toBe(
      '2e trimestre',
    )
  })

  it('rien pour un autre document ou un ancien serveur', () => {
    expect(bulletinResultLine(null)).toBeNull()
    expect(bulletinResultLine(undefined)).toBeNull()
    expect(bulletinResultLine({ termLabel: null, percentage: null, decisionLabel: null })).toBeNull()
  })
})
