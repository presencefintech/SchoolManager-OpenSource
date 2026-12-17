import type { SheetCellCorrection } from '@/types/gradebook-sheet'
import { parseCellInput } from './sheet.utils'

/** Corrections tapées dans la fenêtre d'import, prêtes à envoyer (case Excel → valeur). */
export function correctionList(corrections: Record<string, string>): SheetCellCorrection[] {
  return Object.entries(corrections).map(([cell, value]) => ({ cell, value }))
}

/**
 * Vrai si la correction n'est pas une note lisible (nombre à 2 décimales au plus, A, D ou vide).
 * Même règle que la grille ; le barème de la colonne est revérifié par le serveur.
 */
export function isInvalidCorrection(value: string): boolean {
  return value.trim() !== '' && !parseCellInput(value, Number.POSITIVE_INFINITY).ok
}
