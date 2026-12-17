import { correctionList, isInvalidCorrection } from '../import.utils'

describe('correction guidée (fenêtre d’import Excel)', () => {
  it('accepte une note, A, D ou vide', () => {
    for (const v of ['8', '7,5', '7.25', 'a', 'D', '', '  ']) expect(isInvalidCorrection(v)).toBe(false)
  })

  it('refuse ce que le serveur refuserait (même règle)', () => {
    for (const v of ['7,456', '-1', 'huit', '7/10', '1e2']) expect(isInvalidCorrection(v)).toBe(true)
  })

  it('liste envoyée au serveur : case et valeur, vide compris', () => {
    expect(correctionList({ C159: '8', D208: '' })).toEqual([
      { cell: 'C159', value: '8' },
      { cell: 'D208', value: '' },
    ])
  })
})
