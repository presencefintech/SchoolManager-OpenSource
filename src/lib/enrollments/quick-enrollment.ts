import { ENROLLMENT_CREATE_DEFAULTS, type EnrollmentCreateForm } from '@/lib/schemas/enrollment-create'

/**
 * Inscription rapide (« Enregistrer et inscrire le suivant »).
 *
 * Seul le contexte scolaire passe d'un élève à l'autre. Tout le reste — identité,
 * identifiants uniques (matricule, n° court, NFC), parent, frais, santé, statut —
 * repart des valeurs par défaut, pour qu'aucune donnée de l'élève précédent ne
 * fuie dans le dossier suivant.
 */
export const CARRIED_OVER_FIELDS = ['sectionId', 'optionId', 'academicYear', 'classId'] as const

export type CarriedOverField = (typeof CARRIED_OVER_FIELDS)[number]
export type EnrollmentContext = Pick<EnrollmentCreateForm, CarriedOverField>

/** Valeurs vierges, avec une copie neuve des tableaux (jamais partagés entre deux élèves). */
function freshDefaults(): EnrollmentCreateForm {
  return {
    ...ENROLLMENT_CREATE_DEFAULTS,
    explicitFeeStructureIds: [],
    studentFeeCategoryIds: [],
  }
}

/** Valeurs du formulaire pour l'élève suivant : contexte scolaire conservé, le reste vierge. */
export function buildNextEnrollmentValues(previous: EnrollmentCreateForm): EnrollmentCreateForm {
  return {
    ...freshDefaults(),
    sectionId: previous.sectionId,
    optionId: previous.optionId,
    academicYear: previous.academicYear,
    classId: previous.classId,
  }
}

/** Classe telle que renvoyée par l'API (liste ou fiche). */
export type ClassForPrefill = {
  id: number
  sectionId?: number | null
  optionId?: number | null
  academicYear?: string | null
}

/** Contexte d'inscription d'une classe, ou null si la classe est incomplète (section manquante). */
export function enrollmentContextFromClass(cls: ClassForPrefill | null | undefined): EnrollmentContext | null {
  if (!cls || !(cls.id > 0) || !(cls.sectionId && cls.sectionId > 0)) return null
  return {
    sectionId: cls.sectionId,
    optionId: cls.optionId && cls.optionId > 0 ? cls.optionId : 0,
    academicYear: cls.academicYear ?? '',
    classId: cls.id,
  }
}

/** Valeurs initiales du formulaire ouvert depuis la fiche d'une classe. */
export function buildPrefilledEnrollmentValues(context: EnrollmentContext | null | undefined): EnrollmentCreateForm {
  return context ? { ...freshDefaults(), ...context } : freshDefaults()
}

/**
 * Mémoire propre à l'élève en cours (hors react-hook-form). À remettre à zéro à
 * chaque nouvel élève, sinon un frère ou une sœur saisi juste après avec le même
 * téléphone parent ne recevrait plus le nom du parent automatiquement.
 */
export type StudentScopedMemory = {
  /** Téléphone pour lequel le nom du parent a déjà été pré-rempli. */
  lastAutofillPhone: string
  /** Dernier calcul de frais recopié dans le formulaire. */
  lastFeeSyncKey: string
}

export function freshStudentScopedMemory(): StudentScopedMemory {
  return { lastAutofillPhone: '', lastFeeSyncKey: '' }
}

/** Faut-il pré-remplir le nom du parent trouvé par son téléphone ? */
export function shouldAutofillParentName(input: {
  parentDisplayName?: string | null
  phone?: string | null
  currentName?: string | null
  lastAutofillPhone: string
}): boolean {
  if (!input.parentDisplayName) return false
  if (input.lastAutofillPhone === (input.phone ?? '')) return false
  return !input.currentName?.trim()
}

/** Champs facultatifs repliés par défaut, regroupés par bloc. */
export const COLLAPSIBLE_GROUPS = {
  identity: ['prenom', 'birthDate', 'placeOfBirth', 'nationality'],
  schooling: ['status', 'matricule', 'numeroCourt', 'nfcTagId'],
  health: ['bloodGroup', 'allergies', 'medicalNotes'],
} as const satisfies Record<string, readonly (keyof EnrollmentCreateForm)[]>

/** Un bloc replié doit s'ouvrir tout seul s'il contient une erreur de validation. */
export function groupHasError(
  group: readonly (keyof EnrollmentCreateForm)[],
  errors: Partial<Record<keyof EnrollmentCreateForm, unknown>>,
): boolean {
  return group.some((field) => errors[field] != null)
}
