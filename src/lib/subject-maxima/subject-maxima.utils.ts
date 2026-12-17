import type {
  ClassMaxima,
  ClassPeriod,
  MaximaDraftRow,
  MaximaSavePayload,
} from '@/types/subject-maxima'

/**
 * Grille des maxima : aucune valeur proposée par défaut. Une ligne ajoutée arrive vide,
 * « sans examen » se coche explicitement.
 */

/** « 40 », « 40,5 » ou « 40.5 » → nombre ; null si vide, invalide, ≤ 0 ou plus de deux décimales. */
export function parseMax(raw: string): number | null {
  const text = raw.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
  const value = Number(text)
  return value > 0 && value <= 10000 ? value : null
}

/** Affichage français : 40 → « 40 », 40.5 → « 40,5 ». */
export function formatMax(value: number | null): string {
  return value == null ? '' : String(value).replace('.', ',')
}

export function toDraft(view: ClassMaxima | undefined | null): MaximaDraftRow[] {
  return (view?.rows ?? []).map((row) => ({
    subjectId: row.subjectId,
    subjectName: row.subjectName,
    dailyWorkMax: formatMax(row.dailyWorkMax),
    examMax: formatMax(row.examMax),
    noExam: row.examMax == null,
  }))
}

export function newDraftRow(subject: { id: number; name: string }): MaximaDraftRow {
  return { subjectId: subject.id, subjectName: subject.name, dailyWorkMax: '', examMax: '', noExam: false }
}

/** Problème d'une ligne, ou null si elle est complète. */
export function rowProblem(row: MaximaDraftRow): string | null {
  if (parseMax(row.dailyWorkMax) == null) {
    return row.dailyWorkMax.trim() ? 'Maximum de période invalide' : 'Maximum de période à saisir'
  }
  if (!row.noExam && parseMax(row.examMax) == null) {
    return row.examMax.trim() ? "Maximum d'examen invalide" : "Maximum d'examen à saisir, ou cochez « sans examen »"
  }
  return null
}

export function draftProblems(rows: MaximaDraftRow[]): { subjectName: string; problem: string }[] {
  return rows.flatMap((row) => {
    const problem = rowProblem(row)
    return problem ? [{ subjectName: row.subjectName, problem }] : []
  })
}

export function toPayload(rows: MaximaDraftRow[], academicYear?: string): MaximaSavePayload {
  return {
    ...(academicYear ? { academicYear } : {}),
    rows: rows.map((row, i) => ({
      subjectId: row.subjectId,
      dailyWorkMax: parseMax(row.dailyWorkMax) as number,
      examMax: row.noExam ? null : (parseMax(row.examMax) as number),
      sortOrder: (i + 1) * 10,
    })),
  }
}

/** Comparaison sur les valeurs comprises (« 40 » et « 40,0 » sont égales), ordre compris. */
export function isDraftDirty(draft: MaximaDraftRow[], saved: MaximaDraftRow[]): boolean {
  if (draft.length !== saved.length) return true
  return draft.some((row, i) => {
    const other = saved[i]
    return (
      row.subjectId !== other.subjectId ||
      parseMax(row.dailyWorkMax) !== parseMax(other.dailyWorkMax) ||
      row.noExam !== other.noExam ||
      (!row.noExam && parseMax(row.examMax) !== parseMax(other.examMax))
    )
  })
}

export function moveRow<T>(rows: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta
  if (target < 0 || target >= rows.length) return rows
  const next = [...rows]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

/** Nombre de périodes de travaux journaliers et d'examens dans la structure de la classe. */
export function periodCounts(periods: ClassPeriod[]): { dailyWork: number; exam: number } {
  return {
    dailyWork: periods.filter((p) => p.kind === 'DAILY_WORK').length,
    exam: periods.filter((p) => p.kind === 'EXAM').length,
  }
}

/** Maximum de l'année d'une ligne (toutes périodes et examens), ou null si la ligne est incomplète. */
export function yearMax(row: MaximaDraftRow, periods: ClassPeriod[]): number | null {
  if (rowProblem(row) || periods.length === 0) return null
  const { dailyWork, exam } = periodCounts(periods)
  const examMax = row.noExam ? 0 : (parseMax(row.examMax) as number)
  return Math.round(((parseMax(row.dailyWorkMax) as number) * dailyWork + examMax * exam) * 100) / 100
}

/** Maximum général de l'année (somme des lignes complètes) et nombre de lignes incomplètes. */
export function gridTotals(rows: MaximaDraftRow[], periods: ClassPeriod[]): { yearMax: number | null; incomplete: number } {
  let total = 0
  let incomplete = 0
  for (const row of rows) {
    const value = yearMax(row, periods)
    if (value == null) incomplete += 1
    else total += value
  }
  return { yearMax: periods.length === 0 || rows.length === 0 ? null : Math.round(total * 100) / 100, incomplete }
}

/** Classes vers lesquelles copier : même année scolaire, sauf la classe source. */
export function copyTargets<T extends { id: number; academicYear?: string | null }>(
  classes: T[],
  sourceId: number,
  academicYear: string,
): T[] {
  return classes.filter((c) => c.id !== sourceId && (c.academicYear ?? '') === academicYear)
}

export function copyMessage(count: number, rows: number): string {
  const classes = count > 1 ? `${count} classes` : '1 classe'
  return `Grille de ${rows} matière(s) copiée vers ${classes} (leur grille précédente est remplacée).`
}
