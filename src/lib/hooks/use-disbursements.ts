import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { disbursementsApi, type DisbursementFilters } from '@/lib/finance/disbursements/api'
import type { CashCheckDecision, DisbursementDraftInput, DocType, PaymentSource } from '@/lib/finance/disbursements/types'

/** Hooks des demandes de décaissement, avances et contrôles de caisse (finance lot 1). */
const ROOT = ['finance', 'disbursements'] as const
export const disbursementKeys = {
  all: ROOT,
  list: (f?: DisbursementFilters) => [...ROOT, 'list', f ?? {}] as const,
  inbox: () => [...ROOT, 'inbox'] as const,
  detail: (id: number) => [...ROOT, 'detail', id] as const,
  staff: (q: string) => [...ROOT, 'staff', q] as const,
  advances: (status?: string) => ['finance', 'staff-advances', status ?? 'all'] as const,
  cashChecks: (f?: object) => ['finance', 'cash-checks', f ?? {}] as const,
  promoterOverview: () => ['finance', 'promoter-overview'] as const,
}

export function useDisbursements(filters?: DisbursementFilters) {
  return useQuery({ queryKey: disbursementKeys.list(filters), queryFn: () => disbursementsApi.list(filters), staleTime: 15_000 })
}
export function useDisbursementInbox(enabled = true) {
  return useQuery({ queryKey: disbursementKeys.inbox(), queryFn: disbursementsApi.inbox, staleTime: 15_000, enabled, refetchInterval: 60_000 })
}
/** Vue promoteur : rafraîchie chaque minute, comme la boîte d'approbation. */
export function usePromoterOverview(enabled = true) {
  return useQuery({
    queryKey: disbursementKeys.promoterOverview(),
    queryFn: disbursementsApi.promoterOverview,
    staleTime: 30_000,
    refetchInterval: 60_000,
    enabled,
  })
}
export function useDisbursement(id: number | null) {
  return useQuery({
    queryKey: disbursementKeys.detail(id ?? 0),
    queryFn: () => disbursementsApi.get(id!),
    enabled: id != null && Number.isFinite(id),
  })
}
export function useStaffDirectory(search: string, enabled = true) {
  return useQuery({
    queryKey: disbursementKeys.staff(search),
    queryFn: () => disbursementsApi.staffMembers(search || undefined),
    staleTime: 60_000,
    enabled,
  })
}

/** Après toute action : listes, boîte d'approbation et fiche rafraîchies. */
function useInvalidate() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ROOT }),
      qc.invalidateQueries({ queryKey: ['finance', 'staff-advances'] }),
      qc.invalidateQueries({ queryKey: ['finance', 'cash-checks'] }),
      qc.invalidateQueries({ queryKey: ['finance', 'expenses'] }),
      qc.invalidateQueries({ queryKey: ['finance', 'promoter-overview'] }),
    ])
}

export function useCreateDisbursement() {
  const done = useInvalidate()
  return useMutation({ mutationFn: (b: DisbursementDraftInput) => disbursementsApi.create(b), onSuccess: done })
}
export function useUpdateDisbursement(id: number) {
  const done = useInvalidate()
  return useMutation({ mutationFn: (b: DisbursementDraftInput) => disbursementsApi.update(id, b), onSuccess: done })
}
export function useSubmitDisbursement() {
  const done = useInvalidate()
  return useMutation({ mutationFn: (id: number) => disbursementsApi.submit(id), onSuccess: done })
}
export function useCancelDisbursement() {
  const done = useInvalidate()
  return useMutation({ mutationFn: (v: { id: number; note: string }) => disbursementsApi.cancel(v.id, v.note), onSuccess: done })
}
export function useApproveDisbursement() {
  const done = useInvalidate()
  return useMutation({ mutationFn: (v: { id: number; note?: string }) => disbursementsApi.approve(v.id, v.note), onSuccess: done })
}
export function useRejectDisbursement() {
  const done = useInvalidate()
  return useMutation({ mutationFn: (v: { id: number; note: string }) => disbursementsApi.reject(v.id, v.note), onSuccess: done })
}
export function usePayDisbursement() {
  const done = useInvalidate()
  return useMutation({ mutationFn: (v: { id: number; source: PaymentSource }) => disbursementsApi.pay(v.id, v.source), onSuccess: done })
}
export function useUploadDisbursementAttachment() {
  const done = useInvalidate()
  return useMutation({
    mutationFn: (v: { id: number; file: File; docType: DocType }) => disbursementsApi.uploadAttachment(v.id, v.file, v.docType),
    onSuccess: done,
  })
}
export function useRemoveDisbursementAttachment() {
  const done = useInvalidate()
  return useMutation({
    mutationFn: (v: { id: number; attachmentId: number }) => disbursementsApi.removeAttachment(v.id, v.attachmentId),
    onSuccess: done,
  })
}

export function useStaffAdvances(params?: { status?: 'OPEN' | 'SETTLED'; staffMemberId?: number }, enabled = true) {
  return useQuery({
    queryKey: [...disbursementKeys.advances(params?.status), params?.staffMemberId ?? 'all'],
    queryFn: () => disbursementsApi.advances(params),
    enabled,
  })
}
export function useJustifyAdvance() {
  const done = useInvalidate()
  return useMutation({
    mutationFn: (v: { id: number; amount: number; category: string; label: string; expenseKind: 'OPERATING' | 'INVESTMENT' }) =>
      disbursementsApi.justifyAdvance(v.id, { amount: v.amount, category: v.category, label: v.label, expenseKind: v.expenseKind }),
    onSuccess: done,
  })
}
export function useCashReturnAdvance() {
  const done = useInvalidate()
  return useMutation({
    mutationFn: (v: { id: number; amount: number; source: PaymentSource }) =>
      disbursementsApi.cashReturnAdvance(v.id, { amount: v.amount, source: v.source }),
    onSuccess: done,
  })
}

export function useOpenSessionsForCheck(enabled = true) {
  return useQuery({ queryKey: ['finance', 'cash-checks', 'open-sessions'], queryFn: disbursementsApi.openSessionsForCheck, enabled, staleTime: 15_000 })
}
export function useCashChecks(filters?: { cashSessionId?: number; status?: string }) {
  return useQuery({ queryKey: disbursementKeys.cashChecks(filters), queryFn: () => disbursementsApi.cashChecks(filters) })
}
export function useRecordCashCheck() {
  const done = useInvalidate()
  return useMutation({
    mutationFn: (v: { cashSessionId: number; countedUsd: number; countedCdf: number; note?: string | null }) =>
      disbursementsApi.recordCashCheck(v.cashSessionId, { countedUsd: v.countedUsd, countedCdf: v.countedCdf, note: v.note }),
    onSuccess: done,
  })
}
export function useDecideCashCheck() {
  const done = useInvalidate()
  return useMutation({
    mutationFn: (v: { id: number; decision: CashCheckDecision; note: string }) =>
      disbursementsApi.decideCashCheck(v.id, { decision: v.decision, note: v.note }),
    onSuccess: done,
  })
}
