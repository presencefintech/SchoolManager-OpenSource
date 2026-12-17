import {
  categoryMatchKey,
  describeAbbreviationIssue,
  findAbbreviationIssues,
  normalizeAbbreviation,
  normalizeAliases,
  parseAliasInput,
  recognizedSpellings,
  type MatchableCategory,
} from '../abbreviations'

const categories: MatchableCategory[] = [
  { id: 1, code: 'STANDARD', name: 'Ancien', abbreviation: 'A', aliases: [] },
  { id: 2, code: 'NOUVEAU', name: 'Nouveau', abbreviation: 'N', aliases: ['Nouvel élève'] },
  { id: 3, code: 'A_E_E', name: 'Ancien enfant d’enseignant', abbreviation: 'A.E.E', aliases: [] },
]

describe('categoryMatchKey (identique au backend)', () => {
  it('ignore accents, casse, ponctuation et espaces', () => {
    expect(categoryMatchKey('A.E.E')).toBe('AEE')
    expect(categoryMatchKey(' a e e ')).toBe('AEE')
    expect(categoryMatchKey('Élève')).toBe('ELEVE')
    expect(categoryMatchKey(null)).toBe('')
  })
})

describe('normalisation', () => {
  it('resserre les espaces et vide → null', () => {
    expect(normalizeAbbreviation('  A.E.E  ')).toBe('A.E.E')
    expect(normalizeAbbreviation('N  E E')).toBe('N E E')
    expect(normalizeAbbreviation('   ')).toBeNull()
  })

  it('coupe l’abréviation à 20 caractères', () => {
    expect(normalizeAbbreviation('X'.repeat(30))).toHaveLength(20)
  })

  it('découpe la saisie libre et fusionne les équivalences de même clé', () => {
    expect(parseAliasInput('Nouvel élève, nouvel eleve;\nNE\n\n')).toEqual(['Nouvel élève', 'nouvel eleve', 'NE'])
    expect(normalizeAliases(['Nouvel élève', 'nouvel eleve', 'NE'])).toEqual(['Nouvel élève', 'NE'])
  })
})

describe('findAbbreviationIssues', () => {
  it('refuse une abréviation qui désigne déjà une autre catégorie, même écrite autrement', () => {
    const issues = findAbbreviationIssues(categories, 2, { abbreviation: 'a.e.e', aliases: [] })
    expect(issues).toEqual([
      { kind: 'duplicate', value: 'a.e.e', field: 'abbreviation', other: { id: 3, name: 'Ancien enfant d’enseignant' } },
    ])
    expect(describeAbbreviationIssue(issues[0])).toBe('« a.e.e » désigne déjà la catégorie « Ancien enfant d’enseignant ».')
  })

  it('compare aussi au nom et au code des autres catégories', () => {
    const issues = findAbbreviationIssues(categories, 3, { abbreviation: null, aliases: ['ancien', 'standard'] })
    expect(issues.map((i) => i.kind === 'duplicate' && i.other.id)).toEqual([1, 1])
  })

  it('accepte de reprendre les écritures de la catégorie modifiée', () => {
    expect(findAbbreviationIssues(categories, 2, { abbreviation: 'N', aliases: ['nouvel eleve'] })).toEqual([])
  })

  it('signale une écriture sans lettre ni chiffre et plus de 20 équivalences', () => {
    const many = Array.from({ length: 21 }, (_, i) => `X${i}`)
    const kinds = findAbbreviationIssues(categories, 2, { abbreviation: '...', aliases: many }).map((i) => i.kind)
    expect(kinds).toEqual(['empty-key', 'too-many'])
  })
})

describe('recognizedSpellings', () => {
  it('liste abréviation, nom et équivalences sans doublon de clé', () => {
    expect(recognizedSpellings({ id: 2, code: 'NOUVEAU', name: 'Nouveau', abbreviation: 'N', aliases: ['NOUVEAU', 'Nouvel élève'] })).toEqual([
      'N',
      'Nouveau',
      'Nouvel élève',
    ])
  })
})
