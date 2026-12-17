import { findSimilarLabel, normalizeLabel } from '../similar-label.util'

const sections = [
  { id: 1, name: 'Primaire' },
  { id: 2, name: 'Maternelle' },
  { id: 3, name: 'Humanités' },
]

describe('normalizeLabel', () => {
  it('ignore casse, accents et ponctuation', () => {
    expect(normalizeLabel('  Humanités  -  Sc. ')).toBe('humanites sc')
  })
})

describe('findSimilarLabel', () => {
  it('trouve un doublon exact déguisé', () => {
    expect(findSimilarLabel('PRIMAIRE ', sections)?.id).toBe(1)
    expect(findSimilarLabel('humanites', sections)?.id).toBe(3)
  })

  it('trouve une faute de frappe', () => {
    expect(findSimilarLabel('Primare', sections)?.id).toBe(1)
    expect(findSimilarLabel('Maternele', sections)?.id).toBe(2)
  })

  it('ne signale pas un nom réellement différent', () => {
    expect(findSimilarLabel('Secondaire', sections)).toBeNull()
    expect(findSimilarLabel('Technique', sections)).toBeNull()
  })

  it('ignore l’élément en cours de renommage', () => {
    expect(findSimilarLabel('Primaire', sections, 1)).toBeNull()
  })

  it('reste strict sur les noms courts', () => {
    const opts = [{ id: 1, name: 'A' }, { id: 2, name: 'Bio' }]
    expect(findSimilarLabel('Geo', opts)).toBeNull()
    expect(findSimilarLabel('bio', opts)?.id).toBe(2)
  })
})
