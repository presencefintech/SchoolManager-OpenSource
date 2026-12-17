/** Règles d'affichage des actions sur une invitation staff. */
export type StaffInvitationRow = {
  id: number
  userId?: number | null
  status?: string
  verificationStep?: string
  userStatus?: string | null
}

export function canResendStaffInvitation(inv: StaffInvitationRow): boolean {
  if (!inv.userId) return false
  if (inv.userStatus === 'ACTIVE') return false
  if (inv.verificationStep === 'COMPLETED') return false
  return inv.status !== 'REVOKED'
}

export function canDeleteStaffInvitation(inv: StaffInvitationRow): boolean {
  if (inv.userStatus === 'ACTIVE') return false
  return inv.status !== 'ACCEPTED' || inv.verificationStep !== 'COMPLETED'
}

export function canSuspendStaffAccount(inv: StaffInvitationRow): boolean {
  return !!inv.userId && inv.userStatus === 'ACTIVE'
}

export function canReactivateStaffAccount(inv: StaffInvitationRow): boolean {
  return !!inv.userId && inv.userStatus === 'SUSPENDED'
}

/** Correction de coordonnées envoyée avec un renvoi d'invitation. */
export type ResendContact = { email?: string; phone?: string }

/**
 * Ne garde que ce qui change : e-mail différent de celui enregistré (normalisé en
 * minuscules), téléphone saisi. Un champ vidé garde la valeur enregistrée.
 */
export function buildResendContact(input: {
  currentEmail?: string | null
  email: string
  phone: string
}): ResendContact {
  const contact: ResendContact = {}
  const email = input.email.trim().toLowerCase()
  if (email && email !== (input.currentEmail ?? '').trim().toLowerCase()) contact.email = email
  const phone = input.phone.trim()
  if (phone) contact.phone = phone
  return contact
}
