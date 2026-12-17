import { cleanLabel } from '@/lib/education-levels/education-levels.utils'
import type {
  GradingCopyNationalResult,
  GradingCopyYearResult,
  GradingDivisionPayload,
  GradingPeriodKind,
  GradingScheme,
} from '@/types/grading-schemes'

/**
 * Brouillon d'une structure, tel qu'édité à l'écran (champs texte, dates vides = non saisies).
 * Aucune structure n'est proposée par défaut : tout part de la base ou de la saisie.
 */

export type PeriodDraft = {
  /** Clé React stable, y compris pour une période pas encore enregistrée. */
  key: string
  id?: number
  label: string
  shortLabel: string
  kind: GradingPeriodKind
  startsOn: string
  endsOn: string
  evaluationCount: number
}

export type DivisionDraft = {
  key: string
  id?: number
  label: string
  shortLabel: string
  periods: PeriodDraft[]
}

export type SchemeDraft = {
  label: string
  isActive: boolean
  divisions: DivisionDraft[]
}

let sequence = 0
function nextKey(): string {
  sequence += 1
  return `draft-${sequence}`
}

export const PERIOD_KIND_LABELS: Record<GradingPeriodKind, string> = {
  DAILY_WORK: 'Travaux journaliers',
  EXAM: 'Examen',
}

export function toDraft(scheme: GradingScheme): SchemeDraft {
  return {
    label: scheme.label,
    isActive: scheme.isActive,
    divisions: scheme.divisions.map((division) => ({
      key: `division-${division.id}`,
      id: division.id,
      label: division.label,
      shortLabel: division.shortLabel ?? '',
      periods: division.periods.map((period) => ({
        key: `period-${period.id}`,
        id: period.id,
        label: period.label,
        shortLabel: period.shortLabel,
        kind: period.kind,
        startsOn: period.startsOn ?? '',
        endsOn: period.endsOn ?? '',
        evaluationCount: period.evaluationCount,
      })),
    })),
  }
}

export function emptyDraft(): SchemeDraft {
  return { label: '', isActive: true, divisions: [] }
}

export function newDivision(): DivisionDraft {
  return { key: nextKey(), label: '', shortLabel: '', periods: [] }
}

export function newPeriod(kind: GradingPeriodKind): PeriodDraft {
  return { key: nextKey(), label: '', shortLabel: '', kind, startsOn: '', endsOn: '', evaluationCount: 0 }
}

/** Déplace un élément d'une position (delta -1 = monter, +1 = descendre). */
export function moveItem<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

/** Corps envoyé au serveur ; le modèle national n'envoie jamais de dates. */
export function toDivisionsPayload(draft: SchemeDraft, national: boolean): GradingDivisionPayload[] {
  return draft.divisions.map((division) => ({
    ...(division.id ? { id: division.id } : {}),
    label: cleanLabel(division.label),
    shortLabel: cleanLabel(division.shortLabel) || null,
    periods: division.periods.map((period) => ({
      ...(period.id ? { id: period.id } : {}),
      label: cleanLabel(period.label),
      shortLabel: cleanLabel(period.shortLabel),
      kind: period.kind,
      ...(national ? {} : { startsOn: period.startsOn || null, endsOn: period.endsOn || null }),
    })),
  }))
}

/** Le brouillon diffère-t-il de la structure enregistrée ? */
export function isDraftDirty(draft: SchemeDraft, saved: GradingScheme | null, national: boolean): boolean {
  if (!saved) return true
  const reference = toDraft(saved)
  return (
    JSON.stringify({ l: cleanLabel(draft.label), a: draft.isActive, d: toDivisionsPayload(draft, national) }) !==
    JSON.stringify({ l: reference.label, a: reference.isActive, d: toDivisionsPayload(reference, national) })
  )
}

/**
 * Manques évidents, signalés avant l'envoi. Les règles complètes (doublons, ordre et
 * chevauchement des dates, année scolaire) restent celles du serveur, dont le message est affiché.
 */
export function draftProblems(draft: SchemeDraft): string[] {
  const problems: string[] = []
  if (!cleanLabel(draft.label)) problems.push('Donnez un nom à la structure.')
  if (draft.divisions.length === 0) problems.push('Ajoutez au moins une division (ex. « Premier semestre »).')
  draft.divisions.forEach((division, i) => {
    const name = cleanLabel(division.label) || `Division ${i + 1}`
    if (!cleanLabel(division.label)) problems.push(`${name} : nom manquant.`)
    if (division.periods.length === 0) problems.push(`${name} : ajoutez au moins une période.`)
    division.periods.forEach((period, j) => {
      const where = `${name}, période ${j + 1}`
      if (!cleanLabel(period.label) || !cleanLabel(period.shortLabel)) {
        problems.push(`${where} : nom et libellé court obligatoires.`)
      }
      if (Boolean(period.startsOn) !== Boolean(period.endsOn)) {
        problems.push(`${where} : saisissez le début et la fin, ou aucun des deux.`)
      }
    })
  })
  return problems
}

export function schemesOfYear(schemes: GradingScheme[], year: string): GradingScheme[] {
  return schemes.filter((scheme) => scheme.academicYear === year)
}

/** Structure choisie pour chaque cycle (d'après les structures de l'année). */
export function assignmentsByCycle(schemes: GradingScheme[]): Map<number, number> {
  const map = new Map<number, number>()
  for (const scheme of schemes) for (const cycle of scheme.cycles) map.set(cycle.id, scheme.id)
  return map
}

export type GradingYearSummary = {
  structures: number
  cyclesWithStructure: number
  periodsWithoutDates: number
}

export function gradingYearSummary(schemes: GradingScheme[]): GradingYearSummary {
  const active = schemes.filter((scheme) => scheme.isActive)
  return {
    structures: active.length,
    cyclesWithStructure: assignmentsByCycle(active).size,
    periodsWithoutDates: active
      .flatMap((scheme) => scheme.divisions.flatMap((division) => division.periods))
      .filter((period) => !period.startsOn || !period.endsOn).length,
  }
}

/** Année la plus récente, avant `year`, qui a déjà des structures (source d'une reprise). */
export function previousYearWithSchemes(schemes: GradingScheme[], year: string): string | null {
  const years = [...new Set(schemes.map((s) => s.academicYear).filter((y): y is string => Boolean(y)))]
  return years.filter((y) => y < year).sort().pop() ?? null
}

/** Années proposées : celles des classes et celles qui ont déjà des structures, la plus récente d'abord. */
export function gradingYears(classYears: string[], schemes: GradingScheme[]): string[] {
  const all = new Set<string>(classYears)
  for (const scheme of schemes) if (scheme.academicYear) all.add(scheme.academicYear)
  return [...all].sort().reverse()
}

export function copyNationalMessage(result: GradingCopyNationalResult): string {
  const parts = [
    `${result.schemesCreated} structure(s) copiée(s), ${result.assignmentsCreated} cycle(s) affecté(s).`,
  ]
  if (result.cyclesNotCopied.length > 0) {
    parts.push(`Cycles à copier d’abord dans « Niveaux RDC » : ${result.cyclesNotCopied.join(', ')}.`)
  }
  if (result.assignmentsKept.length > 0) {
    parts.push(`Choix déjà faits et conservés : ${result.assignmentsKept.join(', ')}.`)
  }
  parts.push('Saisissez maintenant les dates des périodes.')
  return parts.join(' ')
}

export function copyYearMessage(result: GradingCopyYearResult, fromYear: string): string {
  const parts = [
    `${result.schemesCreated} structure(s) reprise(s) de ${fromYear}, ${result.assignmentsCreated} cycle(s) affecté(s).`,
  ]
  if (result.assignmentsKept.length > 0) {
    parts.push(`Choix déjà faits et conservés : ${result.assignmentsKept.join(', ')}.`)
  }
  parts.push('Les dates ont été décalées d’un an : vérifiez-les.')
  return parts.join(' ')
}
