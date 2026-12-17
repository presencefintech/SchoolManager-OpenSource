/** Helpers d'affichage de l'écran Caisse guichet (aucune règle métier). */

export type CaisseTab = 'session' | 'mouvements' | 'cloture' | 'historique'

/**
 * Fond repris à l'ouverture : le fond laissé dans le tiroir à la dernière clôture
 * (`lastClose.carriedFloat`, backend récent), sinon le montant suggéré.
 */
export function carriedFloatOf(s: {
  suggested: number
  lastClose?: { carriedFloat?: number } | null
}): number {
  return s.lastClose?.carriedFloat ?? s.suggested
}

const MOVEMENT_LABELS: Record<string, string> = {
  VERSEMENT: 'Versement banque',
  RENFLOUEMENT: 'Renflouement',
  RETRAIT_TRESORERIE: 'Retrait trésorerie',
}

export function movementTypeLabel(type: string): string {
  return MOVEMENT_LABELS[type] ?? type
}
