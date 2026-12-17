/** Demandes de décaissement, avances, contrôles de caisse — miroir des DTO du backend (finance lot 1). */
export type DisbursementCurrency = 'USD' | 'CDF'
export type DisbursementKind = 'EXPENSE' | 'STAFF_ADVANCE'
export type DisbursementStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID' | 'CANCELLED'
export type ApprovalLevel = 'LOCAL' | 'PROMOTER'
export type ExpenseKind = 'OPERATING' | 'INVESTMENT'
export type DocType = 'INVOICE' | 'RECEIPT' | 'QUOTE' | 'OTHER'
export type PaymentSource = 'CASH_SESSION' | 'TREASURY'

export type DisbursementDTO = {
  id: number
  uuid: string
  schoolId: number
  schoolName?: string
  number: string
  kind: DisbursementKind
  expenseKind: ExpenseKind | null
  category: string | null
  invoiceNumber: string | null
  label: string
  amount: number
  currency: DisbursementCurrency
  requesterStaffId: number | null
  requesterLabel: string
  beneficiaryKind: 'STAFF' | 'EXTERNAL'
  beneficiaryStaffId: number | null
  beneficiaryLabel: string
  advanceDeductions: Array<{ advanceId: number; amount: number }>
  status: DisbursementStatus
  requiredLevel: ApprovalLevel | null
  appliedThreshold: number | null
  createdById: number
  submittedById: number | null
  submittedAt: string | null
  decidedById: number | null
  decidedAt: string | null
  decisionNote: string | null
  cancelledById: number | null
  cancelledAt: string | null
  cancelNote: string | null
  paidById: number | null
  paidAt: string | null
  paidFromCashSessionId: number | null
  expenseId: number | null
  staffAdvanceId: number | null
  attachmentsCount: number
  /** Aucune facture ni reçu joint. */
  withoutReceipt: boolean
  createdAt: string
  updatedAt: string
}

export type AttachmentDTO = {
  id: number
  requestId: number
  docType: DocType
  contentType: string
  sizeBytes: number
  originalName: string
  uploadedById: number
  createdAt: string
}

export type DisbursementDetail = DisbursementDTO & { attachments: AttachmentDTO[] }

export type PartyInput = { staffId: number } | { name: string }
export type BeneficiaryInput = { kind: 'STAFF'; staffId: number } | { kind: 'EXTERNAL'; name: string }

export type DisbursementDraftInput = {
  kind: DisbursementKind
  expenseKind?: ExpenseKind
  category?: string
  invoiceNumber?: string | null
  label: string
  amount: number
  currency: DisbursementCurrency
  requester: PartyInput
  beneficiary: BeneficiaryInput
  advanceDeductions?: Array<{ advanceId: number; amount: number }>
}

export type StaffAdvanceDTO = {
  id: number
  schoolId: number
  requestId: number
  staffMemberId: number
  staffLabel: string
  amount: number
  currency: DisbursementCurrency
  outstanding: number
  status: 'OPEN' | 'SETTLED'
  paidAt: string
  ageDays: number
}

export type CashCheckStatus = 'NO_VARIANCE' | 'OPEN' | 'RESOLVED'
export type CashCheckDecision = 'JUSTIFIED' | 'CASHIER_LIABLE' | 'OTHER'

export type CashCheckDTO = {
  id: number
  schoolId: number
  cashSessionId: number
  countedById: number
  expectedUsd: number
  countedUsd: number
  varianceUsd: number
  expectedCdf: number
  countedCdf: number
  varianceCdf: number
  note: string | null
  status: CashCheckStatus
  decision: CashCheckDecision | null
  decidedById: number | null
  decidedAt: string | null
  decisionNote: string | null
  createdAt: string
}

export type StaffDirectoryEntry = { id: number; label: string; jobTitle: string | null }

export type OpenSessionForCheck = { id: number; openedAt: string; cashierName: string; deskName: string | null }

/** Montants par devise : les dollars et les francs ne sont jamais additionnés ni convertis. */
export type AmountByCurrency = {
  USD: { amount: number; count: number }
  CDF: { amount: number; count: number }
}

/** Vue promoteur (GET /finance/promoter-overview) — une ligne par école du périmètre. */
export type PromoterOverviewSchool = {
  schoolId: number
  schoolName: string
  collectedToday: AmountByCurrency
  collectedMonth: AmountByCurrency
  expensesPaidMonth: AmountByCurrency
  pendingRequests: AmountByCurrency
  openAdvances: AmountByCurrency
  openAdvancesOver30Days: AmountByCurrency
  openCashVariances: { count: number; varianceUsd: number; varianceCdf: number }
  uncheckedOpenSessions: number
  paidWithoutReceiptOver48h: number
}

export type PromoterOverview = {
  generatedAt: string
  timeZone: string
  schools: PromoterOverviewSchool[]
  totals: Omit<PromoterOverviewSchool, 'schoolId' | 'schoolName'>
}
