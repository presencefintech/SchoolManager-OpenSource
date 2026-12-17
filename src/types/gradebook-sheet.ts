import type { EvaluationType } from '@/types/teacher-grades'

export type GradeEntryStatus = 'REGULAR' | 'ABSENT_JUSTIFIED' | 'DISPENSED'
export type PeriodStatus = 'DRAFT' | 'SUBMITTED' | 'LOCKED'

export interface SheetPeriod {
  id: number
  label: string
  shortLabel: string | null
  kind: 'DAILY_WORK' | 'EXAM'
  divisionLabel: string
  status: PeriodStatus
}

export interface ClassPeriods {
  classId: number
  academicYear: string
  schemeLabel: string
  periods: SheetPeriod[]
}

export interface SheetEvaluation {
  id: number
  clientRef: string | null
  title: string
  type: EvaluationType
  maxScore: number
  evaluatedAt: string
  status: 'DRAFT' | 'PUBLISHED' | 'LOCKED'
}

export interface SheetCell {
  evaluationId: number
  score: number | null
  isAbsent: boolean
  status: GradeEntryStatus | null
  maxScore: number
  /** Version de la note en base (null = case vide). */
  updatedAt: string | null
}

export interface SheetStudent {
  studentId: number
  rollNumber: number
  matricule: string | null
  fullName: string
  cells: Record<string, SheetCell>
  /**
   * Chiffre du bulletin pour la période : notes ramenées au maximum, calculées par le serveur avec
   * le moteur du bulletin. null = maximum de la période non défini (ou branche sans examen).
   */
  periodMark?: { obtained: number | null; max: number | null; counted: number; excused: boolean } | null
}

export interface GradebookSheet {
  classId: number
  className: string
  subjectId: number
  subjectName: string
  academicYear: string
  gradingPeriod: { id: number; label: string; shortLabel: string | null; kind: 'DAILY_WORK' | 'EXAM' }
  periodStatus: PeriodStatus
  writable: boolean
  /** Période verrouillée mais écriture permise en dérogation : chaque envoi exige un motif. */
  lockedOverride?: boolean
  evaluations: SheetEvaluation[]
  students: SheetStudent[]
  periodMaximum: { defined: boolean; maximum: number | null; examExpected: boolean | null }
}

export interface SheetSaveResult {
  columns: Array<{
    clientRef: string
    evaluationId: number | null
    status: 'CREATED' | 'EXISTING' | 'REJECTED'
    code?: string
    message?: string
  }>
  cells: Array<{
    key: string
    status: 'SAVED' | 'REJECTED'
    code?: string
    message?: string
    /** Enregistrée : nouvelle version de la note. */
    updatedAt?: string
    /** Conflit : la note en base et sa version. */
    current?: { score: number | null; status: GradeEntryStatus; updatedAt: string }
  }>
  saved: number
  rejected: number
}

/** Import Excel : rapport de contrôle (rien n'est écrit tant qu'il reste une erreur). */
export type SheetImportIssueCode =
  | 'ABOVE_MAX'
  | 'UNRECOGNIZED_VALUE'
  | 'TOO_MANY_DECIMALS'
  | 'UNMATCHED_ROW'
  | 'STUDENT_LEFT'
  | 'CONFLICT'
  | 'COLUMN_INVALID'
  | 'COLUMN_REMOVED'

export interface SheetImportReport {
  ok: boolean
  summary: {
    rows: number
    toWrite: number
    unchanged: number
    emptyKept: number
    aboveMax: number
    unrecognized: number
    unmatchedRows: number
    conflicts: number
    invalidColumns: number
    newColumns: number
  }
  issues: Array<{
    code: SheetImportIssueCode
    cell: string
    rollNumber: number | null
    studentName: string | null
    column: string | null
    value: string | null
    message: string
  }>
  changes: Array<{
    cell: string
    rollNumber: number
    studentName: string
    column: string
    from: { score: number | null; status: GradeEntryStatus } | null
    to: { score: number | null; status: GradeEntryStatus }
  }>
  newColumns: Array<{ clientRef: string; title: string; maxScore: number; evaluatedAt: string; cells: number }>
}

export interface SheetImportPreview {
  writable: boolean
  /** Import en dérogation (période verrouillée) : la validation exige un motif. */
  lockedOverride?: boolean
  report: SheetImportReport
}

export type SheetImportCommit =
  | { committed: false; report: SheetImportReport }
  | { committed: true; report: SheetImportReport; result: SheetSaveResult }

/** Codes d'erreur portant sur une case de note : corrigeables directement dans la fenêtre d'import. */
export const CORRECTABLE_ISSUES: ReadonlySet<SheetImportIssueCode> = new Set([
  'ABOVE_MAX',
  'UNRECOGNIZED_VALUE',
  'TOO_MANY_DECIMALS',
])

/** Case corrigée à l'écran : adresse Excel (ex. C159) et valeur tapée. */
export interface SheetCellCorrection {
  cell: string
  value: string
}
