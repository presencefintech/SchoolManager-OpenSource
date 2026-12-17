import { aliasesWithSpellings, planMapping, rowsLabel, suggestCategory } from '../import-unknown'
import type { MatchableCategory } from '../abbreviations'

const ANCIEN: MatchableCategory = { id: 1, code: 'STANDARD', name: 'Ancien', abbreviation: 'A', aliases: [] }
const NOUVEAU: MatchableCategory = { id: 2, code: 'NOUVEAU', name: 'Nouveau', abbreviation: 'N', aliases: ['Nouvel élève'] }
const AEE: MatchableCategory = { id: 3, code: 'A_E_E', name: 'Ancien enfant d’enseignant', abbreviation: 'A.E.E', aliases: [] }
const ALL = [ANCIEN, NOUVEAU, AEE]

describe('suggestCategory', () => {
  it('reconnaît un début de mot ou des lettres dans l’ordre', () => {
    expect(suggestCategory('Nouv.', ALL)?.id).toBe(2)
    expect(suggestCategory('Nvu', ALL)?.id).toBe(2)
  })

  it('ne propose rien si plusieurs catégories conviennent ou si la valeur est trop courte', () => {
    expect(suggestCategory('Anc', ALL)).toBeNull() // Ancien et Ancien enfant d’enseignant
    expect(suggestCategory('X', ALL)).toBeNull()
    expect(suggestCategory('Boursier', ALL)).toBeNull()
  })
})

describe('aliasesWithSpellings', () => {
  it('ajoute les écritures du fichier sans doublon ni recopie du nom ou de l’abréviation', () => {
    expect(aliasesWithSpellings(NOUVEAU, ['Nvx', 'NVX.', 'n', 'nouvel eleve'])).toEqual(['Nouvel élève', 'Nvx'])
  })
})

describe('planMapping', () => {
  it('accepte un rattachement sans conflit', () => {
    expect(planMapping(ALL, NOUVEAU, ['Nvx'])).toEqual({ ok: true, aliases: ['Nouvel élève', 'Nvx'] })
  })

  it('refuse une écriture qui désigne déjà une autre catégorie', () => {
    const plan = planMapping(ALL, NOUVEAU, ['AEE'])
    expect(plan.ok).toBe(false)
    if (!plan.ok) expect(plan.issues[0]).toMatchObject({ kind: 'duplicate', other: { id: 3 } })
  })

  it('refuse au-delà de 20 équivalences', () => {
    const full: MatchableCategory = { ...NOUVEAU, aliases: Array.from({ length: 20 }, (_, i) => `N${i}`) }
    const plan = planMapping([ANCIEN, full, AEE], full, ['Nvx'])
    expect(plan.ok).toBe(false)
    if (!plan.ok) expect(plan.issues.map((i) => i.kind)).toEqual(['too-many'])
  })
})

describe('rowsLabel', () => {
  it('abrège les longues listes', () => {
    expect(rowsLabel([2, 4])).toBe('l. 2, 4')
    expect(rowsLabel([2, 4, 7, 9, 11])).toBe('l. 2, 4, 7 et 2 autres')
    expect(rowsLabel([2, 4, 7, 9])).toBe('l. 2, 4, 7 et 1 autre')
  })
})
