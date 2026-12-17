import { newIdempotencyKey } from '@/lib/idempotency'

/**
 * Clé d'idempotence d'un envoi manuel de relances. Le serveur l'inclut dans la clé de dédoublonnage de
 * chaque famille : la même clé renvoyée (double clic, nouvel essai après une erreur réseau) ne relance pas
 * une famille déjà servie. Elle n'est renouvelée qu'après un envoi abouti.
 */
export function createSendKeyHolder(make: () => string = () => newIdempotencyKey('relance')) {
  let key: string | null = null
  return {
    take(): string {
      key ??= make()
      return key
    },
    settle(): void {
      key = null
    },
  }
}

/** Envois manuels partis alors que la famille avait atteint son plafond sur 30 jours (`capWarnings`). */
export function capWarningNote(count: number | null | undefined): string | null {
  if (!count || count <= 0) return null
  return count === 1
    ? '1 famille déjà au plafond du mois, relancée quand même'
    : `${count} familles déjà au plafond du mois, relancées quand même`
}
