/** Maxima par matière × classe × année (bulletin RDC, lot 2). */

export type MaximaRow = {
  subjectId: number
  subjectName: string
  subjectCode: string | null
  domainName: string | null
  subDomainName: string | null
  /** Maximum d'une période de travaux journaliers. */
  dailyWorkMax: number
  /** Maximum d'un examen ; null = branche sans examen. */
  examMax: number | null
  sortOrder: number
}

export type ClassMaxima = {
  classId: number
  className: string
  academicYear: string
  rows: MaximaRow[]
}

export type MaximaSavePayload = {
  academicYear?: string
  rows: { subjectId: number; dailyWorkMax: number; examMax: number | null; sortOrder: number }[]
}

export type MaximaCopyResult = {
  academicYear: string
  copiedTo: number[]
  rows: number
}

export type GradingPeriodKind = 'DAILY_WORK' | 'EXAM'

/** Période de la structure de l'année d'une classe (GET /admin/grading-schemes/classes/:id/periods). */
export type ClassPeriod = {
  id: number
  label: string
  shortLabel: string
  kind: GradingPeriodKind
  divisionId: number
  divisionLabel: string
  startsOn: string | null
  endsOn: string | null
}

export type ClassGradingStructure = {
  classId: number
  academicYear: string
  cycleLabel: string
  schemeId: number
  schemeLabel: string
  periods: ClassPeriod[]
}

export type ColumnProblem = {
  code: 'NO_MAXIMA' | 'SUBJECT_WITHOUT_MAXIMA' | 'EXAM_NOT_EXPECTED'
  message: string
  subjectId?: number
  evaluationId?: number
}

/** Résultats par colonne : ici seul l'état « prêt / problèmes » est utilisé. */
export type ClassColumnsResults = {
  classId: number
  academicYear: string
  schemeLabel: string
  ready: boolean
  problems: ColumnProblem[]
}

/** Ligne de la grille en cours de saisie (valeurs telles que tapées). */
export type MaximaDraftRow = {
  subjectId: number
  subjectName: string
  dailyWorkMax: string
  examMax: string
  noExam: boolean
}
