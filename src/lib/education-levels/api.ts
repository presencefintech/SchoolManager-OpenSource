import { apiClient } from '@/lib/api/client'
import type {
  ClassLevelAssignment,
  ClassLevelRow,
  CopyNationalResult,
  EducationCycle,
  EducationLabelPayload,
  EducationLevel,
  EducationScope,
} from '@/types/education-levels'

/** Extrait `data` de l’enveloppe { success, data, message } de l’API. */
export function unwrap<T>(raw: unknown): T {
  const d = raw as { data?: T }
  return (d && typeof d === 'object' && 'data' in d ? d.data : raw) as T
}

export function unwrapList<T>(raw: unknown): T[] {
  const value = unwrap<unknown>(raw)
  return Array.isArray(value) ? (value as T[]) : []
}

/** Base des routes : l'école (administration) ou le modèle national (super-admin). */
export function educationBase(scope: EducationScope): string {
  return scope === 'national' ? '/superadmin/education-levels' : '/admin/education-levels'
}

/** Cycles et niveaux : mêmes opérations pour l'école et pour le modèle national. */
export function educationReferentialApi(scope: EducationScope) {
  const base = educationBase(scope)
  return {
    tree: () => apiClient.get(base).then((r) => unwrapList<EducationCycle>(r.data)),

    createCycle: (payload: { label: string; sortOrder?: number }) =>
      apiClient.post(`${base}/cycles`, payload).then((r) => unwrap<EducationCycle>(r.data)),

    updateCycle: (id: number, payload: EducationLabelPayload) =>
      apiClient.patch(`${base}/cycles/${id}`, payload).then((r) => unwrap<EducationCycle>(r.data)),

    createLevel: (cycleId: number, payload: { label: string; sortOrder?: number }) =>
      apiClient.post(`${base}/cycles/${cycleId}/levels`, payload).then((r) => unwrap<EducationLevel>(r.data)),

    updateLevel: (id: number, payload: EducationLabelPayload) =>
      apiClient.patch(`${base}/levels/${id}`, payload).then((r) => unwrap<EducationLevel>(r.data)),
  }
}

/** Opérations propres à l'école : modèle national en lecture, copie, rattachement des classes. */
export const schoolEducationApi = {
  nationalTree: () =>
    apiClient.get('/admin/education-levels/national').then((r) => unwrapList<EducationCycle>(r.data)),

  copyNational: (cycleIds?: number[]) =>
    apiClient
      .post('/admin/education-levels/copy-national', cycleIds ? { cycleIds } : {})
      .then((r) => unwrap<CopyNationalResult>(r.data)),

  classes: (params: { academicYear?: string; unattachedOnly?: boolean }) =>
    apiClient
      .get('/admin/education-levels/classes', {
        params: {
          ...(params.academicYear ? { academicYear: params.academicYear } : {}),
          ...(params.unattachedOnly ? { unattachedOnly: 'true' } : {}),
        },
      })
      .then((r) => unwrapList<ClassLevelRow>(r.data)),

  assignClasses: (assignments: ClassLevelAssignment[]) =>
    apiClient
      .put('/admin/education-levels/classes', { assignments })
      .then((r) => unwrap<{ updated: number }>(r.data)),
}
