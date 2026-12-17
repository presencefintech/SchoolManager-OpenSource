import { apiClient } from '@/lib/api/client'
import { unwrap } from '@/lib/education-levels/api'
import type {
  ClassColumnsResults,
  ClassGradingStructure,
  ClassMaxima,
  MaximaCopyResult,
  MaximaSavePayload,
} from '@/types/subject-maxima'

/** Maxima par matière × classe × année : /admin/subject-maxima. */
export const subjectMaximaApi = {
  get: (classId: number, academicYear?: string) =>
    apiClient
      .get(`/admin/subject-maxima/classes/${classId}`, { params: academicYear ? { academicYear } : {} })
      .then((r) => unwrap<ClassMaxima>(r.data)),

  save: (classId: number, payload: MaximaSavePayload) =>
    apiClient.put(`/admin/subject-maxima/classes/${classId}`, payload).then((r) => unwrap<ClassMaxima>(r.data)),

  copy: (payload: { fromClassId: number; toClassIds: number[]; academicYear?: string }) =>
    apiClient.post('/admin/subject-maxima/copy', payload).then((r) => unwrap<MaximaCopyResult>(r.data)),

  /** État du calcul de la classe (prêt, ou la liste des réglages manquants). */
  results: (classId: number) =>
    apiClient
      .get(`/admin/subject-maxima/classes/${classId}/results`)
      .then((r) => unwrap<ClassColumnsResults>(r.data)),

  /** Périodes de la structure de l'année de la classe. */
  classPeriods: (classId: number) =>
    apiClient
      .get(`/admin/grading-schemes/classes/${classId}/periods`)
      .then((r) => unwrap<ClassGradingStructure>(r.data)),
}
