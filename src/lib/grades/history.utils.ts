import type { GradeHistoryValue } from '@/types/grade-history'

/** Valeur lisible d'une case : note, A (absent justifié), D (dispensé), ou « vide ». */
export function formatHistoryValue(v: GradeHistoryValue): string {
  if (!v) return 'vide'
  if (v.status === 'ABSENT_JUSTIFIED') return 'A'
  if (v.status === 'DISPENSED') return 'D'
  if (v.score == null) return 'vide'
  return String(v.score).replace('.', ',')
}

const ROLE_LABELS: Record<string, string> = {
  TEACHER: 'Enseignant',
  ADMIN: 'Administration',
  SUPER_ADMIN: 'Super-admin',
  DIRECTOR: 'Préfet / direction',
}

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role
}

/** Date et heure locales, en clair (jj/mm/aaaa hh:mm). */
export function formatHistoryDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
