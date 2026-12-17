import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { financeApi } from '@/lib/admin/api'
import type { CreateFeePayload, StudentProfileCategoryInput } from '@/types/finance'

/** Catégories de profil élève (Standard, Enfant du personnel…) pour cibler un frais. */
export function useStudentProfileCategories(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['admin', 'finance', 'student-profile-categories'],
    queryFn: financeApi.listStudentProfileCategories,
    enabled: options?.enabled ?? true,
    staleTime: 60_000,
  })
}

function useInvalidateProfileCategories() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['admin', 'finance', 'student-profile-categories'] })
    qc.invalidateQueries({ queryKey: ['admin', 'finance', 'student-category-usage'] })
  }
}

export function useCreateStudentProfileCategory() {
  const invalidate = useInvalidateProfileCategories()
  return useMutation({
    mutationFn: (body: StudentProfileCategoryInput & { name: string }) => financeApi.createStudentProfileCategory(body),
    onSuccess: invalidate,
  })
}

export function useUpdateStudentProfileCategory() {
  const invalidate = useInvalidateProfileCategories()
  return useMutation({
    mutationFn: ({ id, ...body }: StudentProfileCategoryInput & { id: number }) =>
      financeApi.updateStudentProfileCategory(id, body),
    onSuccess: invalidate,
  })
}

export function useDeleteStudentProfileCategory() {
  const invalidate = useInvalidateProfileCategories()
  return useMutation({
    mutationFn: (id: number) => financeApi.deleteStudentProfileCategory(id),
    onSuccess: invalidate,
  })
}

/**
 * Les catégories d'élève sont facultatives. `show` est faux pour une école à tarif unique :
 * les champs « Catégorie » sont alors masqués. En cas d'erreur (droits), on affiche comme avant.
 */
export function useStudentCategoryUsage(options?: { enabled?: boolean }) {
  const query = useQuery({
    queryKey: ['admin', 'finance', 'student-category-usage'],
    queryFn: financeApi.getStudentCategoryUsage,
    enabled: options?.enabled ?? true,
    staleTime: 5 * 60_000,
    retry: false,
  })
  return { ...query, show: query.isError || query.data?.enabled === true }
}

/** Aperçu serveur de la grille (POST /finance/fees/preview) — null = formulaire incomplet. */
export function useFeePreview(payload: CreateFeePayload | null) {
  return useQuery({
    queryKey: ['admin', 'finance', 'fee-preview', payload],
    queryFn: () => financeApi.previewFee(payload!),
    enabled: payload != null,
    staleTime: 30_000,
    retry: false,
    placeholderData: (previous) => previous,
  })
}

/** Récapitulatif des frais par classe (Ancien, Nouveau…) de l'année. */
export function useClassFeeMatrix(academicYearId: number) {
  return useQuery({
    queryKey: ['admin', 'finance', 'class-fee-matrix', academicYearId],
    queryFn: () => financeApi.getClassFeeMatrix(academicYearId),
    enabled: academicYearId > 0,
    staleTime: 30_000,
  })
}

export function useSetClassFeePrices() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: import('@/types/finance').SetClassFeePricesPayload) => financeApi.setClassFeePrices(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'finance'] })
      qc.invalidateQueries({ queryKey: ['admin', 'fee-schedule'] })
    },
  })
}

/** POST /finance/fees : catalogue, grille V2 et dettes élèves changent ensemble. */
export function useCreateFee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateFeePayload) => financeApi.createFee(payload),
    onSuccess: () => {
      // Catégories de frais, barèmes, grille V2 (préfixe ['admin', 'finance']).
      qc.invalidateQueries({ queryKey: ['admin', 'finance'] })
      qc.invalidateQueries({ queryKey: ['finance', 'fee-structures-v2'] })
      // Échéanciers élèves : les obligations viennent d'être générées.
      qc.invalidateQueries({ queryKey: ['admin', 'fee-schedule'] })
    },
  })
}
