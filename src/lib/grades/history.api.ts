import { apiClient } from '@/lib/api/client'
import type { GradeHistory, GradeHistoryQuery } from '@/types/grade-history'

function unwrap<T>(payload: unknown): T {
  const body = payload as { data?: T }
  return (body?.data ?? payload) as T
}

/** Historique d'une case (une note d'un élève à une épreuve), espace enseignant ou administration. */
export const gradeHistoryApi = {
  teacher: (q: GradeHistoryQuery) =>
    apiClient.get('/teacher/grades/history', { params: q }).then((r) => unwrap<GradeHistory>(r.data)),
  admin: (q: GradeHistoryQuery) =>
    apiClient.get('/admin/grades/history', { params: q }).then((r) => unwrap<GradeHistory>(r.data)),
}
