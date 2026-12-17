export type DocumentIntegrityLevel = 'CERTIFIED' | 'SUSPECT' | 'REJECTED'

export type DocumentVerifyFailureReason =
  | 'INVALID_TOKEN'
  | 'INVALID_CODE'
  | 'NOT_FOUND'
  | 'SIGNATURE_MISMATCH'
  | 'DOCUMENT_INCOMPLETE'
  | 'REVOKED'
  | 'EXPIRED'
  | 'SCHOOL_INACTIVE'

export type DocumentVerifySuccess = {
  valid: true
  algorithm: string
  integrityLevel: DocumentIntegrityLevel
  docType: string
  docTypeLabel: string
  documentRef: string
  documentSerial: string
  publicVerifyCode: string
  issuedAt: string
  expiresAt: string | null
  verifiedAt: string
  studentName: string
  studentMatricule: string
  className: string | null
  academicYear: string | null
  schoolId: number
  schoolName: string
  schoolCity: string | null
  schoolAddress: string | null
  schoolPhone: string | null
  schoolEmail: string | null
  schoolLogoUrl: string | null
  hmacValid: boolean
  contentHashValid: boolean
  verifyUrl: string
  manualVerifyUrl: string
  /** Bulletin seulement (jamais le détail des notes). Absent sur un serveur plus ancien. */
  bulletin?: BulletinVerifyDetails | null
}

export type BulletinVerifyDetails = {
  termLabel: string | null
  percentage: number | null
  decisionLabel: string | null
}

export type DocumentVerifyResult =
  | DocumentVerifySuccess
  | { valid: false; reason: DocumentVerifyFailureReason }
