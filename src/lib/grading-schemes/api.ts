import { apiClient } from '@/lib/api/client'
import { unwrap, unwrapList } from '@/lib/education-levels/api'
import type {
  GradingAssignmentPayload,
  GradingCopyNationalResult,
  GradingCopyYearResult,
  GradingScheme,
  GradingSchemeCreatePayload,
  GradingSchemeUpdatePayload,
  GradingScope,
} from '@/types/grading-schemes'

/** Base des routes : l'école (administration) ou le modèle national (super-admin). */
export function gradingSchemeBase(scope: GradingScope): string {
  return scope === 'national' ? '/superadmin/grading-schemes' : '/admin/grading-schemes'
}

/** Structures de l'année : mêmes opérations pour l'école et pour le modèle national. */
export function gradingSchemeApi(scope: GradingScope) {
  const base = gradingSchemeBase(scope)
  return {
    /** École : toutes les années (le filtre se fait à l'écran) ; national : la liste nationale. */
    list: () => apiClient.get(base).then((r) => unwrapList<GradingScheme>(r.data)),

    create: (payload: GradingSchemeCreatePayload) =>
      apiClient.post(base, payload).then((r) => unwrap<GradingScheme>(r.data)),

    update: (id: number, payload: GradingSchemeUpdatePayload) =>
      apiClient.put(`${base}/${id}`, payload).then((r) => unwrap<GradingScheme>(r.data)),

    assign: (payload: GradingAssignmentPayload) =>
      apiClient
        .put(`${base}/assignments`, payload)
        .then((r) => unwrap<{ cycleId: number; schemeId: number | null }>(r.data)),
  }
}

/** Opérations propres à l'école : modèle national en lecture, copie, reprise d'une année. */
export const schoolGradingApi = {
  national: () =>
    apiClient.get('/admin/grading-schemes/national').then((r) => unwrapList<GradingScheme>(r.data)),

  copyNational: (academicYear: string) =>
    apiClient
      .post('/admin/grading-schemes/copy-national', { academicYear })
      .then((r) => unwrap<GradingCopyNationalResult>(r.data)),

  copyYear: (fromYear: string, toYear: string) =>
    apiClient
      .post('/admin/grading-schemes/copy-year', { fromYear, toYear })
      .then((r) => unwrap<GradingCopyYearResult>(r.data)),
}
