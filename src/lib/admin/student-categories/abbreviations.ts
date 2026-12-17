/**
 * Abréviations et équivalences d'une catégorie d'élève, telles que le backend (#119) les compare :
 * sans accents, casse, ponctuation ni espaces. « A.E.E » = « a e e » = « AEE ».
 * Le serveur reste juge (409 STUDENT_CATEGORY_DUPLICATE) ; ceci évite l'aller-retour.
 */

export const MAX_ABBREVIATION_LENGTH = 20
export const MAX_ALIASES = 20
export const MAX_ALIAS_LENGTH = 120

export type MatchableCategory = {
  id: number
  code: string
  name: string
  abbreviation?: string | null
  aliases?: readonly string[] | null
}

/** Clé de comparaison : identique à `categoryMatchKey` du backend. */
export function categoryMatchKey(raw: unknown): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
}

/** Abréviation telle que l'école l'écrit, espaces resserrés ; vide → null. */
export function normalizeAbbreviation(raw: unknown): string | null {
  const s = String(raw ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ')
  return s ? s.slice(0, MAX_ABBREVIATION_LENGTH).trim() : null
}

function normalizeAlias(raw: unknown): string {
  return String(raw ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').slice(0, MAX_ALIAS_LENGTH)
}

/** Une équivalence par ligne ou séparées par des virgules / points-virgules. */
export function parseAliasInput(text: string): string[] {
  return text.split(/[\n,;]+/).map(normalizeAlias).filter(Boolean)
}

/** Vides retirés, doublons (même clé) fusionnés, ordre conservé — comme le serveur. */
export function normalizeAliases(raw: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    const alias = normalizeAlias(item)
    const key = categoryMatchKey(alias)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(alias)
  }
  return out
}

export type AbbreviationIssue =
  | { kind: 'duplicate'; value: string; field: 'abbreviation' | 'alias'; other: { id: number; name: string } }
  | { kind: 'too-many'; max: number }
  | { kind: 'empty-key'; value: string }

/**
 * Écritures saisies qui désignent déjà une autre catégorie de l'école (code, nom, abréviation
 * ou équivalence), ou qui ne contiennent aucune lettre ni chiffre.
 */
export function findAbbreviationIssues(
  categories: readonly MatchableCategory[],
  editingId: number,
  input: { abbreviation: string | null; aliases: readonly string[] },
): AbbreviationIssue[] {
  const issues: AbbreviationIssue[] = []
  const owner = new Map<string, { id: number; name: string }>()
  for (const c of categories) {
    if (c.id === editingId) continue
    for (const raw of [c.code, c.name, c.abbreviation, ...(c.aliases ?? [])]) {
      const key = categoryMatchKey(raw)
      if (key && !owner.has(key)) owner.set(key, { id: c.id, name: c.name })
    }
  }

  const entries: Array<{ value: string; field: 'abbreviation' | 'alias' }> = [
    ...(input.abbreviation ? [{ value: input.abbreviation, field: 'abbreviation' as const }] : []),
    ...input.aliases.map((value) => ({ value, field: 'alias' as const })),
  ]
  for (const { value, field } of entries) {
    const key = categoryMatchKey(value)
    if (!key) {
      issues.push({ kind: 'empty-key', value })
      continue
    }
    const other = owner.get(key)
    if (other) issues.push({ kind: 'duplicate', value, field, other })
  }
  if (input.aliases.length > MAX_ALIASES) issues.push({ kind: 'too-many', max: MAX_ALIASES })
  return issues
}

export function describeAbbreviationIssue(issue: AbbreviationIssue): string {
  switch (issue.kind) {
    case 'duplicate':
      return `« ${issue.value} » désigne déjà la catégorie « ${issue.other.name} ».`
    case 'too-many':
      return `Au plus ${issue.max} équivalences par catégorie.`
    case 'empty-key':
      return `« ${issue.value} » ne contient ni lettre ni chiffre : il ne peut rien reconnaître.`
  }
}

/** Ce qu'une cellule du fichier d'import doit contenir pour tomber sur cette catégorie. */
export function recognizedSpellings(category: MatchableCategory): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of [category.abbreviation, category.name, ...(category.aliases ?? [])]) {
    const key = categoryMatchKey(raw)
    if (!raw || !key || seen.has(key)) continue
    seen.add(key)
    out.push(String(raw))
  }
  return out
}
