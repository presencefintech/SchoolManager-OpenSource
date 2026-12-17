/**
 * Dérogation en période verrouillée : seuls ceux qui ont la permission `grades:locked-override`
 * peuvent encore écrire, avec un motif (même seuil que le serveur). Le motif est gardé au journal
 * des notes avec la marque « dérogation ».
 */
export const OVERRIDE_REASON_MIN_LENGTH = 5

export function isOverrideReasonValid(reason: string | null | undefined): boolean {
  return (reason ?? '').trim().length >= OVERRIDE_REASON_MIN_LENGTH
}

/** Canal d'une saisie, tel que le serveur le note au journal. */
export type GradeEntrySource = 'WEB_SHEET' | 'WEB_FORM' | 'MOBILE_SHEET' | 'MOBILE_FORM' | 'EXCEL_IMPORT' | 'OTHER'

export const GRADE_ENTRY_SOURCE_LABELS: Record<GradeEntrySource, string> = {
  WEB_SHEET: 'Cahier (web)',
  WEB_FORM: 'Grille de cotation (web)',
  MOBILE_SHEET: 'Cahier (mobile)',
  MOBILE_FORM: 'Saisie par épreuve (mobile)',
  EXCEL_IMPORT: 'Import Excel',
  OTHER: 'Non précisé',
}
