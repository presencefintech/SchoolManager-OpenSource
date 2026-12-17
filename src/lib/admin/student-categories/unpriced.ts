import type { CategoryRef, UnpricedStudentsReport } from './types'

/** Élève dont la catégorie n'a pas de tarif propre pour sa classe : il paie le tarif par défaut. */
export type UnpricedEntry = {
  category: CategoryRef
  classId: number
  className: string | null
  /** Nom du tarif réellement facturé (« Ancien »). */
  fallbackCategoryName: string
}

/** Index élève → signalement, pour un test O(1) sur les listes et la caisse. */
export function buildUnpricedIndex(report: UnpricedStudentsReport | undefined | null): Map<number, UnpricedEntry> {
  const index = new Map<number, UnpricedEntry>()
  if (!report) return index
  for (const group of report.groups) {
    for (const studentId of group.studentIds) {
      index.set(studentId, {
        category: group.category,
        classId: group.classId,
        className: group.className,
        fallbackCategoryName: report.fallbackCategoryName,
      })
    }
  }
  return index
}

/** Phrase d'alerte unique, reprise partout (fiche, liste, caisse). */
export function unpricedMessage(entry: UnpricedEntry): string {
  const where = entry.className ? ` en ${entry.className}` : ' dans sa classe'
  return `La catégorie « ${entry.category.name} » n’a aucun tarif${where} : l’élève est facturé au tarif « ${entry.fallbackCategoryName} ».`
}

/** Paramètre lu par « Frais par classe » pour ouvrir la grille déjà filtrée sur la classe. */
export const CLASS_FILTER_PARAM = 'classe'

/** Lien vers la saisie des prix par catégorie de la classe (Factures & Frais › Frais par classe). */
export function unpricedFixHref(entry: Pick<UnpricedEntry, 'className'>): string {
  const query = entry.className ? `?${CLASS_FILTER_PARAM}=${encodeURIComponent(entry.className)}` : ''
  return `/admin/finance/factures${query}#frais-par-classe`
}
