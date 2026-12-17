import type { BulkJobProgress } from '@/lib/admin/api/deliberations.api'

const GENERIC_FAILURE =
  'Le traitement n’a pas pu aboutir. Vérifiez que les notes de la classe sont complètes, puis réessayez.'
const GENERIC_ZIP_FAILURE =
  'La génération de l’archive a échoué. Vérifiez l’activation SuperAdmin et les notes, puis réessayez.'

/**
 * Message affiché quand une tâche échoue : la cause donnée par le serveur
 * (ex. « Aucun coefficient de matière configuré… »), sinon un texte générique.
 */
export function progressFailureMessage(progress: BulkJobProgress | null, isZip: boolean): string {
  const serverMessage = progress?.message?.trim() || progress?.errors?.find((e) => e.message?.trim())?.message.trim()
  if (serverMessage) return serverMessage
  return isZip ? GENERIC_ZIP_FAILURE : GENERIC_FAILURE
}
