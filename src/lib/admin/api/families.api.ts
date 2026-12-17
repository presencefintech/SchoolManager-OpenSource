import { apiClient } from '@/lib/api/client'
import type { AnomalyCounts, FamilyAnomaly } from '@/lib/admin/families/family-anomalies'

/** « Familles à vérifier » — backend PR #117. */
export const familiesApi = {
  listAnomalies: (includeDismissed = false) =>
    apiClient
      .get<{ success: boolean; data: { items: FamilyAnomaly[]; counts: AnomalyCounts } }>('/admin/families/anomalies', {
        params: includeDismissed ? { includeDismissed: 'true' } : undefined,
      })
      .then((r) => r.data.data),

  dismissAnomaly: (body: { key: string; fingerprint: string; reason: string }) =>
    apiClient
      .post<{ success: boolean; data: { dismissed: true } }>('/admin/families/anomalies/dismiss', body)
      .then((r) => r.data.data),
}
