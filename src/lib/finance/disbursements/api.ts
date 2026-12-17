import { apiClient } from '@/lib/api/client'
import type {
  AttachmentDTO,
  CashCheckDecision,
  CashCheckDTO,
  DisbursementDetail,
  DisbursementDraftInput,
  DisbursementDTO,
  DocType,
  OpenSessionForCheck,
  PromoterOverview,
  PaymentSource,
  StaffAdvanceDTO,
  StaffDirectoryEntry,
} from './types'

type Envelope<T> = { success: boolean; data: T; message?: string }
const data = <T,>(p: Promise<{ data: Envelope<T> }>) => p.then((r) => r.data.data)

export type DisbursementFilters = { status?: string; kind?: string; from?: string; to?: string }

export const disbursementsApi = {
  list: (params?: DisbursementFilters) => data<DisbursementDTO[]>(apiClient.get('/finance/disbursements', { params })),
  inbox: () => data<DisbursementDTO[]>(apiClient.get('/finance/disbursements/inbox')),
  /** Vue promoteur : argent du groupe par école, $ et FC séparés (PROMOTER, ADMIN). */
  promoterOverview: () => data<PromoterOverview>(apiClient.get('/finance/promoter-overview')),
  get: (id: number) => data<DisbursementDetail>(apiClient.get(`/finance/disbursements/${id}`)),
  create: (body: DisbursementDraftInput) => data<DisbursementDTO>(apiClient.post('/finance/disbursements', body)),
  update: (id: number, body: DisbursementDraftInput) => data<DisbursementDTO>(apiClient.patch(`/finance/disbursements/${id}`, body)),
  submit: (id: number) => data<DisbursementDTO>(apiClient.post(`/finance/disbursements/${id}/submit`)),
  cancel: (id: number, note: string) => data<DisbursementDTO>(apiClient.post(`/finance/disbursements/${id}/cancel`, { note })),
  approve: (id: number, note?: string) =>
    data<DisbursementDTO>(apiClient.post(`/finance/disbursements/${id}/approve`, note ? { note } : {})),
  reject: (id: number, note: string) => data<DisbursementDTO>(apiClient.post(`/finance/disbursements/${id}/reject`, { note })),
  pay: (id: number, source: PaymentSource) =>
    data<{ request: DisbursementDTO; netPaid: number }>(apiClient.post(`/finance/disbursements/${id}/pay`, { source })),

  uploadAttachment: (id: number, file: File, docType: DocType) => {
    const form = new FormData()
    form.append('file', file)
    form.append('docType', docType)
    return data<AttachmentDTO>(apiClient.post(`/finance/disbursements/${id}/attachments`, form))
  },
  /** Pièce servie par une route authentifiée : récupérée en blob, jamais par lien public. */
  attachmentBlob: (id: number, attachmentId: number) =>
    apiClient
      .get<Blob>(`/finance/disbursements/${id}/attachments/${attachmentId}`, { responseType: 'blob' })
      .then((r) => r.data),
  removeAttachment: (id: number, attachmentId: number) =>
    apiClient.delete(`/finance/disbursements/${id}/attachments/${attachmentId}`).then(() => undefined),

  staffMembers: (search?: string) =>
    data<StaffDirectoryEntry[]>(apiClient.get('/finance/staff-members', { params: search ? { search } : undefined })),

  advances: (params?: { status?: 'OPEN' | 'SETTLED'; staffMemberId?: number }) =>
    data<StaffAdvanceDTO[]>(apiClient.get('/finance/staff-advances', { params })),
  justifyAdvance: (id: number, body: { amount: number; category: string; label: string; expenseKind: 'OPERATING' | 'INVESTMENT' }) =>
    data<StaffAdvanceDTO>(apiClient.post(`/finance/staff-advances/${id}/justify`, body)),
  cashReturnAdvance: (id: number, body: { amount: number; source: PaymentSource }) =>
    data<StaffAdvanceDTO>(apiClient.post(`/finance/staff-advances/${id}/cash-return`, body)),

  /** Caisses ouvertes de l'école, à choisir pour un contrôle inopiné. */
  openSessionsForCheck: () => data<OpenSessionForCheck[]>(apiClient.get('/finance/cash-checks/open-sessions')),
  cashChecks: (params?: { cashSessionId?: number; status?: string }) =>
    data<CashCheckDTO[]>(apiClient.get('/finance/cash-checks', { params })),
  recordCashCheck: (cashSessionId: number, body: { countedUsd: number; countedCdf: number; note?: string | null }) =>
    data<CashCheckDTO>(apiClient.post(`/finance/cash-sessions/${cashSessionId}/checks`, body)),
  decideCashCheck: (id: number, body: { decision: CashCheckDecision; note: string }) =>
    data<CashCheckDTO>(apiClient.post(`/finance/cash-checks/${id}/decide`, body)),
}
