import axios from 'axios'
import { apiErrorCode } from '@/lib/admin/guardians/guardian-errors'

/**
 * Lecture des erreurs de « Catégories à vérifier » en messages exploitables.
 * `refresh` = la liste affichée est périmée (un autre utilisateur est passé avant).
 */
export type CategoryErrorKind = 'conflict' | 'forbidden' | 'not-found' | 'invalid' | 'network' | 'other'

export type CategoryErrorView = { kind: CategoryErrorKind; title: string; message: string; refresh: boolean }

const BY_CODE: Record<string, Omit<CategoryErrorView, 'kind'> & { kind: CategoryErrorKind }> = {
  CATEGORY_CHANGE_REQUEST_CLOSED: {
    kind: 'conflict',
    title: 'Déjà traitée',
    message: 'Un autre administrateur a déjà traité cette demande. La liste a été mise à jour.',
    refresh: true,
  },
  CATEGORY_CHANGED_MEANWHILE: {
    kind: 'conflict',
    title: 'Catégorie modifiée entre-temps',
    message: 'La catégorie de l’élève a changé depuis l’aperçu ou la demande. Relancez l’aperçu.',
    refresh: true,
  },
  CATEGORY_CHANGE_REASON_REQUIRED: {
    kind: 'invalid',
    title: 'Motif requis',
    message: 'Indiquez un motif d’au moins 3 caractères.',
    refresh: false,
  },
  FEE_WAIVER_APPROVAL_REQUIRED: {
    kind: 'forbidden',
    title: 'Validation réservée',
    message: 'Seul un Admin ou le Promoteur valide une baisse de frais.',
    refresh: false,
  },
  STUDENT_CATEGORY_DUPLICATE: {
    kind: 'conflict',
    title: 'Écriture déjà utilisée',
    message: 'Cette abréviation ou équivalence désigne déjà une autre catégorie de l’école.',
    refresh: true,
  },
  STUDENT_IDS_TOO_MANY: {
    kind: 'invalid',
    title: 'Trop d’élèves',
    message: 'Au plus 100 élèves à la fois : traitez la sélection classe par classe.',
    refresh: false,
  },
}

function serverMessage(error: unknown): string | null {
  if (!axios.isAxiosError(error)) return null
  const message = (error.response?.data as { message?: unknown } | undefined)?.message
  return typeof message === 'string' && message.trim() ? message : null
}

export function describeCategoryError(error: unknown): CategoryErrorView {
  const code = apiErrorCode(error)
  if (code && BY_CODE[code]) {
    const known = BY_CODE[code]
    // Le message du serveur est plus précis pour les doublons (il nomme la catégorie).
    if (code === 'STUDENT_CATEGORY_DUPLICATE') return { ...known, message: serverMessage(error) ?? known.message }
    return known
  }
  if (!axios.isAxiosError(error)) {
    return { kind: 'other', title: 'Erreur', message: 'Une erreur inattendue est survenue.', refresh: false }
  }
  if (!error.response) {
    return {
      kind: 'network',
      title: 'Connexion perdue',
      message: 'Le serveur ne répond pas. Rien n’a été enregistré si aucune confirmation ne s’est affichée : réessayez.',
      refresh: false,
    }
  }
  const status = error.response.status
  const message = serverMessage(error)
  if (status === 403) {
    return { kind: 'forbidden', title: 'Action non autorisée', message: message ?? 'Votre rôle ne permet pas cette action.', refresh: false }
  }
  if (status === 404) {
    return { kind: 'not-found', title: 'Introuvable', message: message ?? 'Cet élément n’existe plus.', refresh: true }
  }
  if (status === 409) {
    return { kind: 'conflict', title: 'Conflit', message: message ?? 'Les données ont changé : la liste a été mise à jour.', refresh: true }
  }
  if (status === 400 || status === 422) {
    return { kind: 'invalid', title: 'Saisie refusée', message: message ?? 'Vérifiez les informations saisies.', refresh: false }
  }
  return { kind: 'other', title: 'Échec', message: message ?? 'Le serveur a rencontré une erreur. Réessayez.', refresh: false }
}
