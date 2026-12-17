/**
 * « Familles à vérifier » — logique d'affichage pure (testée), partagée par la page et le menu.
 * Contrat : GET /admin/families/anomalies (backend PR #117).
 */

export type AnomalyCode =
  | 'SHARED_PHONE_DIFFERENT_NAMES'
  | 'STUDENT_WITHOUT_GUARDIAN'
  | 'STUDENT_WITHOUT_PHONE'
  | 'INVALID_PHONE'
  | 'SAME_BIRTH_SAME_PHONE'
  | 'SIMILAR_NAME_SAME_BIRTH'
  | 'NEAR_PHONE'
  | 'PHONE_NOT_NORMALIZED'

/** Ordre d'affichage (identique au backend). */
export const ANOMALY_CODES: AnomalyCode[] = [
  'SHARED_PHONE_DIFFERENT_NAMES',
  'STUDENT_WITHOUT_GUARDIAN',
  'STUDENT_WITHOUT_PHONE',
  'INVALID_PHONE',
  'SAME_BIRTH_SAME_PHONE',
  'SIMILAR_NAME_SAME_BIRTH',
  'NEAR_PHONE',
  'PHONE_NOT_NORMALIZED',
]

/** Libellés courts des onglets (le libellé long vient du serveur). */
export const TAB_LABEL: Record<AnomalyCode, string> = {
  SHARED_PHONE_DIFFERENT_NAMES: 'Même numéro, noms différents',
  STUDENT_WITHOUT_GUARDIAN: 'Sans parent',
  STUDENT_WITHOUT_PHONE: 'Sans téléphone',
  INVALID_PHONE: 'Numéro invalide',
  SAME_BIRTH_SAME_PHONE: 'Jumeaux / doublons',
  SIMILAR_NAME_SAME_BIRTH: 'Nom presque identique',
  NEAR_PHONE: 'Numéros proches',
  PHONE_NOT_NORMALIZED: 'Sans +243',
}

/** Explication affichée sous le titre de chaque carte. */
export const CARD_HINT: Record<AnomalyCode, string> = {
  SHARED_PHONE_DIFFERENT_NAMES: 'Des familles différentes reçoivent peut-être les mêmes SMS.',
  STUDENT_WITHOUT_GUARDIAN: 'Aucun parent n’est relié : personne ne reçoit les SMS de cet élève.',
  STUDENT_WITHOUT_PHONE: 'Aucun numéro de contact enregistré pour cet élève.',
  INVALID_PHONE: 'Ce numéro ne peut recevoir aucun SMS.',
  SAME_BIRTH_SAME_PHONE: 'Jumeaux à relier, ou même élève inscrit deux fois.',
  SIMILAR_NAME_SAME_BIRTH: 'Peut-être le même élève, inscrit avec une autre orthographe.',
  NEAR_PHONE: 'Un des deux numéros est peut-être mal saisi.',
  PHONE_NOT_NORMALIZED: 'Numéro enregistré dans un ancien format.',
}

export type Severity = 'blocking' | 'review' | 'info'

export const SEVERITY_OF: Record<AnomalyCode, Severity> = {
  SHARED_PHONE_DIFFERENT_NAMES: 'blocking',
  STUDENT_WITHOUT_GUARDIAN: 'blocking',
  STUDENT_WITHOUT_PHONE: 'blocking',
  INVALID_PHONE: 'blocking',
  SAME_BIRTH_SAME_PHONE: 'review',
  SIMILAR_NAME_SAME_BIRTH: 'review',
  NEAR_PHONE: 'review',
  PHONE_NOT_NORMALIZED: 'info',
}

export type AnomalyCounts = Partial<Record<AnomalyCode, number>>

export type FamilyAnomaly = {
  key: string
  fingerprint: string
  code: AnomalyCode
  label: string
  studentIds: number[]
  parentIds: number[]
  students: { id: number; name: string; className: string | null; dateOfBirth: string | null; phone: string | null }[]
  parents: { id: number; name: string; phone: string }[]
  details: Record<string, unknown>
  dismissed?: { reason: string; by: number | null; at: string }
}

export function severityTotals(counts: AnomalyCounts): Record<Severity, number> {
  const totals: Record<Severity, number> = { blocking: 0, review: 0, info: 0 }
  for (const code of ANOMALY_CODES) totals[SEVERITY_OF[code]] += counts[code] ?? 0
  return totals
}

export function visibleTabs(counts: AnomalyCounts): { code: AnomalyCode; count: number }[] {
  return ANOMALY_CODES.filter((code) => (counts[code] ?? 0) > 0).map((code) => ({ code, count: counts[code]! }))
}

export function defaultTab(counts: AnomalyCounts): AnomalyCode | null {
  return visibleTabs(counts)[0]?.code ?? null
}

/** +243995120980 → « 0995 120 980 » ; toute autre valeur est rendue telle quelle. */
export function formatPhone(phone: string | null | undefined): string {
  const value = String(phone ?? '')
  const m = /^\+243(\d{3})(\d{3})(\d{3})$/.exec(value)
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : value
}

function formatDate(iso: unknown): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''))
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

export function cardTitle(a: FamilyAnomaly): string {
  switch (a.code) {
    case 'SHARED_PHONE_DIFFERENT_NAMES':
      return `${formatPhone(a.details.phone as string)} — plusieurs noms pour un même numéro`
    case 'NEAR_PHONE': {
      const phones = (a.details.phones as string[] | undefined) ?? []
      return `${phones.map(formatPhone).join(' / ')} — un chiffre d’écart`
    }
    case 'SAME_BIRTH_SAME_PHONE':
      return `Né(e)s le ${formatDate(a.details.dateOfBirth)} — ${formatPhone(a.details.phone as string)}`
    case 'SIMILAR_NAME_SAME_BIRTH':
      return `Né(e)s le ${formatDate(a.details.dateOfBirth)} — noms presque identiques`
    default:
      return a.students[0]?.name ?? a.parents[0]?.name ?? ''
  }
}
