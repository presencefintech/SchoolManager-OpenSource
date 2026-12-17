/** Champs d'un élève qui décident si son badge peut être imprimé. */
export type CardEligibilityFields = {
  status: string
  matricule?: string | null
  qrcodeHmac?: string | null
}

export function isCardEligible(student: CardEligibilityFields): boolean {
  return Boolean(student.matricule) && Boolean(student.qrcodeHmac) && student.status === 'ACTIVE'
}

/** Motif court d'un élève non actif, selon son statut réel. */
const INACTIVE_REASONS: Record<string, { reason: string; hint: string }> = {
  SUSPENDED: { reason: 'Élève bloqué', hint: 'Élève bloqué — bouton « Réactiver » sur la ligne' },
  PENDING_ENROLLMENT: {
    reason: 'Pré-inscription à approuver',
    hint: 'Pré-inscription à approuver — page Inscriptions',
  },
  DROPPED: { reason: 'Inscription refusée', hint: 'Inscription refusée — pas de carte' },
  GRADUATED: { reason: 'Élève sorti', hint: 'Élève diplômé — pas de carte' },
  INACTIVE: { reason: 'Élève sorti', hint: 'Élève inactif — pas de carte' },
}

function inactiveReason(status: string) {
  return INACTIVE_REASONS[status] ?? { reason: 'Élève non actif', hint: 'Élève non actif — voir la fiche élève' }
}

export function cardIneligibleReason(student: CardEligibilityFields): string {
  if (student.status !== 'ACTIVE') return inactiveReason(student.status).reason
  if (!student.matricule) return 'Matricule manquant'
  if (!student.qrcodeHmac) return 'QR code manquant'
  return ''
}

/** Élèves non imprimables regroupés par motif, dans l'ordre de première apparition. */
export function summarizeCardIneligibility(
  students: CardEligibilityFields[],
): { reason: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const student of students) {
    const reason = cardIneligibleReason(student)
    if (reason) counts.set(reason, (counts.get(reason) ?? 0) + 1)
  }
  return Array.from(counts, ([reason, count]) => ({ reason, count }))
}

/** Ce qu'il faut faire pour qu'un élève devienne imprimable (affiché sur sa ligne). */
export function cardIneligibleHint(student: CardEligibilityFields): string {
  if (student.status !== 'ACTIVE') return inactiveReason(student.status).hint
  if (!student.matricule) return 'Matricule manquant — à compléter dans la fiche élève'
  if (!student.qrcodeHmac) return 'QR code manquant — bouton « Générer les QR manquants » en haut de page'
  return ''
}

export type CardPrintEntitlements = {
  cardPrintingAllowed: boolean
  status: string
  contractExpiry: string | null
}

export type CardPrintLock = {
  kind: 'contract' | 'suspended' | 'pending' | 'not-activated'
  title: string
  detail: string
}

/**
 * Pourquoi l'école ne peut pas imprimer. Le serveur bloque aussi pour un contrat expiré ou
 * une école suspendue : le dire, au lieu de toujours parler d'un module non activé.
 */
export function cardPrintLock(
  entitlements: CardPrintEntitlements | undefined,
  now: Date = new Date(),
): CardPrintLock | null {
  if (!entitlements || entitlements.cardPrintingAllowed) return null
  const expired =
    entitlements.status === 'EXPIRED' ||
    (entitlements.contractExpiry != null && new Date(entitlements.contractExpiry) < now)
  if (expired) {
    return {
      kind: 'contract',
      title: 'Contrat de l’établissement expiré',
      detail: 'L’impression des badges reprendra après le renouvellement du contrat. Contacter le support.',
    }
  }
  if (entitlements.status === 'SUSPENDED') {
    return {
      kind: 'suspended',
      title: 'Établissement suspendu',
      detail: 'L’impression des badges est indisponible pendant la suspension. Contacter le support.',
    }
  }
  if (entitlements.status === 'PENDING') {
    return {
      kind: 'pending',
      title: 'Établissement en cours d’activation',
      detail: 'L’impression des badges sera disponible une fois l’établissement activé. Contacter le support.',
    }
  }
  return {
    kind: 'not-activated',
    title: "Impression des badges non activée pour l'établissement",
    detail: 'Le module cartes PVC doit être activé par le support avant la première impression.',
  }
}
