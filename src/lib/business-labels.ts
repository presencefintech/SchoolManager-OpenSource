/** Libellés métier — remplace le jargon technique pour les utilisateurs non-tech */

/** Score 0–1 ou legacy 0–100 → pourcentage 0–100 pour l’UI. */
export function normalizeFraudScorePercent(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return 0
  return n <= 1 ? Math.round(n * 100) : Math.round(n)
}

export function labelPaymentLocked(locked?: boolean) {
  return locked ? 'Paiement suspendu' : 'Paiements autorisés'
}

export function labelBiometricStatus(status?: string) {
  const map: Record<string, string> = {
    READY: 'Identité vérifiée',
    PENDING: 'Enrôlement en attente',
    FAILED: 'Enrôlement à reprendre',
  }
  return map[status ?? ''] ?? status ?? 'Non renseigné'
}

export function labelFraudScore(score: number | null | undefined, suspicion?: boolean) {
  if (suspicion) return 'Vérification requise'
  if (score == null) return 'Risque non évalué'
  const pct = normalizeFraudScorePercent(score)
  if (pct >= 70) return 'Vérification requise — risque élevé'
  if (pct >= 40) return 'Contrôle recommandé'
  return 'Risque faible'
}

export function labelMoratorium(active?: boolean) {
  return active ? 'Relances suspendues (moratoire)' : null
}

export function labelVerificationStep(financeCheck: boolean, adminCheck: boolean) {
  if (adminCheck) return 'Traité'
  if (financeCheck) return 'En attente validation direction'
  return 'En attente validation finance'
}

export function labelKycStatus(status: string) {
  const map: Record<string, string> = {
    VERIFIED: 'Profil marchand validé',
    PENDING: 'Validation en cours',
    REJECTED: 'Profil refusé — à corriger',
    NOT_CONFIGURED: 'Profil à configurer',
  }
  return map[status] ?? status
}

/** Aligné sur backend MoratoriumType / Prisma */
export const MORATORIUM_TYPES = ['MONTHLY', 'QUARTERLY', 'EXCEPTIONAL', 'SCHOLARSHIP_REVIEW'] as const
export type MoratoriumType = (typeof MORATORIUM_TYPES)[number]

export function labelMoratoriumType(type: string) {
  const map: Record<string, string> = {
    MONTHLY: 'Mensuel',
    QUARTERLY: 'Trimestriel',
    EXCEPTIONAL: 'Exceptionnel (accord direction)',
    SCHOLARSHIP_REVIEW: 'Révision bourse',
  }
  return map[type] ?? type
}

/** Motifs d'alerte présence (codes serveur) → libellés lisibles par l'école. */
const FRAUD_REASON_LABELS: Record<string, string> = {
  GPS_DATA_MISSING: 'Position GPS absente',
  GPS_SPOOFING_SUSPECTED: 'Position GPS suspecte',
  POOR_GPS_ACCURACY: 'GPS imprécis',
  GPS_LOW_ACCURACY: 'GPS imprécis',
  GPS_SESSION_RADIUS: 'Hors du lieu de la séance',
  GPS_SCHOOL_RADIUS: 'Hors de l’école',
  VPN_PROXY_DETECTED: 'VPN détecté',
  BURST_SCAN_DETECTION: 'Scans trop rapprochés',
  IMPOSSIBLE_TRAVEL_VELOCITY: 'Déplacement impossible',
  LIVENESS_FAILURE: 'Visage non vérifié',
  POLICY_VIOLATION: 'Règle de l’école non respectée',
  CLOCK_SKEW: 'Heure du téléphone décalée',
  SCAN_BEFORE_SESSION: 'Scan avant l’horaire',
  SCAN_AFTER_SESSION: 'Scan après l’horaire',
  FRAUD_DETECTED: 'Anomalie détectée',
}

export function labelFraudReason(raw: string): string | null {
  const code = raw.trim()
  if (!code) return null
  const outOfRange = /^OUT_OF_RANGE_(\d+)M$/i.exec(code)
  if (outOfRange) return `Hors de l’école (${outOfRange[1]} m)`
  const known = FRAUD_REASON_LABELS[code.toUpperCase()]
  if (known) return known
  // Code technique inconnu : jamais affiché brut.
  if (/^[A-Z0-9_]+$/.test(code)) return 'Anomalie à vérifier'
  return code
}

/** Liste (tableau ou texte « A,B ») → libellés uniques, dans l'ordre. */
export function labelFraudReasons(input: string | string[] | null | undefined): string[] {
  const parts = Array.isArray(input) ? input : (input ?? '').split(',')
  const labels: string[] = []
  for (const part of parts) {
    const label = typeof part === 'string' ? labelFraudReason(part) : null
    if (label && !labels.includes(label)) labels.push(label)
  }
  return labels
}
