/**
 * Détection des libellés proches (sections, options) pour éviter les doublons
 * de frappe : « Primaire » / « primaire » / « Primare » / « Primaire  ».
 * Même normalisation que le serveur (structure.service → normalizeStructureLabel).
 */
export function normalizeLabel(raw: string): string {
  return String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i]
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    prev = cur
  }
  return prev[b.length]
}

/**
 * Renvoie l'entrée existante la plus proche du nom saisi, ou null.
 * Tolérance : 1 faute sous 6 lettres, 2 au-delà. `excludeId` ignore l'élément renommé.
 */
export function findSimilarLabel<T extends { id: number; name: string }>(
  name: string,
  existing: T[],
  excludeId?: number,
): T | null {
  const key = normalizeLabel(name)
  if (key.length < 2) return null
  const tolerance = key.length < 6 ? 1 : 2
  let best: { row: T; dist: number } | null = null
  for (const row of existing) {
    if (row.id === excludeId) continue
    const dist = levenshtein(key, normalizeLabel(row.name))
    if (dist <= tolerance && (!best || dist < best.dist)) best = { row, dist }
  }
  return best?.row ?? null
}
