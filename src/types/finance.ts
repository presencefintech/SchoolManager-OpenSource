import type { AmountByCurrency } from '@/lib/finance/disbursements/types'
export interface FinancePerformance {
  monthlyRevenue: number
  projectedRevenue: number
  collectionEfficiency: number
  arpu: number
  digitalAdoption: number
}

export interface FinanceAuditData {
  pendingVerifications: number
  daysSalesOutstanding: number
  suspiciousActivity: boolean
  isBenfordValid: boolean
  highRiskProfiles: RiskEntry[]
  highRiskCount?: number
  devianceLevel?: number
}

export interface FinanceTreasury {
  totalUnpaid: number
  badDebtEstimate: number
}

export interface ExecutiveDashboard {
  performance: FinancePerformance
  audit: FinanceAuditData
  treasury: FinanceTreasury
}

/** @deprecated Use FinanceIntegrityScan from `@/types/admin` (F-05 normalizer). */
export type IntegrityReport = import('@/types/admin').FinanceIntegrityScan

export interface DebtorEntry {
  studentId?: number
  firstName: string
  lastName: string
  className?: string
  balance: number
  totalDue?: number
  totalPaid?: number
  lastPaymentDate?: string
}

export interface RiskEntry {
  studentId?: number
  id?: number
  firstName?: string
  lastName?: string
  prenom?: string | null
  postnom?: string | null
  /** Nom déjà formaté (API legacy / audit) */
  studentName?: string
  matricule?: string | null
  tuitionBalance?: number
  balance?: number
  feesBalance?: number
  debtAmount?: number
  fraudAlertCount?: number
  riskLevel?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
  riskScore?: number
  className?: string | null
  _count?: { presences: number }
}

export interface DailyCashEntry {
  method?: string
  _sum?: { amount: number }
  _count?: { id: number }
}

export type CollectionReport = Record<string, number | string | null>

/** GET /finance/payments/analytics/collection?sessionId= */
export interface CollectionAnalyticsSummary {
  monthlyRevenue: number
  growth: number
  collectionEfficiency: number
  totalReceivables: number
}

export type DeskReminderLine = {
  studentId: number
  studentName: string
  feeLabel: string
  amountUsd: number
  amountLabel: string
  amountCdfLabel?: string | null
}

export type DeskReminderRow = {
  studentId: number
  studentIds?: number[]
  studentName: string
  parentName: string | null
  childCount?: number
  className: string | null
  balanceUsd: number
  balanceLabel: string
  balanceCdfLabel: string | null
  phoneLabel: string | null
  phoneMasked: string | null
  whatsappUrl: string | null
  smsUrl?: string | null
  preferredChannel?: 'whatsapp' | 'sms'
  hasSmartphone?: boolean
  message: string
  overdue?: boolean
  lines?: DeskReminderLine[]
  /** Promesse de paiement active de la famille. */
  promiseActive?: { id: number; promisedDate: string } | null
  /** Plafond de relances sur 30 jours atteint (un envoi manuel part quand même et compte). */
  capReached?: boolean
  /** Relances reçues par la famille sur 30 jours (même comptage que le plafond). */
  remindersLast30Days?: number
  /** Dernière relance comptée (ISO). */
  lastReminderAt?: string | null
}

export type DeskReminderList = {
  dueToday: boolean
  campaignKey: string
  reason: 'ready' | 'disabled' | 'off-schedule' | 'no-policy'
  remindedToday: number
  total: number
  totalUsd: number
  totalLabel: string
  totalCdfLabel: string | null
  missingPhone: number
  nextReminderOn: string | null
  deadlineDay?: number | null
  deadlinePassed?: boolean
  digest: string | null
  /** Plafond de l'école sur 30 jours ; null = sans plafond. */
  maxPer30Days?: number | null
  messagingReady?: boolean
  smsProviderReady?: boolean
  rows: DeskReminderRow[]
}

export type DeskReminderDispatch = {
  mode: 'api' | 'manual' | 'failed'
  messagingReady: boolean
  queued: number
  failed: number
  skippedInvalidPhone: number
  skippedAlreadySent: number
  /** Familles relancées alors qu'elles avaient atteint le plafond sur 30 jours. */
  capWarnings?: number
  error: string | null
}

/** GET /finance/dashboard/guichet */
export interface GuichetDashboard {
  date: string
  currentAcademicSessionId: number | null
  collectionsToday: {
    total: number
    count: number
    byMethod: { method: string; amount: number; count: number }[]
  }
  cashPace?: {
    todayUsd: number
    yesterdayUsd: number
    weekUsd: number
  }
  classRanking?: Array<{
    classId: number
    className: string
    level: string | null
    studentCount: number
    expectedUsd: number
    paidUsd: number
    collectionRatePct: number
  }>
  network?: {
    groupId: number | null
    groupName: string | null
    isPaymentHub: boolean
    canCollectCrossSite: boolean
    sitesCount: number
    crossSiteToday: { amount: number; count: number }
    byEnrollmentCampusToday: Array<{
      enrollmentSchoolId: number
      enrollmentSchoolName: string
      amount: number
      count: number
    }>
  } | null
  pendingVerifications: number
  pendingRefunds: number
  approvedRefundsAwaitingProcess: number
  gatewayRefundsProcessing: number
  openCashSession: CashSession | null
  closingFinalizedToday: boolean
}

export interface CashSession {
  id: number
  status: 'OPEN' | 'CLOSED'
  /** Alias UI historique — préférer openingFloat (API). */
  openingBalance?: number
  openingFloat?: number
  closingBalance?: number
  closingCounted?: number | null
  cashCollected?: number
  expectedCash?: number | null
  variance?: number | null
  currency?: string
  openedAt: string
  closedAt?: string | null
  notes?: string | null
  openNotes?: string | null
  closeNotes?: string | null
  totalCollected?: number
  transactionCount?: number
  cashierId?: number
  openedById?: number
  cashierName?: string
  cashDeskId?: number | null
  cashDesk?: CashDesk | null
  forceClosed?: boolean
  forceClosedById?: number | null
  forceCloseReason?: string | null
  adminReviewedAt?: string | null
  adminReviewNotes?: string | null
  correctionUnlockedUntil?: string | null
  openingFloatCdf?: number | null
  openingSheet?: CashDenominationSheet | CashDenominationSheet[] | null
  closingSheet?: CashDenominationSheet | CashDenominationSheet[] | null
  fxRateAtClose?: number | null
  ledger?: { movements: CashLedgerMovement[] }
  ledgerTotals?: CashLedgerTotals
  promoterSubmission?: PromoterSubmission | null
  submittedToPromoter?: boolean
  promoterAcknowledged?: boolean
  summary?: CashSessionSummary
}

export type CashDeskSpecialty = 'ENROLLMENT' | 'TUITION' | 'MOBILE_MONEY' | 'GENERAL'

export interface CashDesk {
  id: number
  uuid?: string
  schoolId?: number
  code: string
  name: string
  specialty: CashDeskSpecialty
  sortOrder?: number
  isActive?: boolean
  printerHint?: string | null
  locationHint?: string | null
  notes?: string | null
  allowedChannels?: SchoolPaymentChannelKey[] | null
  assignedUserIds?: number[]
  resolvedChannels?: SchoolPaymentChannelKey[]
  canOpen?: boolean
  occupiedBy?: { cashierId: number; cashierName: string } | null
}

export type CashDeskLiveMethods = {
  cashUsd: number
  cashCdf: number
  mobileMoney: number
  bank: number
  card: number
  other: number
  count: number
  collectedUsd?: number
  cashCdfConsolidatedUsd?: number
  consolidatedUsd?: number
  consolidatedCdf?: number
  fxRate?: number
}

export type CashDrawerReconciliation = {
  openingFloatUsd: number
  cashCollectedUsd: number
  pettyCashUsd: number
  ledgerNetUsd: number
  expectedCashUsd: number
  countedUsd: number | null
  varianceUsd: number | null
  formula: string
  alert: 'NONE' | 'WARN' | 'DANGER'
  alertLabel: string | null
}

export type CashDeskLiveRow = {
  desk: CashDesk
  session: {
    id: number
    status: 'OPEN' | 'CLOSED'
    openedAt: string
    closedAt: string | null
    cashierId: number
    cashierName: string | null
    openingFloat: number
    cashCollected: number
    expectedCash: number
    closingCounted: number | null
    variance: number | null
    forceClosed: boolean
    forceClosedByName: string | null
    adminReviewedAt: string | null
    correctionUnlockedUntil: string | null
    reconciliation?: CashDrawerReconciliation | null
  } | null
  methods: CashDeskLiveMethods
}

export type CashDeskLiveSnapshot = {
  date: string
  generatedAt: string
  currency: string
  multiCounterEnabled?: boolean
  openDesks: number
  deskCount: number
  schoolTotals: CashDeskLiveMethods & {
    unassignedCount?: number
    unassignedUsd?: number
  }
  recentPayments?: {
    id: number
    amount: number
    method: string
    reference: string
    paidAt: string
    studentId: number | null
    studentName: string | null
    cashierId: number | null
    cashierName: string | null
    cashDesk: { id: number; name: string } | null
  }[]
  varianceAlertCount: number
  desks: CashDeskLiveRow[]
}

export type SchoolPaymentChannelKey =
  | 'CASH_USD'
  | 'CASH_CDF'
  | 'ORANGE_MONEY'
  | 'MPESA'
  | 'AIRTEL_MONEY'
  | 'BANK'
  | 'CARD'

export type SchoolPaymentChannelCatalogItem = {
  key: SchoolPaymentChannelKey
  method: 'CASH' | 'ORANGE_MONEY' | 'MPESA' | 'AIRTEL_MONEY' | 'BANK' | 'CARD'
  tenderCurrency?: 'USD' | 'CDF'
  label: string
  needsPhone: boolean
  enabled: boolean
}

export type SchoolCashOps = {
  multiCounterEnabled: boolean
  channels: Record<SchoolPaymentChannelKey, boolean>
  catalog: SchoolPaymentChannelCatalogItem[]
  enabledMethods: Array<'CASH' | 'ORANGE_MONEY' | 'MPESA' | 'AIRTEL_MONEY' | 'BANK' | 'CARD'>
  desks: CashDesk[]
  cashiers?: { id: number; name: string; email?: string | null }[]
}

export type CashDenominationLine = { denom: number; count: number }
export type CashDenominationSheet = {
  currency: string
  lines: CashDenominationLine[]
  total: number
}

export interface CashSessionSummary {
  id?: number
  status?: 'OPEN' | 'CLOSED'
  session: CashSession
  byMethod: { method: string; amount: number; count: number }[]
  totalCollected: number
  transactionCount: number
  openingFloat?: number
  openingBalance?: number
  cashCollected?: number
  expectedCash?: number
  currency?: string
  cashierName?: string
  cashierId?: number
  notes?: string | null
  recentPayments?: {
    id: number
    amount: number
    currency: string
    method: string
    status: string
    reference: string
    studentName: string
    createdAt: string
  }[]
  durationMinutes?: number
  variance?: number | null
  closingCounted?: number | null
  ledger?: { movements: CashLedgerMovement[] }
  ledgerTotals?: CashLedgerTotals
  dualTotals?: {
    cashUsd: number
    cashCdf: number
    cashCdfInUsd?: number
    fxRate?: number
  }
  reconciliation?: {
    pettyCashUsd?: number
    openingFloatUsd?: number
    expectedCashUsd?: number
    cashCollectedUsd?: number
  }
}

export interface CashSessionHistoryPage {
  data: CashSession[]
  total: number
  page: number
  lastPage: number
}

export type CashFloatPolicy = {
  defaultOpeningFloat: number
  minOpeningFloat: number
  maxOpeningFloat: number
  enableDualCurrencyFloat: boolean
  defaultOpeningFloatCdf: number
  minOpeningFloatCdf: number
  maxOpeningFloatCdf: number
  requireDenominationOnOpen: boolean
  suggestFromLastClose: boolean
  suggestBalancedAverage: boolean
  balancedAverageWindow: number
  balancedVarianceTolerance: number
}

export type OpeningFloatSuggestion = {
  suggested: number
  source: 'LAST_CLOSE' | 'BALANCED_AVERAGE' | 'SCHOOL_DEFAULT'
  /** true : ce caissier doit reprendre le montant de sa dernière clôture. */
  lockedToLastClose?: boolean
  label: string
  currency: string
  suggestedCdf: number | null
  pendingPromoterReview?: {
    cashSessionId: number
    variance: number
    blocking: false
    message: string
  } | null
  policy: CashFloatPolicy
  alternatives: Array<{
    amount: number
    source: 'LAST_CLOSE' | 'BALANCED_AVERAGE' | 'SCHOOL_DEFAULT'
    label: string
  }>
  lastClose: {
    sessionId: number
    closingCounted: number
    /** Fond laissé dans le tiroir, repris à l'ouverture suivante (backend récent). */
    carriedFloat?: number
    variance: number | null
    closedAt: string | null
    openingFloatCdf: number | null
  } | null
  balancedAverage: {
    amount: number
    sampleSize: number
  } | null
}

export type CashLedgerMovementType = 'VERSEMENT' | 'RENFLOUEMENT' | 'RETRAIT_TRESORERIE'

export type CashLedgerMovement = {
  id: string
  type: CashLedgerMovementType
  amount: number
  amountCdf?: number | null
  at: string
  byUserId: number
  byUserName?: string
  note?: string | null
  ref?: string | null
}

export type CashLedgerTotals = {
  versements: number
  renflouements: number
  retraits: number
  netUsd: number
  versementsCdf: number
  renflouementsCdf: number
  retraitsCdf: number
}

export type CashFundTraceability = {
  generatedAt: string
  kpis: {
    openTillCount: number
    floatOutstandingUsd: number
    floatOutstandingCdf: number
    cashInTillsUsd: number
    versementCountOpenSessions: number
    varianceWindowDays: number
    shortCount: number
    overCount: number
    absVarianceSum: number
    pendingPromoterReviews?: number
  }
  openSessions: Array<
    CashSession & {
      durationMinutes?: number
      ledgerTotals?: CashLedgerTotals
      ledger?: { movements: CashLedgerMovement[] }
    }
  >
  varianceLedger: Array<
    CashSession & {
      varianceStatus?: 'BALANCED' | 'OVER' | 'SHORT'
    }
  >
  promoterInbox?: Array<
    CashSession & {
      promoterSubmission?: PromoterSubmission | null
      submittedToPromoter?: boolean
      promoterAcknowledged?: boolean
    }
  >
}

export type PromoterSubmission = {
  submittedAt: string
  submittedById: number
  submittedByName: string
  note?: string | null
  snapshot: {
    verdictTitle: string
    verdictTone: 'ok' | 'warn' | 'danger'
    totalSession: number
    paymentCount: number
    cashCollected: number
    versements: number
    variance: number | null
    expectedCash: number
    collectionRatePct: number
    outstanding: number
    debtorCount: number
  }
  acknowledgedAt?: string | null
  acknowledgedById?: number | null
  acknowledgedByName?: string | null
}

export type SchoolDayDigest = {
  date: string
  schoolName: string
  currency: string
  totals: {
    collected: number
    paymentCount: number
    cash: number
    digital: number
    bank: number
    sessionCount: number
    closedCount: number
    openCount: number
    shortCount: number
    overCount: number
    balancedCount: number
    versements: number
    absVariance: number
    pendingPromoterReviews: number
  }
  byMethod: Array<{ label: string; amount: number; count: number; sharePct: string }>
  sessions: Array<{
    id: number
    cashierName: string
    status: string
    collected: number
    cashCollected: number
    variance: number | null
    varianceStatus: string | null
    submitted: boolean
    acknowledged: boolean
    verdict: string | null
  }>
  whatsappText: string
  pitchLine: string
}

export type DemoValueCard = {
  key: string
  label: string
  value: string
  hint: string
  tone: 'ok' | 'warn' | 'danger' | 'neutral'
  salesNarrative: string
  href?: string
}

export type DemoValuePanel = {
  schoolName: string
  generatedAt: string
  headline: string
  cards: DemoValueCard[]
  closingPitch: string
}

export type GoLiveReadiness = {
  schoolId: number
  score: number
  ready: boolean
  completedCount: number
  totalCount: number
  nextAction: string | null
  checks: Array<{
    key: string
    label: string
    status: 'DONE' | 'PENDING' | 'BLOCKED'
    detail: string
  }>
  salesNarrative: string
}

export type WeeklyPromoterDigest = {
  from: string
  to: string
  label: string
  schoolName: string
  currency: string
  totals: {
    collected: number
    paymentCount: number
    cash: number
    digital: number
    bank: number
    shortCount: number
    overCount: number
    absVariance: number
    pendingPromoterReviews: number
    closedSessions: number
  }
  whatsappText: string
  pitchLine: string
  dayDigests: Array<{ date: string; collected: number; paymentCount: number }>
}

export interface RefundRequest {
  id: number
  uuid?: string
  paymentId: number
  amount: number
  reason: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'PROCESSED' | 'FAILED' | 'CANCELLED' | 'SYNCED'
  reviewNotes?: string
  reviewedAt?: string
  processedAt?: string
  createdAt: string
  requestedBy?: { id: number; name: string } | null
  reviewedBy?: { id: number; name: string } | null
  gateway?: {
    provider?: string
    refundRef?: string
    status?: string
    correlationId?: string
  }
  payment?: {
    reference?: string
    method?: string
    channel?: string
    studentName?: string
    matricule?: string
  }
}

export interface FinanceStudentResult {
  id: number
  name: string
  matricule: string
  className: string | null
  sectionName?: string | null
  optionName?: string | null
  feesBalance?: number
  schoolId?: number
  schoolName?: string
  isCrossSite?: boolean
}

export interface NetworkSite {
  id: number
  name: string
  city: string | null
  isPaymentHub: boolean
  isCurrentSite: boolean
}

export interface NetworkContext {
  groupId: number | null
  groupName: string | null
  collectionSiteId: number
  collectionSiteName: string
  isPaymentHub: boolean
  canCollectCrossSite?: boolean
  sites: NetworkSite[]
  ops?: {
    /** byCurrency : $ et FC séparés (serveur #145) ; `amount` mélange les devises (compatibilité). */
    collectedToday: { amount: number; count: number; byCurrency?: AmountByCurrency }
    crossSiteToday: { amount: number; count: number; byCurrency?: AmountByCurrency }
    byEnrollmentCampusToday: Array<{
      enrollmentSchoolId: number
      enrollmentSchoolName: string
      amount: number
      count: number
    }>
    crossSiteMonth: { amount: number; count: number; byCurrency?: AmountByCurrency }
    canCollectCrossSite: boolean
  }
}

export interface NetworkTreasurySite extends NetworkSite {
  sessionOpen: boolean
  cashSessionId: number | null
  cashInDrawer: number
  drawerCurrency: string
  sessionOpenedAt: string | null
  cashierName: string | null
  collectedToday: number
  paymentCountToday: number
  collectedMonth: number
  paymentCountMonth: number
  /** Encaissé par devise : à afficher à la place des montants mélangés. */
  collectedTodayByCurrency?: AmountByCurrency
  collectedMonthByCurrency?: AmountByCurrency
  cashToday: number
  mobileToday: number
  lastPaymentAt: string | null
  studentCount: number
  debtorCount: number
  feesPaid: number
  feesBalance: number
  collectionRate: number
  pendingSms: number
  presentToday: number
  shareOfGroupPct: number
  collectedYesterday?: number
  vsYesterdayPct?: number | null
  collected7d?: number
  avgTicketToday?: number
  digitalSharePct?: number
  attendanceRate?: number
  lastClosedAt?: string | null
  healthScore?: number
  minutesSinceLastPayment?: number | null
  sessionOpenMinutes?: number | null
  oldestPendingSmsMinutes?: number | null
}

export interface NetworkTreasuryAlert {
  code: string
  severity: 'info' | 'warn' | 'critical'
  message: string
  schoolId?: number
  schoolName?: string
}

export interface NetworkTreasuryMethodSplit {
  method: string
  amount: number
  count: number
}

export interface NetworkTreasuryLeader {
  schoolId: number
  schoolName: string
  value: number
}

export interface NetworkTreasuryLive {
  groupId: number | null
  groupName: string | null
  generatedAt: string
  sites: NetworkTreasurySite[]
  totals: {
    collectedToday: number
    paymentCountToday: number
    collectedMonth: number
    paymentCountMonth: number
    collectedTodayByCurrency?: AmountByCurrency
    collectedMonthByCurrency?: AmountByCurrency
    cashToday: number
    mobileToday: number
    sitesOpen: number
    siteCount: number
    studentCount: number
    debtorCount: number
    feesPaid: number
    feesBalance: number
    collectionRate: number
    pendingSms: number
    presentToday: number
    collectedYesterday?: number
    vsYesterdayPct?: number | null
    collected7d?: number
    avgTicketToday?: number
    digitalSharePct?: number
    attendanceRate?: number
    healthScore?: number
    oldestPendingSmsMinutes?: number | null
    focusSchoolId?: number | null
    focusSchoolName?: string | null
  }
  methodsToday: NetworkTreasuryMethodSplit[]
  alerts: NetworkTreasuryAlert[]
  leaders?: {
    topCollector: NetworkTreasuryLeader | null
    weakestRate: NetworkTreasuryLeader | null
    bestHealth: NetworkTreasuryLeader | null
  }
}

export type NetworkOpsSeverity = 'critical' | 'warn' | 'info'

export type NetworkOpsQueueKind =
  | 'SMS_PENDING'
  | 'SMS_REJECTED'
  | 'ROLL_MISSING'
  | 'ROLL_DRAFT'
  | 'TILL_CLOSED'
  | 'SILENT_SITE'
  | 'OPEN_NO_CASH'
  | 'PRESENT_UNPAID'

export interface NetworkOpsRollMissing {
  schoolId: number
  schoolName: string
  classId: number
  className: string
  status: 'MISSING' | 'DRAFT' | string
  teacherName?: string | null
  waitingMinutes?: number | null
}

export interface NetworkOpsSmsPending {
  id: number
  schoolId: number
  schoolName: string
  studentName: string
  amount: number
  currency?: string
  provider: string
  waitingMinutes: number
  severity?: NetworkOpsSeverity
}

export interface NetworkOpsPresentUnpaid {
  schoolId: number
  schoolName: string
  studentId: number
  studentName: string
  matricule?: string
  className: string | null
  feesBalance: number
}

export interface NetworkOpsTillClosed {
  schoolId: number
  schoolName: string
}

export interface NetworkOpsQueueItem {
  id: string
  kind: NetworkOpsQueueKind
  severity: NetworkOpsSeverity
  schoolId: number
  schoolName: string
  title: string
  detail: string
  ageMinutes: number | null
  href: string
}

export interface NetworkOpsSiteDigest {
  schoolId: number
  schoolName: string
  isPaymentHub: boolean
  actionCount: number
  rollsMissing: number
  pendingSms: number
  presentUnpaid: number
  tillClosed: boolean
  silent: boolean
  openNoCash: boolean
  oldestSmsMinutes: number | null
}

export interface NetworkOpsNextAction {
  title: string
  detail: string
  severity: NetworkOpsSeverity
  href: string
}

export interface NetworkOpsBriefing {
  groupId: number | null
  groupName: string | null
  generatedAt: string
  date?: string
  summary: {
    classesWithoutSheet: number
    pendingSms: number
    presentUnpaid: number
    tillsClosed: number
    silentSites?: number
    rejectedSmsToday?: number
    openNoCash?: number
    actionCount: number
    criticalCount?: number
    oldestSmsMinutes?: number | null
  }
  nextAction?: NetworkOpsNextAction | null
  queue?: NetworkOpsQueueItem[]
  sites?: NetworkOpsSiteDigest[]
  classesWithoutSheet: NetworkOpsRollMissing[]
  pendingSms: NetworkOpsSmsPending[]
  presentUnpaid: NetworkOpsPresentUnpaid[]
  tillsClosed: NetworkOpsTillClosed[]
  silentSites?: NetworkOpsTillClosed[]
  rejectedSmsToday?: Array<{
    id: number
    schoolId: number
    schoolName: string
    studentName: string
    amount: number
    currency: string
    reason: string | null
  }>
  whatsappText: string
}

export interface NetworkClearingPosition {
  enrollmentSchoolId: number
  enrollmentSchoolName: string
  /** Encaissé au hub pendant la période pour des élèves de ce campus. */
  amountDueToCampus: number
  paymentCount: number
  currency: string
  direction: 'HUB_OWES_CAMPUS'
  /** Reversé à ce campus jusqu'à la fin de la période (annulations exclues). */
  settledToDate?: number
  /** Encaissé cumulé − reversé cumulé ; négatif si trop reversé. */
  balance?: number
  /** Reste à reverser à la fin de la période (même calcul que l'écran direction). */
  outstanding?: number
}

export interface NetworkClearing {
  groupId: number
  groupName: string
  collectionSiteId: number
  collectionSiteName: string
  isPaymentHub: boolean
  period: { from: string; to: string }
  currency: string
  localCollected: { amount: number; count: number }
  /** `outstanding` : reste à reverser (devise principale) à la fin de la période. */
  crossSiteTotal: { amount: number; count: number; outstanding?: number }
  positions: NetworkClearingPosition[]
  summaryLabel: string
}

export interface FeeStructure {
  id: number
  label: string
  amount: number
  description?: string
  classId?: number
  dueDate?: string
}

export interface PendingPayment {
  id: number
  amount: number
  method: string
  reference?: string
  comment?: string
  status: string
  createdAt: string
  createdById?: number
  student?: {
    id: number
    firstName: string
    lastName: string
    matricule?: string
    class?: { name: string }
  }
}

export interface StudentWallet {
  balance: number
  totalPaid: number
  totalDue: number
  totalFees?: number
  feesPaid?: number
  lastPaymentAt?: string
  enrollmentSchoolId?: number
  enrollmentSchoolName?: string | null
  collectionSchoolId?: number
  collectionSchoolName?: string | null
  isCrossSite?: boolean
  transactions?: { id: number; amount: number; method: string; status: string; createdAt: string; reference?: string; currency?: string }[]
  recentPayments?: { id: number; amount: number; method: string; status: string; createdAt: string; reference?: string; currency?: string }[]
  moratorium?: {
    active: boolean
    type?: string | null
    endDate?: string | null
  }
}

export interface ClosingPreview {
  date: string
  totalCash: number
  totalByMethod: Record<string, number>
  sessionId?: number
  transactionCount: number
  pendingCount: number
  canFinalize: boolean
}

// ── Échéancier élève (FeeBillingScheduleService / OpenAPI StudentFeeScheduleDto) ──

export type FeeScheduleLineStatus = 'PAID' | 'PARTIALLY_PAID' | 'DUE' | 'UPCOMING' | 'OVERDUE'

export type FeeBillingPeriod = 'ONE_TIME' | 'MONTHLY' | 'TERM' | 'ANNUAL'

/** Mois facturé YYYY-MM */
export type MonthYear = string

export interface FeeScheduleLineDto {
  /** null = échéance sans barème (« Créer un frais ») : se règle via `obligationId`. */
  feeStructureId: number | null
  /** Dette réglée par une échéance sans barème ; null pour une ligne de barème. */
  obligationId?: number | null
  categoryId: number
  categoryCode: string | null
  categoryName: string
  billingPeriod: FeeBillingPeriod
  amount: number
  amountPaid?: number
  amountRemaining?: number
  currency: string
  monthYear: MonthYear | null
  dueDate: string | null
  status: FeeScheduleLineStatus
  paid: boolean
  baseAmount?: number
  /** Category Fee Engine V2 — montant grille avant remise */
  grossAmount?: number
  /** Category Fee Engine V2 — total des remises appliquées */
  discountAmount?: number
  /** Category Fee Engine V2 — montant net dû */
  netAmount?: number
  attributionSource?: 'AUTOMATIC' | 'ASSIGN' | 'OVERRIDE' | 'EXEMPT'
  attributionReason?: string | null
}

/** Catégorie tarifaire élève — Category Fee Engine V2 */
export type StudentCategory =
  | 'STANDARD'
  | 'NEW_STUDENT'
  | 'STAFF_CHILD'
  | 'SCHOLARSHIP'
  | 'SIBLING_DISCOUNT'

export type FeeDiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT'

export type FeeGridRule = {
  id: number
  schoolId: number
  feeCategoryId: number
  sessionId: number | null
  sectionId: number | null
  optionId: number | null
  classId: number | null
  studentCategory: StudentCategory
  /** Catégorie élève dynamique de l'école (prioritaire sur l'enum quand renseignée) */
  studentFeeCategoryId?: number | null
  amount: number | string
  currency: string
  dueDate: string | null
  isActive: boolean
  feeStructureId: number | null
  createdAt?: string
  updatedAt?: string
}

export type FeeDiscountPolicy = {
  id: number
  schoolId: number
  name: string
  discountType: FeeDiscountType
  value: number | string
  appliesToCategory: StudentCategory
  /** Libellé dynamique (prioritaire sur l’enum si renseigné) */
  appliesToCustomLabel?: string | null
  /** Catégorie élève dynamique de l'école (prioritaire sur l'enum et le libellé) */
  studentFeeCategoryId?: number | null
  feeCategoryId: number | null
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export type FeeCatalogV2Category = {
  id: number
  name: string
  code: string
  description?: string | null
  billingPeriod?: FeeBillingPeriod
  dueDayOfMonth?: number | null
  displayOrder?: number
  isActive?: boolean
}

export type {
  FeeAutoRule,
  FeeCategoryStackMode,
  StudentFeeCategory,
  StudentFeeCategoryInput,
  StudentFeeCategoryList,
} from '@/types/admin'

export type FeeCatalogV2 = {
  categories: FeeCatalogV2Category[]
  gridRules: FeeGridRule[]
  discountPolicies: FeeDiscountPolicy[]
  studentFeeCategories?: import('@/types/admin').StudentFeeCategory[]
}

export type UpsertFeeCatalogV2Payload = {
  categories?: Array<{
    id?: number
    name: string
    code: string
    description?: string | null
    isActive?: boolean
  }>
  gridRules?: Array<{
    id?: number
    feeCategoryId: number
    sessionId?: number | null
    sectionId?: number | null
    optionId?: number | null
    classId?: number | null
    classLevelId?: number | null
    studentCategory?: StudentCategory
    studentFeeCategoryId?: number | null
    amount: number | string
    currency?: string
    dueDate?: string | Date | null
    feeStructureId?: number | null
    isActive?: boolean
  }>
  discountPolicies?: Array<{
    id?: number
    name: string
    discountType: FeeDiscountType
    value: number | string
    appliesToCategory?: StudentCategory
    studentFeeCategoryId?: number | null
    appliesToCustomLabel?: string | null
    feeCategoryId?: number | null
    isActive?: boolean
  }>
}

export type StudentFeeObligationLine = {
  id: number
  feeCategoryId: number
  grossAmount: number
  discountAmount: number
  netAmount: number
  currency: string
  status: 'OPEN' | 'SUPERSEDED' | 'CANCELLED'
  manualDiscount?: {
    type: FeeDiscountType
    value: number
    reason: string
  } | null
}

export type CalculateObligationsResult = {
  studentId: number
  sessionId: number
  studentCategory: StudentCategory
  customCategoryLabel?: string | null
  obligations: StudentFeeObligationLine[]
  totalNet: number
  ledgerSynced: boolean
  feeCategories?: Array<{ id: number; name: string; source: string }>
}

export type AssignStudentCategoryPayload = {
  /** Code de catégorie de l'école (Standard, Ancien, Nouveau…). */
  studentCategory: StudentCategory | string
  customCategoryLabel?: string | null
  academicYearId?: number
  sessionId?: number
}

export type AssignStudentCategoryResult = {
  studentId: number
  studentCategory: StudentCategory
  customCategoryLabel?: string | null
  obligations: CalculateObligationsResult | null
}

export type ApplyObligationManualDiscountPayload = {
  discountType: FeeDiscountType
  value: number
  reason: string
  clear?: boolean
}

export type ApplyObligationManualDiscountResult = CalculateObligationsResult

export type BulkApplyFeeStructurePayload = {
  academicYearId?: number
  sessionId?: number
  classId?: number
  optionId?: number
  sectionId?: number
  studentIds?: number[]
}

export type BulkApplyFeeStructureResult = {
  processed: number
  academicYearId: number
  results: CalculateObligationsResult[]
}

export type StudentFeeAssignmentType = 'ASSIGN' | 'OVERRIDE' | 'EXEMPT'
export type FeeAssignmentMode = 'AUTOMATIC' | 'EXPLICIT'

export interface StudentFeeAssignmentDto {
  id: number
  studentId: number
  schoolId: number
  feeStructureId: number | null
  feeRuleId: number | null
  type: StudentFeeAssignmentType
  amountOverride: number | null
  percentOverride: number | null
  reason: string
  validFrom: string
  validTo: string | null
  revokedAt: string | null
  createdAt: string
  updatedAt: string
  feeStructure?: {
    id: number
    amount: number
    currency: string
    assignmentMode: FeeAssignmentMode
    sessionId: number
    category: {
      id: number
      name: string
      code: string
      billingPeriod: FeeBillingPeriod
    }
    class: { id: number; name: string } | null
  } | null
}

export interface CreateStudentFeeAssignmentPayload {
  feeStructureId: number
  type: StudentFeeAssignmentType
  reason: string
  amountOverride?: number | null
  percentOverride?: number | null
  validFrom?: string
  validTo?: string | null
}

export interface UpdateStudentFeeAssignmentPayload {
  reason?: string
  amountOverride?: number | null
  percentOverride?: number | null
  validFrom?: string
  validTo?: string | null
}

// ── Remises / exonérations validées par le Promoteur ─────────────────────────

export type FeeWaiverStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
/** CREATE : nouvelle attribution · UPDATE : modification · SCHOLARSHIP : bourse. */
export type FeeWaiverKind = 'CREATE' | 'UPDATE' | 'SCHOLARSHIP'

/** GET /admin/finance/fee-waivers — FeeWaiverRequestService.toDto côté backend. */
export interface FeeWaiverRequestDto {
  id: number
  kind: FeeWaiverKind
  status: FeeWaiverStatus
  studentId: number
  studentName: string
  matricule: string
  feeStructureId: number | null
  assignmentId: number | null
  /** Montant catalogue du barème. */
  baseAmount: number | null
  /** Montant dû si la remise est approuvée. */
  proposedAmount: number | null
  currency: string | null
  reason: string
  requestedBy: { id: number; name: string | null }
  reviewedBy: { id: number; name: string | null } | null
  reviewNotes: string | null
  appliedAssignmentId: number | null
  requestedAt: string
  reviewedAt: string | null
}

/**
 * Saisie du guichet (attribution, modification, bourse) :
 * 201/200 = appliquée tout de suite ; 202 = remise transmise au Promoteur.
 */
export type FeeWaiverOutcome<T> =
  | { status: 'APPLIED'; data: T }
  | { status: 'PENDING_APPROVAL'; request: FeeWaiverRequestDto }

export interface ReviewFeeWaiverPayload {
  action: 'approve' | 'reject'
  /** Obligatoire pour un rejet. */
  reviewNotes?: string
}

// ── Contrôles du Promoteur (GET/PUT /admin/settings/manager-controls) ────────

/** Montant par devise ; null = pas de seuil dans cette devise. */
export interface CurrencyThreshold {
  USD: number | null
  CDF: number | null
}

export interface ManagerControls {
  /** Encaissement du Gérant ≥ seuil : alerte. null = pas d'alerte. */
  paymentAlertThreshold: CurrencyThreshold
  /**
   * Paiement manuel sur preuve ≥ seuil : validation du Promoteur.
   * null = toujours le Promoteur (sens inverse du seuil d'alerte).
   */
  promoterApprovalThreshold: CurrencyThreshold
  /**
   * Demandes de décaissement : sous ce montant, Manager / Admin ; au-dessus, Promoteur.
   * Jamais null (défaut 50 USD / 100 000 CDF). Absent tant que le backend n'est pas déployé.
   */
  disbursementApprovalThreshold?: { USD: number; CDF: number }
}

export interface UpdateManagerControlsPayload {
  paymentAlertThreshold?: CurrencyThreshold
  promoterApprovalThreshold?: CurrencyThreshold
  disbursementApprovalThreshold?: Partial<{ USD: number; CDF: number }>
}

/** Ligne de barème (feeStructureId) ou échéance sans barème (obligationId seul). */
export interface PaymentFeeLinePayload {
  feeStructureId?: number
  monthYear?: MonthYear
  amount: number
  /** Snapshot V2 — settlement OPEN / PARTIAL / PAID */
  obligationId?: number
}

export interface FeeScheduleSummaryDto {
  lineCount: number
  paidCount: number
  dueCount: number
  overdueCount: number
  upcomingCount: number
  totalAmountDue: number
  totalAmountPaid: number
  nextDueDate: string | null
  nextDueMonthYear: MonthYear | null
}

export interface StudentFeeScheduleDto {
  studentId: number
  sessionId: number
  sessionLabel: string
  billingStartMonth: MonthYear
  billingEndMonth: MonthYear
  currency: string
  lines: FeeScheduleLineDto[]
  summary: FeeScheduleSummaryDto
}

/** GET /finance/students/:id/fee-periods?feeStructureId= */
export interface StudentFeePeriodStatusDto {
  feeStructureId: number
  billingPeriod: FeeBillingPeriod
  categoryName: string
  sessionLabel: string
  paidMonths: MonthYear[]
  unpaidMonths: MonthYear[]
  nextDueMonth: MonthYear | null
  allowedMonthYear: MonthYear | null
  annualPaid?: boolean
  oneTimePaid?: boolean
}

// ── Paiement manuel (OpenAPI ManualPaymentBody) ─────────────────────────────

export type PaymentMethod =
  | 'CASH'
  | 'BANK'
  | 'BANK_TRANSFER'
  | 'MOBILE_MONEY'
  | 'ORANGE_MONEY'
  | 'MPESA'
  | 'AIRTEL_MONEY'
  | 'CARD'
  | 'CHEQUE'

export interface ManualPaymentRequest {
  studentId: number
  amount: number
  method: PaymentMethod
  sessionId?: number
  feeStructureId?: number
  monthYear?: MonthYear
  reference?: string
  comment?: string
  payerPhone?: string
}

export interface ProcessPaymentResponse {
  payment?: {
    id: number
    status?: string
    amount?: number | string
    reference?: string
    method?: string
  }
  paymentId?: number
  id?: number
  serverAmount?: number
  status?: string
  amount?: number
  reference?: string
  tender?: {
    tenderCurrency: string
    amountPaidUSD: string
    amountPaidCDF: string
    changeUsd: string
    changeCdf: string
    exchangeRate: string
    label: string | null
  }
}

export type StudentFinancialStatus =
  | 'DEBTOR'
  | 'PAID'
  | 'OVERPAID'
  | 'DRIFT'
  | 'HIGH_RISK'
  | 'NPL_90'
  | 'AGING_0_30'
  | 'AGING_31_60'
  | 'AGING_61_90'

export type StudentFinancialSort =
  | 'balance_desc'
  | 'balance_asc'
  | 'risk_desc'
  | 'dpd_desc'
  | 'ecl_desc'
  | 'collection_asc'
  | 'name_asc'

export interface StudentFinancialRow {
  id: number
  matricule: string
  firstName: string
  lastName: string
  fullName: string
  rdcFullName?: string
  classId: number | null
  className: string | null
  sectionId: number | null
  sectionName: string | null
  optionId: number | null
  optionName: string | null
  totalFees?: number | null
  feesPaid?: number | null
  balance?: number | null
  storedBalance?: number
  financialStatus: StudentFinancialStatus
  situation?: StudentFinancialStatus
  ledgerDrift?: number
  ledgerCoherent?: boolean
  collectionRatePct?: number
  overCollected?: boolean
  daysPastDue?: number
  agingBucket?: string | null
  riskScore?: number
  recoverabilityPct?: number
  expectedLoss?: number
  lastPaymentAt?: string | null
  reasonCodes?: string[]
}

export interface StudentsFinancialListResponse {
  data: StudentFinancialRow[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
    debtors: number
    paid: number
    overpaid?: number
    drift?: number
    highRisk?: number
    npl90?: number
    totalBalance?: number | null
    totalExpectedLoss?: number | null
  }
  amountsHidden?: boolean
  filters: {
    classId?: number
    sectionId?: number
    optionId?: number
    status?: StudentFinancialStatus
    sort?: StudentFinancialSort
    minDebt?: number
    minRisk?: number
    page?: number
    limit?: number
  }
}

export interface StudentsFinancialPrintReport {
  generatedAt: string
  schoolName: string
  schoolAddress?: string | null
  schoolPhone?: string | null
  schoolEmail?: string | null
  schoolLogoUrl?: string | null
  filters: StudentsFinancialListResponse['filters']
  summary: {
    total: number
    debtors: number
    paid: number
    overpaid?: number
    drift?: number
    totalBalance?: number | null
    totalFees?: number | null
    totalPaid?: number | null
    totalExpectedLoss?: number | null
  }
  columns: string[]
  amountsHidden?: boolean
  rows: Array<{
    matricule: string
    eleve: string
    classe: string
    section: string
    option: string
    fraisTotaux?: number | null
    dejaPaye?: number | null
    solde?: number | null
    statut: string
    risque?: number | null
    dpd?: number
    ecl?: number | null
  }>
}

/** Politique relances dette + pénalités (SchoolSettings). */
export type DebtReminderTone = 'pre' | 'due' | 'firm' | 'final'

/** FIXED_DAY : jour fixe du mois · FROM_FEE_CREATION : création du frais + feeDueAfterDays */
export type DebtDeadlineMode = 'FIXED_DAY' | 'FROM_FEE_CREATION'

export interface DebtReminderPolicy {
  enabled: boolean
  /** Jours par rapport à l'échéance (négatif = avant). */
  offsetsDays: number[]
  /** Ton de chaque jour, calculé par le backend. */
  stages?: { offset: number; tone: DebtReminderTone }[]
  quietStartHour: number | null
  quietEndHour: number | null
  deadlineDay: number
  deadlineMode?: DebtDeadlineMode
  feeDueAfterDays?: number
  /** AAAA-MM-JJ : plus de relance automatique après ce jour. */
  endDate?: string | null
  /** Répétition du dernier avis tous les N jours (null = silence). */
  repeatDays?: number | null
  exclusionDay: number
  minDebtThreshold: number
  moratoriumBehavior: string
  lateFeeEnabled: boolean
  lateFeeAnnualRatePercent: number
  debtReminderWhatsAppEnabled: boolean
  /** Relances automatiques max par famille sur 30 jours ; null = sans plafond. */
  maxPer30Days?: number | null
  /** Délai max (jours) d'une promesse déclarée par le parent. */
  promiseMaxDays?: number
  /** Promesses non tenues tolérées sur 12 mois avant blocage du libre-service parent. */
  promiseMaxBroken?: number
}

export type DebtReminderPolicyUpdate = Partial<{
  enabled: boolean
  offsetsDays: number[]
  deadlineDay: number
  deadlineMode: DebtDeadlineMode
  feeDueAfterDays: number
  endDate: string | null
  repeatDays: number | null
  quietStartHour: number | null
  quietEndHour: number | null
  lateFeeEnabled: boolean
  lateFeeAnnualRatePercent: number
  debtReminderWhatsAppEnabled: boolean
  maxPer30Days: number | null
  promiseMaxDays: number
  promiseMaxBroken: number
}>

// ── Promesses de paiement (lot B relance) ────────────────────────────────────

export type PaymentPromiseStatus = 'ACTIVE' | 'KEPT' | 'BROKEN' | 'CANCELLED' | 'REPLACED' | 'LAPSED'

/** Ligne de `GET /finance/debt-reminders/promises` (noms joints côté serveur). */
export interface PaymentPromise {
  id: number
  uuid: string
  status: PaymentPromiseStatus
  source: 'DESK' | 'PARENT'
  familyKey: string
  /** AAAA-MM-JJ, fuseau de l'école. */
  promisedDate: string
  /** null = tout le solde couvert à la saisie. */
  amountUsd: number | null
  coveredBalanceUsd: number
  studentIds: number[]
  createdAt: string
  closedAt: string | null
  closeReason: string | null
  students: { id: number; name: string; className: string | null }[]
  parent: { name: string; phone: string } | null
  note: string | null
}

export interface PaymentPromiseCreateInput {
  studentId: number
  promisedDate: string
  amountUsd?: number | null
  note?: string | null
}

export interface PaymentPromiseWaiver {
  id: number
  familyKey: string
  /** ISO 8601 */
  validUntil: string
}

export interface DebtReminderTriggerInput {
  dryRun?: boolean
  classId?: number
  studentIds?: number[]
}

export interface DebtReminderCandidate {
  studentId: number
  firstName: string
  lastName?: string
  balance?: number
  priority?: string
}

export interface DebtReminderTriggerResult {
  schoolId: number
  queued: number
  skippedAlreadySent: number
  skippedPendingPayment: number
  skippedQuietHours: number
  skippedCampaignDay: number
  skippedDisabled: number
  /** Familles relancées alors qu'elles avaient atteint le plafond sur 30 jours. */
  capWarnings?: number
  dryRun: boolean
  candidates: DebtReminderCandidate[]
}

export interface DebtReminderJournalItem {
  id: number
  studentId: number
  studentName: string
  matricule: string
  campaignKey: string
  priority: string
  status: string
  skipReason: string | null
  balanceSnapshot: number | null
  createdAt: string
}

export interface DebtReminderJournalPage {
  items: DebtReminderJournalItem[]
  nextCursor: number | null
}

export interface DebtReminderHealth {
  queueAvailable: boolean
  queueName: string
  policyEnabled: boolean
  last24h: Record<string, number>
  dlqDebtReminders: number
  workerHint: string
}

export interface LateFeeRunResult {
  schoolId: number
  processed: number
  accruedTotal: number
  skipped: number
}

export type ExpenseKind = 'OPERATING' | 'INVESTMENT'
export type ExpenseStatus = 'DRAFT' | 'POSTED' | 'VOID'

export interface FinanceExpense {
  id: number
  uuid: string
  schoolId: number
  kind: ExpenseKind
  status: ExpenseStatus
  category: string
  label: string
  amount: number
  currency: string
  occurredAt: string
  affectsCash: boolean
  cashSessionId: number | null
  vendor: string | null
  reference: string | null
  notes: string | null
  createdById: number
  voidedById: number | null
  voidedAt: string | null
  postedAt: string | null
  createdAt: string
  updatedAt: string
}

export type CreateExpensePayload = {
  kind: ExpenseKind
  category: string
  label: string
  amount: number
  currency?: string
  occurredAt: string
  affectsCash?: boolean
  cashSessionId?: number | null
  vendor?: string | null
  reference?: string | null
  notes?: string | null
  budgetCategoryId?: number | null
  postImmediately?: boolean
}

export type CreateExpenseBatchPayload = {
  occurredAt: string
  affectsCash?: boolean
  postImmediately?: boolean
  currency?: string
  vendor?: string | null
  cashSessionId?: number | null
  budgetCategoryId?: number | null
  lines: Array<{
    kind: ExpenseKind
    category: string
    label: string
    amount: number
    reference?: string | null
    notes?: string | null
  }>
}

export type DataBadge = 'prisma_certified' | 'catalog_estimate' | 'untracked' | 'manual_entry'

export type SituationLine = {
  key: string
  label: string
  amount: number | null
  source: 'computed' | 'estimated' | 'untracked'
  badge: DataBadge
  note?: string
}

export type VarianceLine = {
  key: string
  label: string
  category: 'revenue' | 'expense'
  expected: number | null
  actual: number | null
  varianceAmount: number | null
  variancePercent: number | null
  sourceExpected: 'estimated' | 'untracked' | 'n/a'
  sourceActual: 'computed' | 'untracked'
  badgeExpected: DataBadge
  badgeActual: DataBadge
  note?: string
}

export type KpiMetric = {
  key: string
  label: string
  value: number | null
  unit: 'ratio' | 'percent' | 'currency' | 'unavailable'
  formula: string
  note: string
  status: 'ok' | 'watch' | 'alert' | 'unavailable'
  badge: DataBadge
}

export type ManagementAlert = {
  severity: 'attention' | 'critique' | 'info'
  code: string
  title: string
  message: string
  blocking?: boolean
}

export type CashReconciliation = {
  status: 'balanced' | 'mismatch' | 'incomplete'
  equation: string
  openingCarry: number
  collectedRevenue: number
  renflouements: number
  expensesCashImpact: number | null
  bankDeposits: number
  treasuryWithdrawals: number
  expectedClosing: number | null
  actualClosing: number | null
  gap: number | null
  tolerance: number
  blocking: boolean
  note: string
  badge: DataBadge
}

export type ArrearsRisk = {
  monthFees: number
  arrearsFees: number
  advanceFees: number
  weightVsMonth: number | null
  arrearsShareOfTuition: number | null
  advanceShareOfTuition: number | null
  badge: DataBadge
  note: string
}

export interface MonthlySituationReport {
  school: {
    id: number
    name: string
    city: string | null
    currency: string
  }
  period: {
    from: string
    to: string
    reportMonth: string
    reportMonthLabel: string
    title: string
    documentKind?: 'executive_synthesis'
  }
  generatedAt: string
  generatedBy: { id: number; name: string }
  headcount: {
    studentsActive: number
    studentsPrivate: number
    teachers: number
    note: string
    badge: DataBadge
  }
  expectedRevenue: { lines: SituationLine[]; total: number; note: string }
  actualRevenue: {
    lines: SituationLine[]
    total: number
    collectedTotal: number
    byMethod: Array<{ method: string; amount: number; count: number }>
    paymentCount: number
  }
  operationalExpenses: {
    lines: SituationLine[]
    total: number | null
    tracked: boolean
    note: string
  }
  investmentExpenses: {
    lines?: SituationLine[]
    total: number | null
    tracked: boolean
    note: string
  }
  bankDeposits: {
    lines: Array<{
      label: string
      amount: number
      ref: string | null
      at: string
      badge: DataBadge
    }>
    total: number
    source: 'cash_movements' | 'ledger_json_fallback'
    badge: DataBadge
  }
  cashBalance: {
    openingCarry: number
    closingBalance: number | null
    closingSource: string | null
    badge: DataBadge
  }
  credits: { lines: SituationLine[]; totalOutstanding: number; note: string }
  variance: { lines: VarianceLine[]; note: string }
  kpis: {
    burnRate: KpiMetric
    liquidityRatio: KpiMetric
    collectionEfficiency: KpiMetric
    revenuePerStudent: KpiMetric
  }
  arrearsRisk: ArrearsRisk
  cashReconciliation: CashReconciliation
  alerts: ManagementAlert[]
  document: {
    productName: string
    audience: string
    signatureSlots: Array<{ role: string; label: string }>
  }
  integrity: {
    computedOnly: boolean
    warnings: string[]
    coherent?: boolean
    identities?: {
      revenuePartsOk: boolean
      methodVsCollectedOk: boolean
      actualLinesOk: boolean
      expectedLinesOk: boolean
      creditsPartitionOk: boolean
      opexLinesOk: boolean
      capexLinesOk: boolean
      depositLinesOk: boolean
      cashEquationOk: boolean | null
    }
  }
  /** Mois clôturé : rapport figé tel qu'enregistré à la clôture (null = calculé en direct). */
  closure?: MonthReportClosure | null
  /** Mois clôturés recouverts par la période demandée (calcul en direct). */
  containsClosedPeriods?: string[]
  /** Écritures de la période qui corrigent un mois clôturé ; USD et CDF jamais additionnés. */
  priorPeriodRegularizations?: {
    lines: PriorPeriodRegularizationLine[]
    totals: { USD: number; CDF: number }
  }
}

export type MonthClosureOrigin = 'MANUAL' | 'INITIAL_FREEZE'

export interface MonthReportClosure {
  closed: true
  origin: MonthClosureOrigin
  closedAt: string
  closedById: number
  /** Absent si le serveur est antérieur à la PR qui ajoute le nom. */
  closedByName?: string | null
  snapshotSha256: string
}

export interface PriorPeriodRegularizationLine {
  entryId: number
  effectiveDate: string
  /** Mois corrigé "AAAA-MM" et son libellé ("octobre 2026"). */
  regularizesPeriod: string
  regularizesPeriodLabel: string
  sourceType: string
  sourceId: string
  description: string
  actorRef: string | null
  actorName: string | null
  cashImpactUsd: number
  cashImpactCdf: number
}

export type MonthClosureCheckCode =
  | 'MONTH_NOT_ENDED'
  | 'PREVIOUS_NOT_CLOSED'
  | 'OPEN_CASH_SESSIONS'
  | 'PENDING_REMITTANCES'
  | 'JOURNAL_FAILURES'
  | 'BOOK_NOT_BACKFILLED'

export interface MonthClosureCheck {
  code: MonthClosureCheckCode | string
  ok: boolean
  message: string
}

export interface MonthClosureReadiness {
  month: string
  closed: boolean
  checks: MonthClosureCheck[]
}

export interface MonthClosureListItem {
  month: string
  origin: MonthClosureOrigin
  closedAt: string
  closedById: number
  closedByName?: string | null
  snapshotSha256: string
}

export type ClassYearFeeLine = {
  categoryId: number
  categoryCode: string
  categoryName: string
  billingPeriod: string
  catalogUnitAmount: number
  catalogYearAmount: number
  expected: number
  paid: number
  remaining: number
}

export type ClassYearFeeTotals = {
  expected: number
  paid: number
  remaining: number
  unallocatedPaid: number
  collectionRatePct: number
}

export type ClassYearFeeStudentFee = {
  categoryId: number
  categoryCode: string
  categoryName: string
  expected: number
  paid: number
  remaining: number
}

export type ClassYearFeeStudent = {
  studentId: number
  matricule: string | null
  fullName: string
  expected: number
  paid: number
  remaining: number
  fees: ClassYearFeeStudentFee[]
}

export type ClassYearFeeClass = {
  classId: number
  className: string
  level: string | null
  studentCount: number
  debtorCount: number
  clearedCount: number
  totals: ClassYearFeeTotals
  fees: ClassYearFeeLine[]
  students?: ClassYearFeeStudent[]
}

export type ClassYearFeeDashboard = {
  sessionId: number
  sessionLabel: string
  billingStart: string
  billingEnd: string
  billingMonths: number
  currency: string
  schoolTotals: ClassYearFeeTotals & { studentCount: number; debtorCount: number }
  feeColumns: Array<{
    categoryId: number
    categoryCode: string
    categoryName: string
    billingPeriod: string
  }>
  classes: ClassYearFeeClass[]
}

/** Déclaration parent (module isolé payment-declaration) — file caisse. */
export type PaymentDeclarationReceiptDto = {
  number: string | null
  kind: 'PROVISIONAL' | 'OFFICIAL'
  watermark: string | null
  downloadable: boolean
  label: string
  qrPayload?: string | null
}

export type PaymentDeclarationAllocationDto = {
  id: number
  studentId: number
  studentName: string | null
  matricule: string | null
  paymentCode: string | null
  amount: number
  currency: string
  reprintCount?: number
  lastReprintedAt?: string | null
  receipt: PaymentDeclarationReceiptDto
}

export type PaymentDeclarationDto = {
  id: number
  uuid: string
  studentId: number
  parentId: number
  provider: string
  providerLabel: string
  transactionRef: string
  amount: number
  currency: string
  paidAt: string
  payerPhone: string | null
  payerName: string | null
  note: string | null
  proofImageUrl: string | null
  studentName: string | null
  studentMatricule?: string | null
  paymentCode?: string | null
  splitMode?: 'EQUAL' | 'CUSTOM'
  expectedFeesTotal?: number
  surplusAmount?: number
  surplusDestination?: 'RESERVE_ADVANCE' | 'WITHDRAWAL_FEE' | null
  surplusStudentId?: number | null
  allocations?: PaymentDeclarationAllocationDto[]
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  validationMode: 'SEMI_AUTOMATIC' | 'INSTANT'
  receipt: PaymentDeclarationReceiptDto
  cashSessionId: number | null
  journalPosted: boolean
  rejectionReason: string | null
  reviewedAt: string | null
  approvedAt: string | null
  createdAt: string
  fraudAlert?: {
    label: string
    declarationCount: number
    expiresAt: string
  } | null
}

export type PaymentDeclarationPage = {
  items: PaymentDeclarationDto[]
  page: number
  limit: number
  total: number
}

export type PaymentDeclarationStudentLookup = {
  student: {
    studentId: number
    studentName: string
    matricule: string | null
    paymentCode: string
    className: string | null
    feesBalance: number
  }
  pendingCount: number
}

// ── Création d'un frais (POST /finance/fees, moteur V2) ───────────────────────

/** ONE_TIME : une échéance · INSTALLMENT : 2 à 12 tranches · MONTHLY : une échéance par mois. */
export type FeeScheduleType = 'ONE_TIME' | 'INSTALLMENT' | 'MONTHLY'

export interface FeeInstallmentInput {
  /** Libellé de la tranche (« T1 »…), ajouté au nom du frais : « Minerval — T1 ». */
  label: string
  amount: number
  /** AAAA-MM-JJ */
  dueDate: string
}

/** Corps de POST /finance/fees (createFeeSchema côté backend). Un seul périmètre à la fois. */
export interface CreateFeePayload {
  academicYearId: number
  name: string
  description?: string
  scheduleType: FeeScheduleType
  /** Devise de l'école : le backend refuse toute autre devise. */
  currency: 'USD' | 'CDF'
  /** ONE_TIME / MONTHLY. */
  amount?: number
  /** ONE_TIME, AAAA-MM-JJ. */
  dueDate?: string
  /** MONTHLY : jour d'échéance (1–28). */
  dueDayOfMonth?: number
  installments?: FeeInstallmentInput[]
  appliesToAll?: boolean
  classIds?: number[]
  optionIds?: number[]
  sectionIds?: number[]
  /** Codes des catégories de profil élève (GET /finance/student-categories). */
  studentCategories?: string[]
  /** Prix par catégorie (ex. Ancien 40) ; `amount` reste le prix Standard des autres élèves. */
  categoryPrices?: Array<{ studentCategory: string; amount: number }>
  generateObligations: boolean
}

/** POST /finance/fees/preview — matrice catégorie × prix, sans écriture. */
export interface FeePreviewMatrix {
  lineCount: number
  lines: Array<{ name: string; amount: number; dueDate: string | null }>
  rows: Array<{
    studentCategory: string
    label: string
    /** null si les échéances ont des montants différents (tranches). */
    amountPerLine: number | null
    yearTotalPerStudent: number
    students: number
    expectedTotal: number
  }>
  totals: { students: number; expectedTotal: number }
}

export interface CreateFeeResult {
  sessionId: number
  parentCategory: { id: number; name: string; code: string } | null
  lines: Array<{
    feeCategoryId: number
    name: string
    code: string
    amount: number
    currency: string
    dueDate: string | null
    reusedCategory: boolean
    gridRuleIds: number[]
  }>
  obligations: {
    eligibleStudents: number
    processed: number
    failed: Array<{ studentId: number; error: string }>
  } | null
}

/**
 * GET /finance/student-categories/usage — les catégories d'élève sont facultatives :
 * `enabled: false` (école à tarif unique) → aucun champ ni colonne « Catégorie ».
 */
export interface StudentCategoryUsage {
  enabled: boolean
  /** Au moins un tarif ou une remise propre à une catégorie autre que Standard. */
  hasCategoryPricing: boolean
  /** Classes ayant au moins un élève hors Standard (colonne « Catégorie » des listes de classe). */
  classIds: number[]
}

/** GET /finance/fees/class-matrix — récapitulatif des frais par classe. */
export interface ClassFeeMatrixCategory {
  id: number
  code: string
  name: string
  isSystem: boolean
}

export interface ClassFeeMatrixPrice {
  categoryId: number
  code: string
  name: string
  isStandard: boolean
  /** false = la catégorie paie le prix Standard. */
  ownPrice: boolean
  /** Prix par échéance ; null si les échéances n'ont pas toutes le même montant. */
  amountPerLine: number | null
  yearTotal: number
}

export interface ClassFeeMatrixRow {
  feeKey: string
  feeName: string
  kind: 'UNIQUE' | 'MENSUEL' | 'TRANCHES'
  lineCount: number
  scope: { type: 'CLASS' | 'OPTION' | 'SECTION' | 'SCHOOL'; id: number | null; label: string; sectionName: string | null }
  currency: string
  firstDueDate: string | null
  lastDueDate: string | null
  prices: ClassFeeMatrixPrice[]
  editable: boolean
}

export interface ClassFeeMatrix {
  sessionId: number
  categories: ClassFeeMatrixCategory[]
  rows: ClassFeeMatrixRow[]
}

export interface SetClassFeePricesPayload {
  academicYearId: number
  feeKey: string
  classId: number
  prices: Array<{ categoryId: number; amount: number | null }>
}

export interface SetClassFeePricesResult {
  updatedLines: number
  recalculatedStudents: number
  failed: Array<{ studentId: number; error: string }>
}

/** Corps de POST / PATCH /finance/student-categories (aliases remplace la liste entière). */
export interface StudentProfileCategoryInput {
  name?: string
  description?: string | null
  /** Chaîne vide ou null = aucune abréviation. */
  abbreviation?: string | null
  aliases?: string[]
}

/** Catégorie de profil élève (GET /finance/student-categories) — référencée par la grille V2. */
export interface StudentProfileCategoryItem {
  id: number
  code: string
  name: string
  description?: string | null
  isSystem: boolean
  /** Abréviation de l'école (« A.E.E ») reconnue à l'import (backend #119). */
  abbreviation?: string | null
  /** Autres écritures reconnues à l'import (au plus 20). */
  aliases?: string[]
  studentCount: number
  /** Élèves dont la catégorie est provisoire (import) — backend #119. */
  needsReviewCount?: number
  gridRuleCount: number
  discountPolicyCount: number
}

// ── Dossier famille (GET /finance/debt-reminders/family-file) ────────────────

export type FamilyKind = 'PARENT' | 'PHONE' | 'STUDENT'
export type PromiseWaiverState = 'VALID' | 'USED' | 'EXPIRED'

export interface FamilyFile {
  familyKey: string
  kind: FamilyKind
  /** AAAA-MM-JJ, fuseau de l'école. */
  todayIso: string
  contact: { name: string; phone: string | null; isParentAccount: boolean } | null
  children: {
    id: number
    name: string
    className: string | null
    openUsd: number
    underMoratorium: boolean
    fees: { label: string; amountUsd: number; dueDate: string; daysLate: number }[]
  }[]
  promises: {
    id: number
    status: PaymentPromiseStatus
    source: 'DESK' | 'PARENT'
    promisedDate: string
    amountUsd: number | null
    coveredBalanceUsd: number
    studentIds: number[]
    createdAt: string
    closedAt: string | null
    closeReason: string | null
    note: string | null
    createdBy: string | null
  }[]
  waivers: {
    id: number
    reason: string
    grantedBy: string | null
    createdAt: string
    validUntil: string
    usedAt: string | null
    usedByPromiseId: number | null
    state: PromiseWaiverState
  }[]
  payments: { id: number; studentId: number; amount: number; currency: string; method: string; paidAt: string }[]
  reminders: { id: number; kind: string; status: string; createdAt: string; sentAt: string | null }[]
  summary: {
    openUsd: number
    kept: number
    broken: number
    cancelled: number
    brokenLast12Months: number
    maxBroken: number
    parentCanPromise: boolean
    blockReason: 'NO_PARENT_ACCOUNT' | 'TOO_MANY_BROKEN' | null
    validWaiver: { id: number; validUntil: string } | null
    lastPaymentAt: string | null
    daysSinceLastPayment: number | null
    remindersLast30Days: number
    maxPer30Days: number | null
    activePromiseId: number | null
    promisesEnabled: boolean
  }
}
