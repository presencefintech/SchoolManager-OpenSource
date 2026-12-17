import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { gradingSchemeApi, schoolGradingApi } from '@/lib/grading-schemes/api'
import type {
  GradingAssignmentPayload,
  GradingSchemeCreatePayload,
  GradingSchemeUpdatePayload,
  GradingScope,
} from '@/types/grading-schemes'

const KEY = ['grading-schemes'] as const

export function useGradingSchemes(scope: GradingScope) {
  return useQuery({
    queryKey: [...KEY, scope, 'list'],
    queryFn: () => gradingSchemeApi(scope).list(),
    staleTime: 30_000,
  })
}

/** Modèle national vu par l'école (pour savoir si la copie est possible). */
export function useNationalGradingSchemes(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'school', 'national-model'],
    queryFn: () => schoolGradingApi.national(),
    enabled,
    staleTime: 60_000,
  })
}

function useInvalidate(scope: GradingScope) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [...KEY, scope] })
}

export function useCreateGradingScheme(scope: GradingScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: (payload: GradingSchemeCreatePayload) => gradingSchemeApi(scope).create(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateGradingScheme(scope: GradingScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: GradingSchemeUpdatePayload }) =>
      gradingSchemeApi(scope).update(id, payload),
    onSuccess: invalidate,
  })
}

export function useAssignGradingScheme(scope: GradingScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: (payload: GradingAssignmentPayload) => gradingSchemeApi(scope).assign(payload),
    onSuccess: invalidate,
  })
}

export function useCopyNationalGrading() {
  const invalidate = useInvalidate('school')
  return useMutation({
    mutationFn: (academicYear: string) => schoolGradingApi.copyNational(academicYear),
    onSuccess: invalidate,
  })
}

export function useCopyGradingYear() {
  const invalidate = useInvalidate('school')
  return useMutation({
    mutationFn: ({ fromYear, toYear }: { fromYear: string; toYear: string }) =>
      schoolGradingApi.copyYear(fromYear, toYear),
    onSuccess: invalidate,
  })
}
