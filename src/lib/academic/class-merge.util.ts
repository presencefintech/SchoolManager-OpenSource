import axios from 'axios'
import { classIdentityKey } from '@/lib/academic/class-identity'
import { findSimilarLabel, normalizeLabel } from '@/lib/utils/similar-label.util'
import type {
  ClassListItem, ClassMergeConflictKind, ClassMergeCountKey, ClassMergePlan, ClassMergeWarningKind,
} from '@/types/admin'

/**
 * Logique pure de l'écran « Fusionner deux classes » (testée à part du rendu).
 * Le serveur reste seul juge : ces aides ne font qu'ordonner et expliquer.
 */

// ── Classes candidates ────────────────────────────────────────────

export type MergeCandidateMatch = 'identical' | 'similar' | null

export interface MergeCandidate {
  cls: ClassListItem
  match: MergeCandidateMatch
}

/**
 * Candidates : même section, même option (le serveur filtre déjà l'année), hors source.
 * Ordre : doublon certain (même identité normalisée) → nom proche → le reste par nom.
 */
export function rankMergeCandidates(
  source: { id: number; name: string; sectionName?: string | null; optionName?: string | null },
  classes: ClassListItem[],
): MergeCandidate[] {
  const others = classes.filter((c) => c.id !== source.id)
  const sourceKey = classIdentityKey(source.name, source.sectionName, source.optionName)
  const similar = findSimilarLabel(source.name, others)
  const rank = { identical: 0, similar: 1 } as const
  return others
    .map((cls): MergeCandidate => {
      const identical = classIdentityKey(cls.name, cls.sectionName, cls.optionName) === sourceKey
        || normalizeLabel(cls.name) === normalizeLabel(source.name)
      return { cls, match: identical ? 'identical' : similar?.id === cls.id ? 'similar' : null }
    })
    .sort((a, b) => {
      const ra = a.match ? rank[a.match] : 2
      const rb = b.match ? rank[b.match] : 2
      return ra - rb || a.cls.name.localeCompare(b.cls.name, 'fr', { numeric: true })
    })
}

// ── Volumes ───────────────────────────────────────────────────────

export interface CountGroup {
  id: 'pupils' | 'attendance' | 'grades' | 'fees' | 'timetable' | 'school-life'
  title: string
  items: { key: ClassMergeCountKey; label: string; count: number }[]
  total: number
}

const COUNT_LABELS: Record<ClassMergeCountKey, [string, string]> = {
  students: ['élève', 'élèves'],
  enrollments: ['inscription', 'inscriptions'],
  preEnrollments: ['préinscription', 'préinscriptions'],
  teacherStudents: ['suivi enseignant', 'suivis enseignant'],
  studentApplications: ['candidature', 'candidatures'],
  presences: ['pointage', 'pointages'],
  attendanceSheets: ['feuille d’appel', 'feuilles d’appel'],
  attendanceScanSessions: ['session de scan', 'sessions de scan'],
  attendanceReports: ['rapport de présence', 'rapports de présence'],
  evaluations: ['évaluation', 'évaluations'],
  grades: ['note', 'notes'],
  subjectCoefficients: ['coefficient', 'coefficients'],
  classDeliberations: ['délibération', 'délibérations'],
  assignments: ['devoir', 'devoirs'],
  quizzes: ['quiz', 'quiz'],
  lessonPlans: ['plan de cours', 'plans de cours'],
  classPeriods: ['créneau', 'créneaux'],
  feeStructures: ['barème', 'barèmes'],
  feeRules: ['règle de frais', 'règles de frais'],
  feeGridRules: ['grille de frais', 'grilles de frais'],
  classVisits: ['visite de classe', 'visites de classe'],
  disciplinaryActions: ['sanction', 'sanctions'],
  infirmaryVisits: ['passage à l’infirmerie', 'passages à l’infirmerie'],
  gatePasses: ['bon de sortie', 'bons de sortie'],
  parentMeetings: ['réunion de parents', 'réunions de parents'],
  announcements: ['annonce', 'annonces'],
}

const GROUPS: { id: CountGroup['id']; title: string; keys: ClassMergeCountKey[] }[] = [
  { id: 'pupils', title: 'Élèves et inscriptions', keys: ['students', 'enrollments', 'preEnrollments', 'studentApplications', 'teacherStudents'] },
  { id: 'attendance', title: 'Présences', keys: ['presences', 'attendanceSheets', 'attendanceScanSessions', 'attendanceReports'] },
  { id: 'grades', title: 'Notes et bulletins', keys: ['evaluations', 'grades', 'subjectCoefficients', 'classDeliberations', 'assignments', 'quizzes', 'lessonPlans'] },
  { id: 'fees', title: 'Frais de la classe', keys: ['feeStructures', 'feeGridRules', 'feeRules'] },
  { id: 'timetable', title: 'Emploi du temps', keys: ['classPeriods'] },
  { id: 'school-life', title: 'Vie scolaire', keys: ['disciplinaryActions', 'infirmaryVisits', 'gatePasses', 'parentMeetings', 'classVisits', 'announcements'] },
]

export function countLabel(key: ClassMergeCountKey, n: number): string {
  const [one, many] = COUNT_LABELS[key]
  return n > 1 ? many : one
}

export function groupCounts(counts: Partial<Record<ClassMergeCountKey, number>>): CountGroup[] {
  return GROUPS.map((g) => {
    const items = g.keys.map((key) => ({ key, count: counts[key] ?? 0, label: countLabel(key, counts[key] ?? 0) }))
    return { id: g.id, title: g.title, items, total: items.reduce((s, i) => s + i.count, 0) }
  })
}

// ── Conflits et avertissements ────────────────────────────────────

export const CONFLICT_META: Record<ClassMergeConflictKind, { title: string; fix: string }> = {
  structure: {
    title: 'Structure différente',
    fix: 'Les deux classes doivent avoir la même année, la même section et la même option, et ne pas être verrouillées. Reclassez ou déverrouillez d’abord (page Structure).',
  },
  student: {
    title: 'Élèves présents dans les deux classes',
    fix: 'Un élève ne peut être que dans une seule classe : retirez-le de l’une des deux (fiche élève ou inscription), puis relancez la vérification.',
  },
  attendanceSheet: {
    title: 'Appels du même jour',
    fix: 'Un même élève est pointé des deux côtés, ou une feuille est scellée. Corrigez l’appel du jour indiqué dans le module Présences.',
  },
  subjectCoefficient: {
    title: 'Coefficients différents',
    fix: 'Alignez le coefficient (et les maxima TJ / examen) de la matière sur les deux classes, dans Notes → Coefficients.',
  },
  classPeriod: {
    title: 'Emploi du temps en conflit',
    fix: 'Deux cours différents occupent le même créneau. Déplacez ou supprimez l’un des deux dans l’emploi du temps.',
  },
  fee: {
    title: 'Frais différents',
    fix: 'La même rubrique a un montant différent sur les deux classes. Alignez le barème dans Finances → Barèmes avant de fusionner.',
  },
  deliberation: {
    title: 'Délibérations en double',
    fix: 'Un même élève a été délibéré dans les deux classes pour le même trimestre : supprimez la délibération erronée.',
  },
}

export const WARNING_TITLES: Record<ClassMergeWarningKind, string> = {
  capacity: 'Capacité',
  teacher: 'Titulaire',
  attendanceRule: 'Règle de présence',
  parallelEvaluations: 'Évaluations en parallèle',
  deliberatedTerm: 'Trimestre déjà délibéré',
  inactiveSource: 'Classe déjà désactivée',
}

export function groupConflicts(conflicts: ClassMergePlan['conflicts']) {
  const map = new Map<ClassMergeConflictKind, string[]>()
  for (const c of conflicts) map.set(c.kind, [...(map.get(c.kind) ?? []), c.label])
  return [...map.entries()].map(([kind, labels]) => ({ kind, labels, ...CONFLICT_META[kind] }))
}

// ── Réunions ──────────────────────────────────────────────────────

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

export function formatSlot(dayOfWeek: number, startMinute: number): string {
  const h = String(Math.floor(startMinute / 60)).padStart(2, '0')
  const m = String(startMinute % 60).padStart(2, '0')
  return `${DAYS[dayOfWeek] ?? `jour ${dayOfWeek}`} ${h}h${m}`
}

export function formatDay(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function reunionLines(r: ClassMergePlan['reunions']): { section: string; items: string[] }[] {
  const out = [
    { section: 'Feuilles d’appel réunies', items: r.attendanceSheets.map((s) => `${formatDay(s.date)} — ${s.sourceLines} ligne(s) ajoutée(s) à la feuille gardée`) },
    { section: 'Coefficients identiques', items: r.subjectCoefficients.map((c) => `${c.subject} (${c.academicYear})`) },
    { section: 'Créneaux identiques', items: r.classPeriods.map((p) => formatSlot(p.dayOfWeek, p.startMinute)) },
    { section: 'Barèmes identiques', items: r.feeStructures.map((f) => `${f.fee} — paiements déjà reçus reportés sur le barème gardé`) },
    { section: 'Grilles de frais identiques', items: r.feeGridRules.map((f) => f.fee) },
    { section: 'Règles de frais identiques', items: r.feeRules.map((f) => f.fee) },
  ]
  return out.filter((g) => g.items.length > 0)
}

export function reunionTotal(r: ClassMergePlan['reunions']): number {
  return Object.values(r).reduce((s, list) => s + list.length, 0)
}

// ── Confirmation et erreurs ───────────────────────────────────────

/** La saisie de confirmation tolère casse, accents et espaces — pas une autre classe. */
export function confirmationMatches(typed: string, expected: string): boolean {
  return normalizeLabel(typed).length > 0 && normalizeLabel(typed) === normalizeLabel(expected)
}

export type MergeErrorKind = 'stale' | 'conflict' | 'forbidden' | 'other'

export function classifyMergeError(error: unknown): MergeErrorKind {
  if (!axios.isAxiosError(error)) return 'other'
  const data = error.response?.data as { code?: unknown; error?: { code?: unknown } } | undefined
  const code = typeof data?.code === 'string' ? data.code : typeof data?.error?.code === 'string' ? data.error.code : undefined
  if (code === 'CLASS_MERGE_STALE') return 'stale'
  if (code === 'CLASS_MERGE_CONFLICT') return 'conflict'
  if (error.response?.status === 403) return 'forbidden'
  return 'other'
}

export function canMergeClasses(role?: string | null): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN'
}
