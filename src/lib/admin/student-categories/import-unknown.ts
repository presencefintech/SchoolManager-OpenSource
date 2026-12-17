import { categoryMatchKey, findAbbreviationIssues, normalizeAliases, type AbbreviationIssue, type MatchableCategory } from './abbreviations'

/** Catégorie du fichier d'import inconnue de l'école (backend #122). */
export type UnknownImportCategory = { value: string; spellings: string[]; rows: number[] }

/**
 * Catégorie la plus probable pour une valeur inconnue (« Nouv » → Nouveau, « Anc. » → Ancien) :
 * la clé de l'une commence par celle de l'autre, ou les lettres de la valeur se suivent dans le
 * nom avec la même initiale (« Nvu » → Nouveau). Seulement si un seul candidat : sinon l'école choisit.
 */
export function suggestCategory<T extends MatchableCategory>(value: string, categories: readonly T[]): T | null {
  const key = categoryMatchKey(value)
  if (key.length < 2) return null
  const candidates = categories.filter((c) =>
    [c.name, c.code, c.abbreviation].some((raw) => {
      const other = categoryMatchKey(raw)
      if (!other) return false
      return other.startsWith(key) || key.startsWith(other) || isOrderedSubsequence(key, other)
    }),
  )
  return candidates.length === 1 ? candidates[0] : null
}

function isOrderedSubsequence(short: string, long: string): boolean {
  if (short.length < 2 || short[0] !== long[0]) return false
  let i = 0
  for (const ch of long) if (ch === short[i]) i++
  return i === short.length
}

/**
 * Équivalences de `category` après ajout des écritures du fichier. Les écritures déjà reconnues
 * (nom, code, abréviation) ne sont pas recopiées.
 */
export function aliasesWithSpellings(category: MatchableCategory, spellings: readonly string[]): string[] {
  const own = new Set([category.code, category.name, category.abbreviation].map(categoryMatchKey).filter(Boolean))
  const added = spellings.filter((s) => !own.has(categoryMatchKey(s)))
  return normalizeAliases([...(category.aliases ?? []), ...added])
}

export type MappingPlan =
  | { ok: true; aliases: string[] }
  | { ok: false; issues: AbbreviationIssue[] }

/** Contrôle avant envoi : la nouvelle liste ne doit empiéter sur aucune autre catégorie (ni dépasser 20). */
export function planMapping(
  categories: readonly MatchableCategory[],
  target: MatchableCategory,
  spellings: readonly string[],
): MappingPlan {
  const aliases = aliasesWithSpellings(target, spellings)
  const issues = findAbbreviationIssues(categories, target.id, { abbreviation: target.abbreviation ?? null, aliases })
  return issues.length ? { ok: false, issues } : { ok: true, aliases }
}

/** « l. 2, 4, 7 et 5 autres » */
export function rowsLabel(rows: readonly number[], max = 3): string {
  const shown = rows.slice(0, max).join(', ')
  const rest = rows.length - max
  return rest > 0 ? `l. ${shown} et ${rest} autre${rest > 1 ? 's' : ''}` : `l. ${shown}`
}
