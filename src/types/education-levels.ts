/** Niveaux RDC : cycles (Maternelle, Primaire, Humanités…) et leurs années, saisis à l'écran. */

export type EducationLevel = {
  id: number
  label: string
  sortOrder: number
  isActive: boolean
  sourceLevelId: number | null
  classCount: number
}

export type EducationCycle = {
  id: number
  label: string
  sortOrder: number
  isActive: boolean
  sourceCycleId: number | null
  levels: EducationLevel[]
}

export type CopyNationalResult = {
  cyclesCreated: number
  cyclesLinked: number
  levelsCreated: number
  levelsLinked: number
}

export type ClassLevelRow = {
  classId: number
  className: string
  academicYear: string | null
  sectionName: string
  optionName: string
  /** Niveau saisi en texte libre à la création de la classe. */
  freeLevel: string
  educationLevelId: number | null
  educationLevelLabel: string | null
  cycleLabel: string | null
}

export type ClassLevelAssignment = {
  classId: number
  educationLevelId: number | null
}

export type EducationLabelPayload = {
  label?: string
  sortOrder?: number
  isActive?: boolean
}

/** Référentiel de l'école, ou modèle national (super-admin). */
export type EducationScope = 'school' | 'national'
