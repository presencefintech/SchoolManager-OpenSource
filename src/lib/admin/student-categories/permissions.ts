import type { UserRole } from '@/types/auth'

/**
 * Droits calqués sur le backend (student-categories.routes + StudentCategoryReviewService).
 * MANAGER (Gérant) exerce IT + FINANCE : il propose, il ne valide pas une baisse de frais.
 */
const REVIEWERS: ReadonlySet<UserRole> = new Set<UserRole>([
  'IT', 'FINANCE', 'MANAGER', 'ADMIN', 'PROMOTER', 'SUPER_ADMIN', 'SUPER_ADMIN_NETWORK',
])

/** Remettre « à vérifier » (aucun effet sur les frais) : pas le secrétariat seul. */
const MARKERS: ReadonlySet<UserRole> = new Set<UserRole>([
  'FINANCE', 'MANAGER', 'ADMIN', 'PROMOTER', 'SUPER_ADMIN', 'SUPER_ADMIN_NETWORK',
])

/** Valider / refuser une baisse de frais (isSchoolAdminRole côté serveur). */
const APPROVERS: ReadonlySet<UserRole> = new Set<UserRole>(['ADMIN', 'PROMOTER', 'SUPER_ADMIN', 'SUPER_ADMIN_NETWORK'])

/** Modifier le référentiel (noms, abréviations) : mêmes rôles que la configuration tarifaire. */
const REFERENTIAL_EDITORS: ReadonlySet<UserRole> = new Set<UserRole>([
  'FINANCE', 'ADMIN', 'PROMOTER', 'SUPER_ADMIN', 'SUPER_ADMIN_NETWORK',
])

const has = (set: ReadonlySet<UserRole>, role?: UserRole | null) => role != null && set.has(role)

export const canReviewCategories = (role?: UserRole | null) => has(REVIEWERS, role)
export const canMarkForReview = (role?: UserRole | null) => has(MARKERS, role)
export const canApproveCategoryChanges = (role?: UserRole | null) => has(APPROVERS, role)
export const canEditCategoryReferential = (role?: UserRole | null) => has(REFERENTIAL_EDITORS, role)
