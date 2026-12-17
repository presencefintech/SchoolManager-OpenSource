import type { UserRole } from '@/types/auth'
import type {
  ClassLevelAssignment,
  ClassLevelRow,
  CopyNationalResult,
  EducationCycle,
} from '@/types/education-levels'

/** Rôles qui modifient les niveaux de l'école (même liste que le serveur). */
const WRITE_ROLES: UserRole[] = ['ADMIN', 'SUPER_ADMIN', 'PROMOTER', 'SUPER_ADMIN_NETWORK']

export function canEditEducationLevels(role?: UserRole | null): boolean {
  return role != null && WRITE_ROLES.includes(role)
}

export type LevelOptionGroup = {
  cycleId: number
  cycleLabel: string
  options: { id: number; label: string }[]
}

/**
 * Choix proposés dans la grille des classes : niveaux actifs de cycles actifs, regroupés par cycle,
 * dans l'ordre saisi. Un niveau déjà choisi mais désactivé depuis reste visible pour ne pas l'effacer.
 */
export function levelOptionGroups(cycles: EducationCycle[], keepIds: ReadonlySet<number> = new Set()): LevelOptionGroup[] {
  return [...cycles]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
    .map((cycle) => ({
      cycleId: cycle.id,
      cycleLabel: cycle.label,
      options: [...cycle.levels]
        .filter((level) => (cycle.isActive && level.isActive) || keepIds.has(level.id))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
        .map((level) => ({ id: level.id, label: level.label })),
    }))
    .filter((group) => group.options.length > 0)
}

/** Modifications en attente : seulement les classes dont le choix diffère de l'enregistré. */
export function pendingAssignments(
  rows: ClassLevelRow[],
  drafts: Readonly<Record<number, number | null>>,
): ClassLevelAssignment[] {
  return rows
    .filter((row) => row.classId in drafts && drafts[row.classId] !== row.educationLevelId)
    .map((row) => ({ classId: row.classId, educationLevelId: drafts[row.classId] }))
}

export type ClassLevelSummary = { total: number; attached: number; unattached: number }

export function classLevelSummary(rows: ClassLevelRow[]): ClassLevelSummary {
  const attached = rows.filter((row) => row.educationLevelId !== null).length
  return { total: rows.length, attached, unattached: rows.length - attached }
}

/** Années scolaires présentes dans la liste, la plus récente d'abord. */
export function academicYearsOf(rows: ClassLevelRow[]): string[] {
  return [...new Set(rows.map((row) => row.academicYear).filter((y): y is string => !!y))].sort().reverse()
}

/** Phrase de compte rendu après « Copier le modèle national ». */
export function copyNationalMessage(result: CopyNationalResult): string {
  const created = result.cyclesCreated + result.levelsCreated
  const linked = result.cyclesLinked + result.levelsLinked
  if (created === 0 && linked === 0) return 'Rien à copier : votre école a déjà tout le modèle national.'
  const parts: string[] = []
  if (result.cyclesCreated) parts.push(`${result.cyclesCreated} cycle${result.cyclesCreated > 1 ? 's' : ''}`)
  if (result.levelsCreated) parts.push(`${result.levelsCreated} niveau${result.levelsCreated > 1 ? 'x' : ''}`)
  const head = parts.length ? `Copié : ${parts.join(' et ')}.` : ''
  const tail = linked ? ` ${linked} élément${linked > 1 ? 's' : ''} déjà saisi${linked > 1 ? 's' : ''} relié${linked > 1 ? 's' : ''} au modèle.` : ''
  return `${head}${tail}`.trim()
}

/** Libellé saisi : espaces superflus retirés (le serveur fait de même). */
export function cleanLabel(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}
