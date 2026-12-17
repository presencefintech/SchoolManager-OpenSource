import { apiClient } from '@/lib/api/client'
import type { SwitchCell, SwitchGrid, SwitchToggleBody } from './types'

type Envelope<T> = { success: boolean; data: T }

export const messagingSwitchesApi = {
  /** Superadmin : grille plateforme. */
  platform: () =>
    apiClient
      .get<Envelope<{ platform: SwitchGrid }>>('/superadmin/messaging-switches')
      .then((r) => r.data.data.platform),

  /** Superadmin : limites et réglage de l'admin d'une école. */
  school: (schoolId: number) =>
    apiClient
      .get<Envelope<{ limits: SwitchGrid; admin: SwitchGrid }>>('/superadmin/messaging-switches', { params: { schoolId } })
      .then((r) => r.data.data),

  setAsSuperadmin: (body: SwitchToggleBody) =>
    apiClient.put<Envelope<SwitchCell>>('/superadmin/messaging-switches', body).then((r) => r.data.data),

  /** Admin d'école : sa grille (niveau SCHOOL_ADMIN). */
  adminGrid: () => apiClient.get<Envelope<SwitchGrid>>('/admin/messaging-switches').then((r) => r.data.data),

  setAsAdmin: ({ channel, purpose, enabled }: SwitchToggleBody) =>
    apiClient.put<Envelope<SwitchCell>>('/admin/messaging-switches', { channel, purpose, enabled }).then((r) => r.data.data),
}
