/**
 * Contrats de « Catégories à vérifier » (backend #119, #120, #121).
 * Calqués sur les retours de StudentCategoryReviewService et StudentCategoryPricingService.
 */

export type CategoryRef = { id: number; code: string; name: string; abbreviation: string | null }

// ── GET /finance/student-categories/review ──────────────────────────
export type ReviewPendingRequest = {
  id: number
  toCategory: CategoryRef
  totalBefore: number
  totalAfter: number
  createdAt: string
}

export type ReviewStudent = {
  studentId: number
  fullName: string
  matricule: string | null
  classId: number | null
  className: string | null
  category: CategoryRef | null
  needsReview: boolean
  pendingRequest: ReviewPendingRequest | null
}

export type ReviewList = {
  page: number
  pageSize: number
  total: number
  counts: { needsReview: number; pendingRequests: number }
  items: ReviewStudent[]
}

export type ReviewListQuery = {
  classId?: number
  categoryId?: number
  onlyNeedsReview?: boolean
  search?: string
  page?: number
  pageSize?: number
}

// ── POST /review/preview ────────────────────────────────────────────
export type CategoryChangePreviewItem = {
  studentId: number
  fullName: string
  matricule: string | null
  className: string | null
  fromCategory: CategoryRef | null
  toCategory: CategoryRef
  sameCategory: boolean
  totalBefore: number
  totalAfter: number
  delta: number
  paid: number
  overpayment: number
  lowersFees: boolean
  requiresApproval: boolean
  error: string | null
}

export type CategoryChangePreview = {
  sessionId: number | null
  currency: string
  toCategory: CategoryRef
  items: CategoryChangePreviewItem[]
  summary: {
    students: number
    unchanged: number
    totalBefore: number
    totalAfter: number
    delta: number
    lowering: number
    requiresApproval: number
    overpayment: number
    errors: number
  }
}

// ── POST /review/apply ──────────────────────────────────────────────
export type CategoryChangeOutcome = 'applied' | 'confirmed' | 'pending' | 'failed'

export type CategoryApplyResult = {
  applied: number
  confirmed: number
  pending: number
  failed: number
  results: Array<{ studentId: number; outcome: CategoryChangeOutcome; message?: string; requestId?: number }>
  summary: CategoryChangePreview['summary']
}

// ── GET /requests ───────────────────────────────────────────────────
export type CategoryChangeStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'

export type CategoryChangeRequest = {
  id: number
  status: CategoryChangeStatus
  student: { id: number; fullName: string; matricule: string | null; className: string | null }
  fromCategory: CategoryRef
  toCategory: CategoryRef
  totalBefore: number
  totalAfter: number
  delta: number
  currency: string
  reason: string | null
  requestedBy: { id: number; name: string | null }
  decidedBy: { id: number; name: string | null } | null
  decidedAt: string | null
  decisionNote: string | null
  createdAt: string
}

// ── GET /unpriced (#121) ────────────────────────────────────────────
export type UnpricedCategoryGroup = {
  category: CategoryRef
  classId: number
  className: string | null
  studentIds: number[]
}

export type UnpricedStudentsReport = {
  sessionId: number | null
  fallbackCategoryName: string
  studentCount: number
  groups: UnpricedCategoryGroup[]
}
