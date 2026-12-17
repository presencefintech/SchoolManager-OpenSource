import { apiClient } from '@/lib/api/client'
import type { StudentSecurityAction } from '@/types/admin'
import { normalizeStudentListItem, normalizeStudentDetail, normalizeStudentStats } from '@/lib/admin/normalizers'
import type {
  StudentListItem,
  StudentActivity, DossierStatus, Debtor, StudentApplication, PaginatedResponse,
} from '@/types/admin'
import { compressImageFile } from '@/lib/image/compress-image'

/** Corps max par requête batch-photos (limite proxy serverless ~4,5 Mo). */
const BATCH_PHOTOS_CHUNK_BYTES = 3.5 * 1024 * 1024

function mergeBatchPhotosResults(parts: BatchPhotosResult[]): BatchPhotosResult {
  return parts.reduce<BatchPhotosResult>(
    (acc, p) => ({
      matchedCount: acc.matchedCount + p.matchedCount,
      failedCount: acc.failedCount + p.failedCount,
      unmatchedCount: acc.unmatchedCount + p.unmatchedCount,
      processedCount: acc.processedCount + p.processedCount,
      biometricEnrolledCount: (acc.biometricEnrolledCount ?? 0) + (p.biometricEnrolledCount ?? 0),
      unmatchedFiles: [...acc.unmatchedFiles, ...p.unmatchedFiles],
      results: [...acc.results, ...p.results],
    }),
    {
      matchedCount: 0,
      failedCount: 0,
      unmatchedCount: 0,
      processedCount: 0,
      biometricEnrolledCount: 0,
      unmatchedFiles: [],
      results: [],
    },
  )
}

function normalizeDossierStatus(raw: Record<string, unknown>): DossierStatus {
  const checks = (raw.checks && typeof raw.checks === 'object' ? raw.checks : {}) as Record<string, unknown>
  const rate = Number(raw.completionRate ?? 0)
  return {
    studentId: Number(raw.studentId ?? 0),
    hasPhoto: Boolean(raw.hasPhoto ?? checks.photo),
    hasBiometrics: Boolean(raw.hasBiometrics ?? checks.biometrics),
    hasParentContact: Boolean(raw.hasParentContact ?? checks.parent),
    isFinanciallyCleared: Boolean(raw.isFinanciallyCleared ?? checks.payment),
    matricule: typeof raw.matricule === 'string' ? raw.matricule : undefined,
    completionRate: Number.isFinite(rate) ? Math.round(rate <= 1 && rate > 0 ? rate * 100 : rate) : 0,
  }
}

export const studentsApi = {
  getMainDashboard: () =>
    apiClient
      .get<{ success: boolean; data: { stats: Record<string, unknown>; liveMonitoring: unknown } }>(
        '/admin/students/dashboard/main',
      )
      .then((r) => {
        const payload = r.data.data ?? { stats: {}, liveMonitoring: null }
        return {
          stats: normalizeStudentStats((payload.stats ?? {}) as Record<string, unknown>),
          liveMonitoring: payload.liveMonitoring,
        }
      }),

  list: (params?: { page?: number; limit?: number; search?: string; classId?: number; status?: string }) =>
    apiClient.get<{ success: boolean; data: unknown }>('/admin/students', { params })
      .then((r) => {
        const d = r.data.data
        let rows: Record<string, unknown>[] = []
        let total = 0
        let page = 1
        let limit = 20
        let totalPages = 1

        if (Array.isArray(d)) {
          rows = d as Record<string, unknown>[]
          total = rows.length
          limit = rows.length
        } else if (d && typeof d === 'object') {
          const meta = d as Record<string, unknown>
          const rawRows = meta.data ?? meta.items
          rows = Array.isArray(rawRows) ? (rawRows as Record<string, unknown>[]) : []
          total = Number(meta.total ?? rows.length)
          page = Number(meta.page ?? 1)
          limit = Number(meta.limit ?? rows.length)
          totalPages = Number(meta.totalPages ?? meta.lastPage ?? 1)
        }

        return {
          data: rows.map((s) => normalizeStudentListItem(s)),
          total,
          page,
          limit,
          totalPages,
        } satisfies PaginatedResponse<StudentListItem>
      }),

  getDetail: (id: number) =>
    apiClient.get<{ success: boolean; data: Record<string, unknown> }>(`/admin/students/${id}/detail`)
      .then(r => normalizeStudentDetail(r.data.data ?? {})),

  getActivity: (id: number) =>
    apiClient.get<{ success: boolean; data: StudentActivity[] }>(`/admin/students/${id}/activity`)
      .then(r => r.data.data),

  getDossierStatus: (id: number) =>
    apiClient.get<{ success: boolean; data: Record<string, unknown> }>(`/admin/students/${id}/dossier-status`)
      .then(r => normalizeDossierStatus(r.data.data ?? {})),

  getDebtors: () =>
    apiClient.get<{ success: boolean; data: unknown }>('/admin/students/reports/debtors')
      .then((r) => {
        const raw = r.data.data
        const rows = Array.isArray(raw) ? raw : []
        return rows.map((row) => {
          const d = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>
          const totalDue = Number(d.totalDue ?? d.totalFees ?? 0)
          const totalPaid = Number(d.totalPaid ?? d.feesPaid ?? 0)
          const balance = Number(
            d.balance ?? d.feesBalance ?? d.tuitionBalance ?? Math.max(0, totalDue - totalPaid),
          )
          const classObj =
            d.class && typeof d.class === 'object'
              ? (d.class as Record<string, unknown>)
              : null
          return {
            studentId: Number(d.studentId ?? d.id) || 0,
            firstName: typeof d.firstName === 'string' ? d.firstName : '',
            lastName: typeof d.lastName === 'string' ? d.lastName : '',
            className:
              typeof d.className === 'string'
                ? d.className
                : typeof classObj?.name === 'string'
                  ? classObj.name
                  : undefined,
            totalDue: Number.isFinite(totalDue) ? totalDue : 0,
            totalPaid: Number.isFinite(totalPaid) ? totalPaid : 0,
            balance: Number.isFinite(balance) ? balance : 0,
            lastPaymentDate:
              typeof d.lastPaymentDate === 'string' ? d.lastPaymentDate : undefined,
          } satisfies Debtor
        }).filter((d) => d.studentId > 0)
      }),

  listApplications: (params?: { status?: string; page?: number; limit?: number }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<StudentApplication> }>('/admin/students/applications', { params })
      .then(r => r.data.data),

  approveApplication: (id: number) =>
    apiClient.post<{ success: boolean; data: unknown }>(`/admin/students/applications/${id}/approve`)
      .then(r => r.data),

  rejectApplication: (id: number, reason?: string) =>
    apiClient.post<{ success: boolean }>(`/admin/students/applications/${id}/reject`, { reason })
      .then(r => r.data),

  securityAction: (id: number, action: StudentSecurityAction, reason?: string, notifyParents?: boolean) =>
    apiClient.post<{ success: boolean }>(`/admin/students/${id}/security-action`, {
      action,
      reason,
      ...(notifyParents === false && { notifyParents: false }),
    })
      .then(r => r.data),

  /** Archive un élève (suppression logique, restaurable depuis la corbeille). */
  archive: (id: number) =>
    apiClient.delete<{ success: boolean }>(`/admin/students/${id}`).then(r => r.data),

  restore: (id: number) =>
    apiClient.post<{ success: boolean }>(`/admin/students/${id}/restore`).then(r => r.data),

  listArchived: (params?: { page?: number; limit?: number }) =>
    apiClient
      .get<{ success: boolean; data: { items: ArchivedStudent[]; meta: { total: number; page: number; limit: number; totalPages: number } } }>(
        '/admin/students/archived',
        { params },
      )
      .then(r => r.data.data),

  findDuplicates: (threshold?: number) =>
    apiClient
      .get<{ success: boolean; data: DuplicateScan }>('/admin/students/duplicates', {
        params: threshold ? { threshold } : undefined,
      })
      .then(r => r.data.data),

  previewMerge: (targetId: number, sourceId: number) =>
    apiClient
      .get<{ success: boolean; data: MergePreview }>('/admin/students/merge/preview', {
        params: { targetId, sourceId },
      })
      .then(r => r.data.data),

  merge: (targetId: number, sourceId: number) =>
    apiClient
      .post<{ success: boolean; data: MergeResult }>('/admin/students/merge', { targetId, sourceId }, { timeout: 60_000 })
      .then(r => r.data.data),

  logPiiAccess: (id: number, reason: string) =>
    apiClient.post<{ success: boolean }>(`/admin/students/${id}/log-pii-access`, { reason })
      .then(r => r.data),

  listIncompleteDossiers: (params?: { page?: number; limit?: number; gap?: string }) =>
    apiClient
      .get<{
        success: boolean
        data: {
          page: number
          limit: number
          total: number
          totalPages: number
          counts: {
            photo: number
            parent: number
            birthCertificate: number
            emergency: number
            class: number
            pickup: number
          }
          items: Array<{
            id: number
            matricule: string
            name: string
            className: string | null
            missing: string[]
            missingLabels: string[]
          }>
        }
      }>('/admin/students/desk/incomplete', { params })
      .then((r) => r.data.data),

  listGuardians: (studentId: number) =>
    apiClient
      .get<{ success: boolean; data: StudentGuardian[] }>(`/admin/students/${studentId}/guardians`)
      .then((r) => (r.data.data ?? []) as StudentGuardian[]),

  upsertGuardian: (
    studentId: number,
    body: {
      firstName: string
      lastName: string
      phone: string
      relationship?: string
      isPrimary?: boolean
      notifyEnabled?: boolean
      hasSmartphone?: boolean
      preferredChannel?: string
      email?: string
      conflictResolution?: GuardianConflictResolution
    },
  ) =>
    apiClient
      .post<{ success: boolean; data: StudentGuardian }>(`/admin/students/${studentId}/guardians`, body)
      .then((r) => r.data.data as StudentGuardian),

  /** Retire le lien parent ↔ élève (le parent et ses autres enfants ne bougent pas). */
  unlinkGuardian: (studentId: number, parentId: number, body: { reason?: string; confirmNoParentLeft?: boolean } = {}) =>
    apiClient
      .delete<{ success: boolean; data: { removed: true; remainingGuardians: number } }>(
        `/admin/students/${studentId}/guardians/${parentId}`,
        { data: body },
      )
      .then((r) => r.data.data),

  /** Nouveau numéro pour cet élève seulement (le parent partagé n'est pas modifié). */
  detachGuardian: (
    studentId: number,
    parentId: number,
    body: { phone: string; firstName?: string; lastName?: string; conflictResolution?: GuardianConflictResolution },
  ) =>
    apiClient
      .post<{ success: boolean; data: { parentId: number; phone: string; previousParentId: number } }>(
        `/admin/students/${studentId}/guardians/${parentId}/detach`,
        body,
      )
      .then((r) => r.data.data),

  /** Copie les parents d'un frère / d'une sœur de l'école. */
  linkSiblingGuardians: (studentId: number, siblingStudentId: number) =>
    apiClient
      .post<{ success: boolean; data: { linkedParentIds: number[]; alreadyLinked: number[] } }>(
        `/admin/students/${studentId}/guardians/link-sibling`,
        { siblingStudentId },
      )
      .then((r) => r.data.data),

  /** Transfert / réaffectation de classe (même école). */
  transferClass: (
    studentId: number,
    body: { newClassId: number; mode?: 'TRANSFER' | 'CORRECTION'; reason?: string },
  ) =>
    apiClient
      .patch<{
        success: boolean
        data: {
          id: number
          classId: number | null
          previousClassId?: number | null
          newClassId: number
          mode: string
        }
        message?: string
      }>(`/admin/students/${studentId}/transfer`, body)
      .then((r) => r.data),

  /**
   * POST /admin/students/batch-photos
   * Images et/ou ZIP nommés `{numeroCourt}.jpg` / `{matricule}.jpg`.
   */
  batchPhotos: async (files: File[], options?: { enrollBiometrics?: boolean }) => {
    // Images compressées puis envoyées par lots ≤ 3,5 Mo : le proxy serverless
    // rejette (413) tout corps > ~4,5 Mo. Les ZIP partent seuls dans leur lot.
    const prepared = await Promise.all(files.map(compressImageFile))
    const chunks: File[][] = []
    let current: File[] = []
    let currentBytes = 0
    for (const file of prepared) {
      if (current.length && currentBytes + file.size > BATCH_PHOTOS_CHUNK_BYTES) {
        chunks.push(current)
        current = []
        currentBytes = 0
      }
      current.push(file)
      currentBytes += file.size
    }
    if (current.length) chunks.push(current)

    const results: BatchPhotosResult[] = []
    for (const chunk of chunks) {
      const fd = new FormData()
      for (const file of chunk) {
        fd.append('photos', file)
      }
      fd.append('enrollBiometrics', options?.enrollBiometrics === false ? 'false' : 'true')
      const data = await apiClient
        .post<{ success: boolean; data: BatchPhotosResult; message?: string }>(
          '/admin/students/batch-photos',
          fd,
          {
            timeout: 180_000,
            transformRequest: [
              (data: unknown, headers: Record<string, unknown>) => {
                if (typeof FormData !== 'undefined' && data instanceof FormData) {
                  delete headers['Content-Type']
                }
                return data
              },
            ],
          },
        )
        .then((r) => r.data.data)
      results.push(data)
    }
    return mergeBatchPhotosResults(results)
  },

  /** GET /admin/students/numero-court/status — élèves (hors archivés / pré-inscrits) sans N° court. */
  numeroCourtStatus: () =>
    apiClient
      .get<{ success: boolean; data: { missing: number; total: number } }>('/admin/students/numero-court/status')
      .then((r) => r.data.data),

  /** POST /admin/students/numero-court/backfill — attribue les N° manquants (idempotent). */
  numeroCourtBackfill: () =>
    apiClient
      .post<{ success: boolean; data: { assigned: number; remaining: number } }>(
        '/admin/students/numero-court/backfill',
      )
      .then((r) => r.data.data),

  /** GET /admin/students/qr-code/status — élèves actifs de l'école sans QR de badge. */
  qrCodeStatus: () =>
    apiClient
      .get<{ success: boolean; data: { missing: number; total: number } }>('/admin/students/qr-code/status')
      .then((r) => r.data.data),

  /** POST /admin/students/qr-code/backfill — génère les QR manquants, sans toucher aux QR existants. */
  qrCodeBackfill: () =>
    apiClient
      .post<{ success: boolean; data: { generated: number; failed: number; remaining: number } }>(
        '/admin/students/qr-code/backfill',
      )
      .then((r) => r.data.data),
}

export type BatchPhotoMatchKind = 'numeroCourt' | 'matricule'

export type BatchPhotoBiometricStatus = 'READY' | 'SKIPPED' | 'FAILED' | 'UNAVAILABLE'

export type BatchPhotoFileResult = {
  fileName: string
  status: 'matched' | 'unmatched' | 'failed'
  matchKind?: BatchPhotoMatchKind
  matchKey?: string
  studentId?: number
  studentName?: string
  photoUrl?: string
  reason?: string
  biometricStatus?: BatchPhotoBiometricStatus
  biometricReason?: string
}

export type BatchPhotosResult = {
  matchedCount: number
  failedCount: number
  unmatchedCount: number
  processedCount: number
  biometricEnrolledCount?: number
  unmatchedFiles: string[]
  results: BatchPhotoFileResult[]
}

export type StudentGuardian = {
  /** Identifiant du parent (le backend renvoie `parentId`). */
  parentId?: number
  /** @deprecated ancien nom côté web — utiliser `parentId`. */
  id?: number
  firstName: string
  lastName: string
  phone: string
  relationship?: string | null
  isPrimary?: boolean
  notifyEnabled?: boolean
  email?: string | null
  preferredChannel?: 'APP' | 'SMS' | 'WHATSAPP' | string
  /** Autres enfants actuels de ce parent dans l'école (absent si le backend n'est pas à jour). */
  otherChildren?: { id: number; name: string; className: string | null }[]
}

export type GuardianConflictResolution = 'link_existing' | 'create_separate_parent'

export interface DuplicateCandidate {
  id: number
  matricule: string
  lastName: string
  postnom: string | null
  firstName: string
  gender: string | null
  dateOfBirth: string | null
  classId: number | null
  emergencyContactPhone: string | null
  status: string
  createdAt: string
  class?: { name: string } | null
}

export interface DuplicatePair {
  score: number
  reason: 'EXACT_NAME' | 'SIMILAR_NAME' | 'SAME_PHONE_AND_BIRTH'
  a: DuplicateCandidate
  b: DuplicateCandidate
}

export interface DuplicateScan {
  pairs: DuplicatePair[]
  scanned: number
  threshold: number
}

export interface MergePreview {
  target: DuplicateCandidate
  source: DuplicateCandidate
  /** Nombre de lignes rattachées à la fiche secondaire, par table. */
  willMove: Record<string, number>
}

export interface MergeResult {
  targetId: number
  sourceId: number
  summary: Record<string, { moved: number; skippedConflicts: number }>
}

export interface ArchivedStudent {
  id: number
  matricule: string
  lastName: string
  postnom: string | null
  firstName: string
  gender: string | null
  dateOfBirth: string | null
  classId: number | null
  class?: { name: string } | null
  deletedAt: string
}
