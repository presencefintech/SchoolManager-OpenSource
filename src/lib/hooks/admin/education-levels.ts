import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { educationReferentialApi, schoolEducationApi } from '@/lib/education-levels/api'
import type { ClassLevelAssignment, EducationLabelPayload, EducationScope } from '@/types/education-levels'

const KEY = ['education-levels'] as const

export function useEducationTree(scope: EducationScope) {
  return useQuery({
    queryKey: [...KEY, scope, 'tree'],
    queryFn: () => educationReferentialApi(scope).tree(),
    staleTime: 60_000,
  })
}

export function useNationalEducationTree(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'school', 'national-model'],
    queryFn: () => schoolEducationApi.nationalTree(),
    enabled,
    staleTime: 60_000,
  })
}

export function useClassLevels(params: { academicYear?: string; unattachedOnly?: boolean }, enabled = true) {
  return useQuery({
    queryKey: [...KEY, 'school', 'classes', params],
    queryFn: () => schoolEducationApi.classes(params),
    enabled,
    staleTime: 30_000,
  })
}

function useInvalidate(scope: EducationScope) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [...KEY, scope] })
}

export function useCreateEducationCycle(scope: EducationScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: (payload: { label: string }) => educationReferentialApi(scope).createCycle(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateEducationCycle(scope: EducationScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: EducationLabelPayload }) =>
      educationReferentialApi(scope).updateCycle(id, payload),
    onSuccess: invalidate,
  })
}

export function useCreateEducationLevel(scope: EducationScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: ({ cycleId, label }: { cycleId: number; label: string }) =>
      educationReferentialApi(scope).createLevel(cycleId, { label }),
    onSuccess: invalidate,
  })
}

export function useUpdateEducationLevel(scope: EducationScope) {
  const invalidate = useInvalidate(scope)
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: EducationLabelPayload }) =>
      educationReferentialApi(scope).updateLevel(id, payload),
    onSuccess: invalidate,
  })
}

export function useCopyNationalEducation() {
  const invalidate = useInvalidate('school')
  return useMutation({
    mutationFn: (cycleIds?: number[]) => schoolEducationApi.copyNational(cycleIds),
    onSuccess: invalidate,
  })
}

export function useAssignClassLevels() {
  const invalidate = useInvalidate('school')
  return useMutation({
    mutationFn: (assignments: ClassLevelAssignment[]) => schoolEducationApi.assignClasses(assignments),
    onSuccess: invalidate,
  })
}
