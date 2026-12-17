/**
 * Structure de l'année : divisions (semestres, trimestres…) et périodes de notation, saisies à l'écran.
 * Modèle national = sans année ni dates ; structure d'école = pour une année, avec les dates des périodes.
 */

/** Nature d'une période : travaux journaliers (1ère P, 2ème P…) ou examen. */
export type GradingPeriodKind = 'DAILY_WORK' | 'EXAM'

export type GradingPeriod = {
  id: number
  label: string
  shortLabel: string
  kind: GradingPeriodKind
  sortOrder: number
  /** AAAA-MM-JJ, jour local de l'école ; null tant que l'école ne l'a pas saisi. */
  startsOn: string | null
  endsOn: string | null
  evaluationCount: number
}

export type GradingDivision = {
  id: number
  label: string
  shortLabel: string | null
  sortOrder: number
  periods: GradingPeriod[]
}

export type GradingScheme = {
  id: number
  label: string
  academicYear: string | null
  isActive: boolean
  sourceSchemeId: number | null
  divisions: GradingDivision[]
  /** Cycles auxquels la structure s'applique. */
  cycles: { id: number; label: string }[]
}

export type GradingPeriodPayload = {
  id?: number
  label: string
  shortLabel: string
  kind: GradingPeriodKind
  startsOn?: string | null
  endsOn?: string | null
}

export type GradingDivisionPayload = {
  id?: number
  label: string
  shortLabel?: string | null
  periods: GradingPeriodPayload[]
}

export type GradingSchemeCreatePayload = {
  label: string
  academicYear?: string
  divisions: GradingDivisionPayload[]
}

export type GradingSchemeUpdatePayload = {
  label?: string
  isActive?: boolean
  divisions: GradingDivisionPayload[]
}

export type GradingAssignmentPayload = {
  academicYear?: string
  cycleId: number
  schemeId: number | null
}

export type GradingCopyNationalResult = {
  schemesCreated: number
  assignmentsCreated: number
  cyclesNotCopied: string[]
  assignmentsKept: string[]
}

export type GradingCopyYearResult = {
  schemesCreated: number
  assignmentsCreated: number
  assignmentsKept: string[]
}

/** Structure d'une école, ou modèle national (super-admin). */
export type GradingScope = 'school' | 'national'
