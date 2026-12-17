import type { EvaluationType } from '@/types/teacher-grades'
import type { GradeEntryStatus, GradebookSheet, SheetSaveResult } from '@/types/gradebook-sheet'
import { SHEET_TEXTS as T } from './texts'

/**
 * Cahier de cotes : saisie d'une case, file d'attente des cases pas encore envoyées, lecture de la
 * réponse du serveur. Logique pure (testée sans navigateur).
 */

export type CellValue = { score: number | null; status: GradeEntryStatus }

/** Colonne d'une case : une épreuve déjà en base, ou une colonne créée ici (pas encore envoyée). */
export type ColumnRef = { evaluationId: number } | { clientRef: string }

export type PendingColumn = {
  clientRef: string
  title: string
  type: EvaluationType
  maxScore: number
  evaluatedAt: string
}

/**
 * `base` : version de la note vue au moment de la saisie (null = case vide). Le serveur refuse en
 * conflit une case dont la note a changé entre-temps ailleurs.
 */
export type PendingCell = { key: string; column: ColumnRef; studentId: number; value: CellValue; base: string | null }

export type ConflictValue = CellValue & { updatedAt: string }

export type RejectedCell = PendingCell & { message: string; code?: string; current?: ConflictValue }

/** `versions` : dernière version connue de chaque note enregistrée depuis cet appareil. */
export type SheetQueue = {
  columns: PendingColumn[]
  cells: PendingCell[]
  rejected: RejectedCell[]
  versions: Record<string, string>
}

export const EMPTY_QUEUE: SheetQueue = { columns: [], cells: [], rejected: [], versions: {} }

function cellId(column: ColumnRef, studentId: number): string {
  return `${columnId(column)}|${studentId}`
}

function later(a: string | null | undefined, b: string | null | undefined): string | null {
  if (!a) return b ?? null
  if (!b) return a
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b
}

/** Version à joindre à une saisie : la plus récente entre la grille et ce que l'appareil a enregistré. */
export function knownVersion(
  queue: SheetQueue,
  sheet: GradebookSheet | undefined,
  column: ColumnRef,
  studentId: number,
): string | null {
  const fromSheet =
    sheet && 'evaluationId' in column
      ? (sheet.students.find((s) => s.studentId === studentId)?.cells[String(column.evaluationId)]?.updatedAt ?? null)
      : null
  return later(queue.versions[cellId(column, studentId)], fromSheet)
}

export function columnId(ref: ColumnRef): string {
  return 'evaluationId' in ref ? `e:${ref.evaluationId}` : `c:${ref.clientRef}`
}

export type ParsedCell = { ok: true; value: CellValue | null } | { ok: false; error: string }

/** Lecture de ce que l'enseignant tape : note (virgule ou point), A = absence justifiée, D = dispense, vide. */
export function parseCellInput(raw: string, maxScore: number): ParsedCell {
  const text = raw.trim()
  if (text === '') return { ok: true, value: null }
  const upper = text.toUpperCase()
  if (upper === T.absentKey) return { ok: true, value: { score: null, status: 'ABSENT_JUSTIFIED' } }
  if (upper === T.dispensedKey) return { ok: true, value: { score: null, status: 'DISPENSED' } }
  if (!/^\d+([.,]\d{1,2})?$/.test(text)) return { ok: false, error: T.invalidScore }
  const score = Number(text.replace(',', '.'))
  if (score > maxScore) return { ok: false, error: T.aboveMax(maxScore) }
  return { ok: true, value: { score, status: 'REGULAR' } }
}

export function formatNumber(n: number): string {
  return String(n).replace('.', ',')
}

export function formatCell(value: CellValue | null | undefined): string {
  if (!value) return ''
  if (value.status === 'ABSENT_JUSTIFIED') return T.absentKey
  if (value.status === 'DISPENSED') return T.dispensedKey
  return value.score == null ? '' : formatNumber(value.score)
}

/** Valeur enregistrée d'une case de la grille du serveur. */
export function savedValue(sheet: GradebookSheet, studentId: number, evaluationId: number): CellValue | null {
  const cell = sheet.students.find((s) => s.studentId === studentId)?.cells[String(evaluationId)]
  if (!cell) return null
  if (cell.status === 'DISPENSED') return { score: null, status: 'DISPENSED' }
  if (cell.status === 'ABSENT_JUSTIFIED' || cell.isAbsent) return { score: null, status: 'ABSENT_JUSTIFIED' }
  return cell.score == null ? null : { score: cell.score, status: 'REGULAR' }
}

export function sameValue(a: CellValue | null, b: CellValue | null): boolean {
  if (!a || !b) return a === b
  return a.status === b.status && a.score === b.score
}

let keySeq = 0
function newKey(): string {
  keySeq += 1
  return `${Date.now().toString(36)}-${keySeq}-${Math.random().toString(36).slice(2, 8)}`
}

export function newClientRef(): string {
  const uuid =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`
  return `web-${uuid}`
}

/** Met une case en file ; une nouvelle saisie de la même case remplace la précédente. */
export function enqueueCell(
  queue: SheetQueue,
  column: ColumnRef,
  studentId: number,
  value: CellValue,
  base: string | null,
): SheetQueue {
  const id = columnId(column)
  const others = queue.cells.filter((c) => !(columnId(c.column) === id && c.studentId === studentId))
  const rejected = queue.rejected.filter((c) => !(columnId(c.column) === id && c.studentId === studentId))
  return { ...queue, cells: [...others, { key: newKey(), column, studentId, value, base }], rejected }
}

/** Conflit : garder ma note (renvoyée avec la version actuelle) ou celle enregistrée. */
export function resolveConflict(queue: SheetQueue, conflict: RejectedCell, keep: 'mine' | 'server'): SheetQueue {
  const without = {
    ...queue,
    rejected: queue.rejected.filter((c) => !(columnId(c.column) === columnId(conflict.column) && c.studentId === conflict.studentId)),
  }
  if (keep === 'server' || !conflict.current) return without
  return enqueueCell(without, conflict.column, conflict.studentId, conflict.value, conflict.current.updatedAt)
}

export function conflictsOf(queue: SheetQueue): RejectedCell[] {
  return queue.rejected.filter((c) => c.code === 'CONFLICT' && c.current)
}

/** Retire de la file une case revenue à sa valeur enregistrée. */
export function dropCell(queue: SheetQueue, column: ColumnRef, studentId: number): SheetQueue {
  const id = columnId(column)
  return { ...queue, cells: queue.cells.filter((c) => !(columnId(c.column) === id && c.studentId === studentId)) }
}

export function addColumn(queue: SheetQueue, column: PendingColumn): SheetQueue {
  return { ...queue, columns: [...queue.columns, column] }
}

export function pendingValue(queue: SheetQueue, column: ColumnRef, studentId: number): CellValue | undefined {
  const id = columnId(column)
  return queue.cells.find((c) => columnId(c.column) === id && c.studentId === studentId)?.value
}

export function rejectionOf(queue: SheetQueue, column: ColumnRef, studentId: number): RejectedCell | undefined {
  const id = columnId(column)
  return queue.rejected.find((c) => columnId(c.column) === id && c.studentId === studentId)
}

export type SavePayload = {
  classId: number
  subjectId: number
  gradingPeriodId: number
  columns: PendingColumn[]
  cells: Array<{
    key: string
    evaluationId?: number
    clientRef?: string
    studentId: number
    score: number | null
    status: GradeEntryStatus
    baseUpdatedAt: string | null
  }>
  /** Motif d'une écriture en période verrouillée (dérogation), tracé au journal des notes. */
  reason?: string
}

/** Un envoi : toutes les colonnes nouvelles et les cases en file (avec le motif d'une dérogation). */
export function buildPayload(
  queue: SheetQueue,
  page: { classId: number; subjectId: number; gradingPeriodId: number },
  reason?: string | null,
): SavePayload {
  const motif = reason?.trim()
  return {
    ...page,
    ...(motif ? { reason: motif } : {}),
    columns: queue.columns,
    cells: queue.cells.map((c) => ({
      key: c.key,
      ...('evaluationId' in c.column ? { evaluationId: c.column.evaluationId } : { clientRef: c.column.clientRef }),
      studentId: c.studentId,
      score: c.value.score,
      status: c.value.status,
      baseUpdatedAt: c.base,
    })),
  }
}

/**
 * Lit la réponse : les cases enregistrées quittent la file, les refusées passent dans « refusées »
 * avec la raison. Une case ressaisie pendant l'envoi (autre clé) reste en file.
 */
export function applySaveResult(queue: SheetQueue, sent: SavePayload, result: SheetSaveResult): SheetQueue {
  const byKey = new Map(result.cells.map((c) => [c.key, c]))
  const columnResult = new Map(result.columns.map((c) => [c.clientRef, c]))
  const sentRefs = new Set(sent.columns.map((c) => c.clientRef))
  const refused = new Set(result.columns.filter((c) => c.status === 'REJECTED').map((c) => c.clientRef))
  const created = new Map(
    result.columns.filter((c) => c.evaluationId != null).map((c) => [c.clientRef, c.evaluationId as number]),
  )
  // Une case d'une colonne désormais en base la désigne par son épreuve.
  const settle = (column: ColumnRef): ColumnRef =>
    'clientRef' in column && created.has(column.clientRef) ? { evaluationId: created.get(column.clientRef)! } : column
  const inRefusedColumn = (cell: PendingCell) => 'clientRef' in cell.column && refused.has(cell.column.clientRef)

  const rejected = queue.rejected.map((c) => ({ ...c, column: settle(c.column) }))
  const versions = { ...queue.versions }
  const sentCells = new Map(sent.cells.map((c) => [c.key, c]))
  for (const r of result.cells) {
    const original = queue.cells.find((c) => c.key === r.key) ?? null
    const s = sentCells.get(r.key)
    if (r.status === 'SAVED' && r.updatedAt && s) {
      const column = settle(original?.column ?? ('evaluationId' in s && s.evaluationId != null ? { evaluationId: s.evaluationId } : { clientRef: s.clientRef! }))
      versions[cellId(column, s.studentId)] = r.updatedAt
    }
  }
  const cells: PendingCell[] = []
  for (const cell of queue.cells) {
    if (inRefusedColumn(cell)) continue // la colonne refusée est signalée à part, avec son motif
    const r = byKey.get(cell.key)
    const column = settle(cell.column)
    if (!r) {
      // Ressaisie partie après l'envoi : elle s'appuie désormais sur la version que l'envoi a écrite.
      const fresh = versions[cellId(column, cell.studentId)]
      cells.push({ ...cell, column, base: later(fresh, cell.base) })
    } else if (r.status === 'REJECTED') {
      rejected.push({ ...cell, column, message: r.message ?? T.rejected, code: r.code, current: r.current })
    }
  }
  // Colonnes envoyées et traitées (créées, retrouvées ou refusées) : quittent la file.
  const columns = queue.columns.filter((c) => !sentRefs.has(c.clientRef) || !columnResult.has(c.clientRef))
  return { columns, cells, rejected, versions }
}

export type Position = { row: number; col: number }

/** Déplacement au clavier, sans sortir de la grille. Entrée = élève suivant dans la même colonne. */
export function nextPosition(
  pos: Position,
  move: 'down' | 'up' | 'left' | 'right',
  rows: number,
  cols: number,
): Position {
  const clamp = (v: number, n: number) => Math.max(0, Math.min(n - 1, v))
  if (move === 'down') return { row: clamp(pos.row + 1, rows), col: pos.col }
  if (move === 'up') return { row: clamp(pos.row - 1, rows), col: pos.col }
  if (move === 'left') return { row: pos.row, col: clamp(pos.col - 1, cols) }
  return { row: pos.row, col: clamp(pos.col + 1, cols) }
}

