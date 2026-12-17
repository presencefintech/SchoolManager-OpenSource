import { apiClient } from '@/lib/api/client'
import type {
  RdcHolidayProposal,
  RdcHolidaysResult,
  SchoolCalendarEvent,
  SchoolCalendarPayload,
} from '@/types/school-calendar'

function unwrap<T>(raw: unknown): T {
  const d = raw as { data?: T }
  return (d && typeof d === 'object' && 'data' in d ? d.data : raw) as T
}

function unwrapList<T>(raw: unknown): T[] {
  const value = unwrap<unknown>(raw)
  return Array.isArray(value) ? (value as T[]) : []
}

/** Calendrier scolaire : congés, fériés, examens, réunions, fermetures. */
export const schoolCalendarApi = {
  list: (params: { from: string; to: string; includeCancelled?: boolean }) =>
    apiClient
      .get('/admin/school-calendar', { params })
      .then((r) => unwrapList<SchoolCalendarEvent>(r.data)),

  create: (payload: SchoolCalendarPayload) =>
    apiClient.post('/admin/school-calendar', payload).then((r) => unwrap<SchoolCalendarEvent>(r.data)),

  update: (id: number, payload: Partial<SchoolCalendarPayload>) =>
    apiClient
      .put(`/admin/school-calendar/${id}`, payload)
      .then((r) => unwrap<SchoolCalendarEvent>(r.data)),

  cancel: (id: number) =>
    apiClient.delete(`/admin/school-calendar/${id}`).then((r) => unwrap<SchoolCalendarEvent>(r.data)),

  rdcHolidays: (year: number) =>
    apiClient
      .get('/admin/school-calendar/rdc-holidays', { params: { year } })
      .then((r) => unwrapList<RdcHolidayProposal>(r.data)),

  addRdcHolidays: (year: number, codes: string[]) =>
    apiClient
      .post('/admin/school-calendar/rdc-holidays', { year, codes })
      .then((r) => unwrap<RdcHolidaysResult>(r.data)),
}
