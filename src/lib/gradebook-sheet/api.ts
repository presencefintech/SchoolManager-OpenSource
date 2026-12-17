import axios from 'axios'
import { apiClient } from '@/lib/api/client'
import type {
  ClassPeriods,
  GradebookSheet,
  SheetImportCommit,
  SheetImportPreview,
  SheetCellCorrection,
  SheetSaveResult,
} from '@/types/gradebook-sheet'
import type { SavePayload } from './sheet.utils'

function unwrap<T>(payload: unknown): T {
  const body = payload as { data?: T }
  return (body?.data ?? payload) as T
}

type Page = { classId: number; subjectId: number; gradingPeriodId: number }

function importForm(page: Page, file: File, corrections: SheetCellCorrection[] = [], reason?: string | null) {
  const form = new FormData()
  form.append('classId', String(page.classId))
  form.append('subjectId', String(page.subjectId))
  form.append('gradingPeriodId', String(page.gradingPeriodId))
  if (corrections.length > 0) form.append('corrections', JSON.stringify(corrections))
  const motif = reason?.trim()
  if (motif) form.append('reason', motif)
  form.append('file', file)
  return form
}

function fileNameOf(disposition: unknown): string | null {
  return /filename="?([^";]+)"?/i.exec(String(disposition ?? ''))?.[1] ?? null
}

export const gradebookSheetApi = {
  periods: (classId: number) =>
    apiClient
      .get(`/teacher/grades/classes/${classId}/grading-periods`)
      .then((r) => unwrap<ClassPeriods>(r.data)),

  sheet: (page: Page) =>
    apiClient.get('/teacher/grades/sheet', { params: page }).then((r) => unwrap<GradebookSheet>(r.data)),

  save: (body: SavePayload) =>
    apiClient.post('/teacher/grades/sheet', body).then((r) => unwrap<SheetSaveResult>(r.data)),

  printPdf: (page: Page) =>
    apiClient
      .get('/teacher/grades/sheet/print', { params: { ...page, format: 'pdf' }, responseType: 'blob' })
      .then((r) => r.data as Blob),

  /** Modèle Excel pré-rempli (le nom du fichier vient du serveur). */
  template: (page: Page) =>
    apiClient
      .get('/teacher/grades/sheet/template', { params: page, responseType: 'blob' })
      .then((r) => ({ blob: r.data as Blob, fileName: fileNameOf(r.headers['content-disposition']) })),

  /** Contrôle du fichier rempli (cases corrigées ici comprises) : rien n'est écrit. */
  previewImport: (page: Page, file: File, corrections: SheetCellCorrection[] = []) =>
    apiClient
      .post('/teacher/grades/sheet/import/preview', importForm(page, file, corrections))
      .then((r) => unwrap<SheetImportPreview>(r.data)),

  /** Le fichier avec ses erreurs en rouge et une feuille « Erreurs » (corrections recopiées). */
  importReport: (page: Page, file: File, corrections: SheetCellCorrection[] = []) =>
    apiClient
      .post('/teacher/grades/sheet/import/report', importForm(page, file, corrections), { responseType: 'blob' })
      .then((r) => ({ blob: r.data as Blob, fileName: fileNameOf(r.headers['content-disposition']) })),

  /**
   * Validation : le serveur refait le contrôle et n'écrit que si le fichier n'a aucune erreur.
   * En dérogation (période verrouillée), le motif est obligatoire et tracé au journal.
   */
  commitImport: (page: Page, file: File, corrections: SheetCellCorrection[] = [], reason?: string | null) =>
    apiClient
      .post('/teacher/grades/sheet/import', importForm(page, file, corrections, reason))
      .then((r) => unwrap<SheetImportCommit>(r.data)),
}

/**
 * Échec à réessayer plus tard (pas de réseau, serveur indisponible) : les notes restent en file.
 * Les autres échecs (requête refusée) sont montrés à l'enseignant sans relance automatique.
 */
export function isRetryableError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false
  if (!error.response) return true
  return error.response.status >= 500 || error.response.status === 429
}
