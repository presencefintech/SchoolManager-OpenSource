/** Clés de cache partagées entre la page « Familles à vérifier » et le menu (pastille sans appel réseau). */
export const familiesAnomaliesKey = (includeDismissed: boolean) => ['admin', 'families', 'anomalies', includeDismissed] as const

const UNAVAILABLE_FLAG = 'pf:families-unavailable'

/** La route n'existe pas encore sur le serveur (web en avance) : masquer l'entrée pour la session. */
export function markFamiliesUnavailable(): void {
  if (typeof window !== 'undefined') window.sessionStorage.setItem(UNAVAILABLE_FLAG, '1')
}

export function isFamiliesUnavailable(): boolean {
  return typeof window !== 'undefined' && window.sessionStorage.getItem(UNAVAILABLE_FLAG) === '1'
}
