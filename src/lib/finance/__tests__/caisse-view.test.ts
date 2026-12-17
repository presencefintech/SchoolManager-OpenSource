import { carriedFloatOf, movementTypeLabel } from '../caisse-view'

describe('caisse-view', () => {
  it('affiche le fond laissé dans le tiroir quand le backend le fournit', () => {
    expect(carriedFloatOf({ suggested: 1050, lastClose: { carriedFloat: 50 } })).toBe(50)
  })

  it('se replie sur le montant suggéré sinon', () => {
    expect(carriedFloatOf({ suggested: 80, lastClose: null })).toBe(80)
    expect(carriedFloatOf({ suggested: 80, lastClose: {} })).toBe(80)
    expect(carriedFloatOf({ suggested: 80 })).toBe(80)
  })

  it('traduit les types de mouvement de fonds', () => {
    expect(movementTypeLabel('VERSEMENT')).toBe('Versement banque')
    expect(movementTypeLabel('RENFLOUEMENT')).toBe('Renflouement')
    expect(movementTypeLabel('RETRAIT_TRESORERIE')).toBe('Retrait trésorerie')
    expect(movementTypeLabel('AUTRE')).toBe('AUTRE')
  })
})
