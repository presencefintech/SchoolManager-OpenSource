import type {
  MonthClosureCheck,
  MonthClosureListItem,
  MonthClosureOrigin,
  MonthReportClosure,
} from '@/types/finance'

const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
]

const pad = (n: number) => String(n).padStart(2, '0')

/** "2026-10" → "octobre 2026" (identique au serveur, sans dépendre de la locale du navigateur). */
export function monthLabelFr(month: string): string {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m || m < 1 || m > 12) return month
  return `${MONTHS_FR[m - 1]} ${y}`
}

/** Bornes calendaires d'un mois : la clôture et le rapport figé portent sur le 1er → dernier jour. */
export function calendarMonthBounds(month: string): { from: string; to: string; reportMonth: string } {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${pad(last)}`, reportMonth: month }
}

/** Mois calendaire précédent : celui qu'on clôture normalement au début du mois. */
export function previousCalendarMonth(now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/**
 * Rôles qui clôturent un mois — comparaison stricte, comme le serveur (closure-roles) :
 * MANAGER, FINANCE et PROMOTER lisent mais ne clôturent pas.
 */
export function canCloseMonth(role: string | null | undefined): boolean {
  return role === 'ADMIN' || role === 'DIRECTOR' || role === 'SUPER_ADMIN'
}

/** Titre court de chaque vérification ; le détail vient du message du serveur. */
const CHECK_TITLES: Record<string, string> = {
  MONTH_NOT_ENDED: 'Mois terminé',
  PREVIOUS_NOT_CLOSED: 'Mois précédent clôturé',
  OPEN_CASH_SESSIONS: 'Aucune caisse ouverte',
  PENDING_REMITTANCES: 'Remises au coffre confirmées',
  JOURNAL_FAILURES: 'Journal comptable sans erreur',
  BOOK_NOT_BACKFILLED: 'Historique repris au journal',
}

export function closureCheckTitle(check: Pick<MonthClosureCheck, 'code'>): string {
  return CHECK_TITLES[check.code] ?? check.code
}

export function readyToClose(checks: MonthClosureCheck[] | undefined): boolean {
  return !!checks && checks.length > 0 && checks.every((c) => c.ok)
}

export function closureOriginLabel(origin: MonthClosureOrigin): string {
  return origin === 'INITIAL_FREEZE' ? 'Gel initial' : 'Clôture'
}

/** Empreinte abrégée, comme sur le PDF figé (16 caractères). */
export function shortFingerprint(sha: string): string {
  return sha.slice(0, 16)
}

function formatDateFr(iso: string): string {
  const d = new Date(iso)
  return `${d.getDate()} ${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`
}

/** Bandeau d'un rapport figé, aligné sur le texte du PDF et de l'Excel. */
export function closureBannerText(closure: Pick<MonthReportClosure, 'origin' | 'closedAt' | 'closedByName' | 'snapshotSha256'>): string {
  const when = formatDateFr(closure.closedAt)
  const who = closure.closedByName ? ` par ${closure.closedByName}` : ' par la direction'
  const head =
    closure.origin === 'INITIAL_FREEZE'
      ? `Mois figé le ${when}, lors de la mise en place, sans vérification de clôture.`
      : `Mois clôturé le ${when}${who}. Document figé, réimprimé à l’identique.`
  return `${head} Empreinte ${shortFingerprint(closure.snapshotSha256)}.`
}

/** Du plus récent au plus ancien, pour la liste affichée. */
export function closuresNewestFirst(rows: MonthClosureListItem[]): MonthClosureListItem[] {
  return [...rows].sort((a, b) => b.month.localeCompare(a.month))
}
