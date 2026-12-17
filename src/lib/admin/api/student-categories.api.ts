import { apiClient } from '@/lib/api/client'
import type {
  CategoryApplyResult,
  CategoryChangePreview,
  CategoryChangeRequest,
  CategoryChangeStatus,
  ReviewList,
  ReviewListQuery,
  UnpricedStudentsReport,
} from '@/lib/admin/student-categories/types'

type Envelope<T> = { success: boolean; data: T }

const BASE = '/finance/student-categories'

/** « Catégories à vérifier » (backend #120) et élèves sans tarif propre (#121). */
export const studentCategoriesApi = {
  listReview: (query: ReviewListQuery) =>
    apiClient
      .get<Envelope<ReviewList>>(`${BASE}/review`, {
        params: {
          ...query,
          onlyNeedsReview: query.onlyNeedsReview === false ? 'false' : undefined,
          search: query.search?.trim() || undefined,
        },
      })
      .then((r) => r.data.data),

  preview: (body: { studentIds: number[]; categoryId: number }) =>
    apiClient.post<Envelope<CategoryChangePreview>>(`${BASE}/review/preview`, body).then((r) => r.data.data),

  apply: (body: { studentIds: number[]; categoryId: number; reason?: string | null }) =>
    apiClient.post<Envelope<CategoryApplyResult>>(`${BASE}/review/apply`, body).then((r) => r.data.data),

  confirm: (body: { studentIds: number[] }) =>
    apiClient.post<Envelope<{ confirmed: number }>>(`${BASE}/review/confirm`, body).then((r) => r.data.data),

  markForReview: (body: { classId: number } | { studentIds: number[] } | { allActive: true }) =>
    apiClient.post<Envelope<{ marked: number }>>(`${BASE}/review/mark`, body).then((r) => r.data.data),

  listRequests: (status: CategoryChangeStatus = 'PENDING') =>
    apiClient
      .get<Envelope<CategoryChangeRequest[]>>(`${BASE}/requests`, { params: { status } })
      .then((r) => r.data.data),

  approve: (id: number, note: string | null) =>
    apiClient
      .post<Envelope<{ id: number; status: CategoryChangeStatus }>>(`${BASE}/requests/${id}/approve`, { note })
      .then((r) => r.data.data),

  reject: (id: number, note: string) =>
    apiClient
      .post<Envelope<{ id: number; status: CategoryChangeStatus }>>(`${BASE}/requests/${id}/reject`, { note })
      .then((r) => r.data.data),

  unpriced: () => apiClient.get<Envelope<UnpricedStudentsReport>>(`${BASE}/unpriced`).then((r) => r.data.data),
}
