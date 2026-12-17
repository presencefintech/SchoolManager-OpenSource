import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { subjectMaximaApi } from '@/lib/subject-maxima/api'
import type { MaximaSavePayload } from '@/types/subject-maxima'

const KEY = ['subject-maxima'] as const

export function useClassMaxima(classId: number | null) {
  return useQuery({
    queryKey: [...KEY, 'class', classId],
    queryFn: () => subjectMaximaApi.get(classId as number),
    enabled: classId != null,
    staleTime: 30_000,
  })
}

export function useClassPeriods(classId: number | null) {
  return useQuery({
    queryKey: [...KEY, 'periods', classId],
    queryFn: () => subjectMaximaApi.classPeriods(classId as number),
    enabled: classId != null,
    staleTime: 60_000,
    retry: false,
  })
}

export function useClassColumnsResults(classId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'results', classId],
    queryFn: () => subjectMaximaApi.results(classId as number),
    enabled: enabled && classId != null,
    staleTime: 15_000,
    retry: false,
  })
}

export function useSaveClassMaxima(classId: number | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: MaximaSavePayload) => subjectMaximaApi.save(classId as number, payload),
    onSuccess: (data) => {
      qc.setQueryData([...KEY, 'class', classId], data)
      void qc.invalidateQueries({ queryKey: [...KEY, 'results', classId] })
    },
  })
}

export function useCopyClassMaxima() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: { fromClassId: number; toClassIds: number[]; academicYear?: string }) =>
      subjectMaximaApi.copy(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
