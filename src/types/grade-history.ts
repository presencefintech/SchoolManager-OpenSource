import type { GradeEntrySource } from '@/lib/grades/locked-override'
import type { GradeEntryStatus } from '@/types/gradebook-sheet'

export type GradeHistoryValue = { score: number | null; status: GradeEntryStatus } | null

export interface GradeHistoryEntry {
  at: string
  /** CREATE = première saisie de la case ; UPDATE = changement. */
  kind: 'CREATE' | 'UPDATE'
  from: GradeHistoryValue
  to: GradeHistoryValue
  author: { id: number; name: string | null; role: string }
  source: GradeEntrySource
  reason: string | null
  /** Écriture dans une période verrouillée (dérogation). */
  lockedOverride: boolean
}

export interface GradeHistory {
  evaluationId: number
  evaluationTitle: string
  maxScore: number
  studentId: number
  current: GradeHistoryValue
  /** Note saisie avant le journal des premières saisies : son origine n'est pas tracée. */
  untrackedOrigin: boolean
  entries: GradeHistoryEntry[]
}

export type GradeHistoryQuery = { evaluationId: number; studentId: number }
