import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { studentCategoriesApi } from '@/lib/admin/api/student-categories.api'
import { isNotDeployed } from '@/lib/admin/guardians/guardian-errors'
import { useAuth } from '@/providers/auth-provider'
import { canReviewCategories } from './permissions'
import { buildUnpricedIndex } from './unpriced'
import type { CategoryChangeStatus, ReviewListQuery } from './types'

export const categoryKeys = {
  all: ['admin', 'student-categories'] as const,
  review: (q: ReviewListQuery) => ['admin', 'student-categories', 'review', q] as const,
  counts: ['admin', 'student-categories', 'counts'] as const,
  requests: (status: CategoryChangeStatus) => ['admin', 'student-categories', 'requests', status] as const,
  unpriced: ['admin', 'student-categories', 'unpriced'] as const,
}

/** Ne pas réessayer une route absente (web en avance sur le serveur) ni un refus de droits. */
function retryUnlessFinal(count: number, err: unknown): boolean {
  if (isNotDeployed(err)) return false
  const status = (err as { response?: { status?: number } })?.response?.status
  if (status === 403 || status === 401) return false
  return count < 2
}

export function useCategoryReviewList(query: ReviewListQuery, enabled = true) {
  return useQuery({
    queryKey: categoryKeys.review(query),
    queryFn: () => studentCategoriesApi.listReview(query),
    enabled,
    staleTime: 30_000,
    placeholderData: (previous) => previous,
    retry: retryUnlessFinal,
  })
}

/**
 * Compteurs « à vérifier » et « demandes en attente » (menu, bandeau). Une requête légère
 * (une ligne) partagée par tous les écrans ; rien pour les rôles qui n'y ont pas accès.
 */
export function useCategoryReviewCounts() {
  const { user } = useAuth()
  const allowed = canReviewCategories(user?.role)
  const query = useQuery({
    queryKey: categoryKeys.counts,
    queryFn: () => studentCategoriesApi.listReview({ pageSize: 1 }),
    enabled: allowed,
    staleTime: 2 * 60_000,
    retry: retryUnlessFinal,
    select: (d) => d.counts,
  })
  return {
    allowed,
    unavailable: query.isError && isNotDeployed(query.error),
    needsReview: query.data?.needsReview ?? 0,
    pendingRequests: query.data?.pendingRequests ?? 0,
    isLoading: query.isLoading,
  }
}

export function useCategoryChangeRequests(status: CategoryChangeStatus, enabled = true) {
  return useQuery({
    queryKey: categoryKeys.requests(status),
    queryFn: () => studentCategoriesApi.listRequests(status),
    enabled,
    staleTime: 30_000,
    retry: retryUnlessFinal,
  })
}

/**
 * Élèves sans tarif propre (#121), indexés par id. Silencieux si le serveur n'a pas la route
 * ou si le rôle n'y a pas accès : l'alerte n'apparaît simplement pas.
 */
export function useUnpricedStudents(enabled = true) {
  const query = useQuery({
    queryKey: categoryKeys.unpriced,
    queryFn: studentCategoriesApi.unpriced,
    enabled,
    staleTime: 2 * 60_000,
    retry: retryUnlessFinal,
  })
  const index = useMemo(() => buildUnpricedIndex(query.data), [query.data])
  const status = (query.error as { response?: { status?: number } } | null)?.response?.status
  /** false = serveur sans la route (#121) ou rôle sans accès : ne rien montrer. */
  const available = !(query.isError && (isNotDeployed(query.error) || status === 403))
  return { ...query, index, available }
}

/** Après une décision : listes, compteurs, catégories, fiches et échéanciers élèves changent. */
export function useInvalidateAfterCategoryChange() {
  const qc = useQueryClient()
  return async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: categoryKeys.all }),
      qc.invalidateQueries({ queryKey: ['admin', 'finance', 'student-profile-categories'] }),
      qc.invalidateQueries({ queryKey: ['admin', 'students'] }),
      qc.invalidateQueries({ queryKey: ['admin', 'fee-schedule'] }),
    ])
  }
}

export function usePreviewCategoryChange() {
  return useMutation({ mutationFn: studentCategoriesApi.preview })
}

export function useApplyCategoryChange() {
  const invalidate = useInvalidateAfterCategoryChange()
  return useMutation({ mutationFn: studentCategoriesApi.apply, onSettled: invalidate })
}

export function useConfirmCategories() {
  const invalidate = useInvalidateAfterCategoryChange()
  return useMutation({ mutationFn: studentCategoriesApi.confirm, onSettled: invalidate })
}

export function useMarkForReview() {
  const invalidate = useInvalidateAfterCategoryChange()
  return useMutation({ mutationFn: studentCategoriesApi.markForReview, onSettled: invalidate })
}

export function useDecideCategoryRequest() {
  const invalidate = useInvalidateAfterCategoryChange()
  return useMutation({
    mutationFn: (input: { id: number; decision: 'approve' | 'reject'; note: string }) =>
      input.decision === 'approve'
        ? studentCategoriesApi.approve(input.id, input.note.trim() || null)
        : studentCategoriesApi.reject(input.id, input.note.trim()),
    onSettled: invalidate,
  })
}
