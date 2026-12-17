import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { schoolCalendarApi } from '@/lib/admin/api'
import type { SchoolCalendarPayload } from '@/types/school-calendar'

const KEY = ['admin', 'school-calendar'] as const

export function useSchoolCalendar(params: { from: string; to: string; includeCancelled?: boolean }) {
  return useQuery({
    queryKey: [...KEY, 'list', params],
    queryFn: () => schoolCalendarApi.list(params),
    staleTime: 60_000,
  })
}

export function useRdcHolidays(year: number, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'rdc-holidays', year],
    queryFn: () => schoolCalendarApi.rdcHolidays(year),
    enabled,
  })
}

function useInvalidateCalendar() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

export function useCreateSchoolCalendarEvent() {
  const invalidate = useInvalidateCalendar()
  return useMutation({
    mutationFn: (payload: SchoolCalendarPayload) => schoolCalendarApi.create(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateSchoolCalendarEvent() {
  const invalidate = useInvalidateCalendar()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<SchoolCalendarPayload> }) =>
      schoolCalendarApi.update(id, payload),
    onSuccess: invalidate,
  })
}

export function useCancelSchoolCalendarEvent() {
  const invalidate = useInvalidateCalendar()
  return useMutation({
    mutationFn: (id: number) => schoolCalendarApi.cancel(id),
    onSuccess: invalidate,
  })
}

export function useAddRdcHolidays() {
  const invalidate = useInvalidateCalendar()
  return useMutation({
    mutationFn: ({ year, codes }: { year: number; codes: string[] }) =>
      schoolCalendarApi.addRdcHolidays(year, codes),
    onSuccess: invalidate,
  })
}
