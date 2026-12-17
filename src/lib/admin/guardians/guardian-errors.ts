import axios from 'axios'
import type { UserRole } from '@/types/auth'

/** Rôles autorisés par le backend à corriger les liens parent (PR #116). */
const GUARDIAN_CORRECTORS: ReadonlySet<UserRole> = new Set<UserRole>(['IT', 'ADMIN', 'MANAGER', 'SUPER_ADMIN'])

export function canCorrectGuardians(role?: UserRole | null): boolean {
  return role != null && GUARDIAN_CORRECTORS.has(role)
}

export type PhoneConflict = {
  existingParent: { id: number; firstName: string; lastName: string; phone: string }
  linkedStudents: { id: number; name: string; className: string | null }[]
}

type ErrorBody = {
  message?: unknown
  error?: { code?: unknown; details?: { details?: unknown } | null }
}

function body(error: unknown): ErrorBody | undefined {
  if (!axios.isAxiosError(error)) return undefined
  return error.response?.data as ErrorBody | undefined
}

/** Code métier renvoyé par le backend (`error.code`). */
export function apiErrorCode(error: unknown): string | undefined {
  const code = body(error)?.error?.code
  return typeof code === 'string' ? code : undefined
}

/** Conflit « numéro déjà connu » (409 GUARDIAN_PHONE_CONFLICT), lu dans `error.details.details`. */
export function readPhoneConflict(error: unknown): PhoneConflict | null {
  if (apiErrorCode(error) !== 'GUARDIAN_PHONE_CONFLICT') return null
  const details = body(error)?.error?.details?.details as PhoneConflict | undefined
  return details?.existingParent ? details : null
}

/** Route absente du serveur : le backend n'a pas encore reçu la mise à jour (le web peut être en avance). */
export function isNotDeployed(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 404) return false
  const message = body(error)?.message
  return typeof message === 'string' && /^Route \[.*\] introuvable$/.test(message)
}
