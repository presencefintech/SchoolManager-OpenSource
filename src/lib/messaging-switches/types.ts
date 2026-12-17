/** Types des interrupteurs d'envoi — miroir du backend (messaging-switch-admin.service.ts). */
export type MessagingChannelCode = 'SMS' | 'WHATSAPP' | 'PUSH' | 'EMAIL'

export type MessagePurpose =
  | 'PRESENCE_ARRIVAL_EXIT'
  | 'PRESENCE_END_OF_DAY'
  | 'PRESENCE_ABSENCE'
  | 'PRESENCE_OTHER'
  | 'STAFF_ATTENDANCE'
  | 'PAYMENT_RECEIPT'
  | 'DEBT_REMINDER'
  | 'FINANCE_OTHER'
  | 'SCHOOL_MESSAGE'
  | 'REPORTS'
  | 'AUTH_CODE'
  | 'ACCOUNT_ACCESS'
  | 'SECURITY_SYSTEM'
  | 'OTHER'

export type SwitchPurpose = MessagePurpose | 'ALL'
export type SwitchLevel = 'PLATFORM' | 'SCHOOL_LIMIT' | 'SCHOOL_ADMIN'
export type LockReason = 'PLATFORM' | 'SCHOOL_LIMIT' | 'NOT_ADJUSTABLE' | null

export type SwitchCell = {
  channel: MessagingChannelCode
  purpose: SwitchPurpose
  /** Valeur de la case à ce niveau (ligne absente = allumé). */
  enabled: boolean
  /** Ce que l'envoi applique réellement, tous niveaux confondus. */
  effective: boolean
  lockedBy: LockReason
}

export type SwitchGrid = {
  level: SwitchLevel
  schoolId: number | null
  purposes: readonly { code: MessagePurpose; label: string; adminAdjustable: boolean }[]
  cells: SwitchCell[]
}

export type SwitchToggleBody = {
  level: SwitchLevel
  schoolId: number | null
  channel: MessagingChannelCode
  purpose: SwitchPurpose
  enabled: boolean
}
