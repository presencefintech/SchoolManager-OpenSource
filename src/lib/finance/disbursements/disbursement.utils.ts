import type { UserRole } from '@/types/auth'
import type { ApprovalLevel, DisbursementCurrency, DisbursementDTO, DisbursementStatus, DocType, ExpenseKind } from './types'

/** Règles d'affichage des décaissements : libellés en français simple, droits d'action, accompagnement. */

const STATUS_LABELS: Record<DisbursementStatus, string> = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'En attente d’approbation',
  APPROVED: 'Approuvée — à payer',
  REJECTED: 'Rejetée',
  PAID: 'Payée',
  CANCELLED: 'Annulée',
}
export const statusLabel = (s: DisbursementStatus) => STATUS_LABELS[s]

export type Tone = 'zinc' | 'amber' | 'sky' | 'emerald' | 'rose'
const STATUS_TONES: Record<DisbursementStatus, Tone> = {
  DRAFT: 'zinc',
  SUBMITTED: 'amber',
  APPROVED: 'sky',
  REJECTED: 'rose',
  PAID: 'emerald',
  CANCELLED: 'zinc',
}
export const statusTone = (s: DisbursementStatus) => STATUS_TONES[s]

export const TONE_BADGE: Record<Tone, string> = {
  zinc: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
}

export function levelLabel(level: ApprovalLevel | null): string {
  if (level === 'LOCAL') return 'Manager ou admin'
  if (level === 'PROMOTER') return 'Promoteur'
  return '—'
}

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  INVOICE: 'Facture',
  RECEIPT: 'Reçu',
  QUOTE: 'Devis / bon de commande',
  OTHER: 'Autre pièce',
}

/** USD : « 1 234,50 $ » ; CDF : « 100 000 FC » (jamais convertis ni additionnés). */
export function formatAmount(amount: number, currency: DisbursementCurrency): string {
  const decimals = currency === 'USD' ? 2 : 0
  const fixed = Math.abs(amount).toFixed(decimals)
  const [int, dec] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const sign = amount < 0 ? '-' : ''
  return `${sign}${grouped}${dec ? `,${dec}` : ''} ${currency === 'USD' ? '$' : 'FC'}`
}

const AUTHORS: UserRole[] = ['FINANCE', 'ADMIN', 'PROMOTER']
const DECIDERS: UserRole[] = ['MANAGER', 'ADMIN', 'PROMOTER']
const PAYERS: UserRole[] = ['FINANCE', 'ADMIN']

export const isAuthor = (role?: UserRole | null) => !!role && AUTHORS.includes(role)
export const isDecider = (role?: UserRole | null) => !!role && DECIDERS.includes(role)
export const isPayer = (role?: UserRole | null) => !!role && PAYERS.includes(role)

export const canEditDraft = (d: DisbursementDTO, role?: UserRole | null) => d.status === 'DRAFT' && isAuthor(role)
export const canSubmit = canEditDraft
export const canCancel = (d: DisbursementDTO, role?: UserRole | null) =>
  (d.status === 'DRAFT' || d.status === 'SUBMITTED' || d.status === 'APPROVED') && isAuthor(role)
/** Séparation des rôles : celui qui a approuvé la demande ne la paie pas (le serveur refuse aussi). */
export const isPayBlockedForApprover = (d: Pick<DisbursementDTO, 'decidedById'>, userId?: number | null) =>
  userId != null && d.decidedById === userId

export const canPay = (d: DisbursementDTO, role?: UserRole | null, userId?: number | null) =>
  d.status === 'APPROVED' && isPayer(role) && !isPayBlockedForApprover(d, userId)

/**
 * Décider d'un écart de caisse : promoteur ou admin, jamais celui qui a compté.
 * Le caissier de la session est refusé par le serveur (l'écran ne connaît pas son id).
 */
export const canDecideCashCheck = (
  c: { status: string; countedById: number },
  role?: UserRole | null,
  userId?: number | null,
) => c.status === 'OPEN' && (role === 'ADMIN' || role === 'PROMOTER') && (userId == null || c.countedById !== userId)

/**
 * Indication d'interface seulement : le serveur reste juge (il refuse aussi l'utilisateur
 * lié au demandeur ou au bénéficiaire, que le navigateur ne connaît pas).
 */
export function canApprove(d: DisbursementDTO, user: { role?: UserRole | null; id?: number | null }): boolean {
  if (d.status !== 'SUBMITTED' || !isDecider(user.role)) return false
  if (user.id != null && (user.id === d.createdById || user.id === d.submittedById)) return false
  if (d.requiredLevel === 'PROMOTER') return user.role === 'PROMOTER' || user.role === 'ADMIN'
  return true
}

/** Prochaine étape, en une phrase, pour guider un utilisateur peu à l'aise avec l'outil. */
export function nextStepFor(d: DisbursementDTO): string | null {
  switch (d.status) {
    case 'DRAFT':
      return d.withoutReceipt
        ? 'Joignez la facture, le reçu ou le devis (photo ou PDF), puis soumettez la demande.'
        : 'Vérifiez les informations, puis soumettez la demande pour approbation.'
    case 'SUBMITTED':
      return d.requiredLevel === 'PROMOTER'
        ? 'En attente de la décision du promoteur.'
        : 'En attente de la décision du manager ou de l’admin.'
    case 'APPROVED':
      return 'Approuvée : payez depuis la caisse ou la trésorerie pour enregistrer la dépense.'
    case 'REJECTED':
      return 'Rejetée : consultez le motif. Créez une nouvelle demande si nécessaire.'
    default:
      return null
  }
}

export function approvalExplanation(d: DisbursementDTO): string | null {
  if (!d.requiredLevel || d.appliedThreshold == null) return null
  const t = formatAmount(d.appliedThreshold, d.currency)
  return d.requiredLevel === 'PROMOTER'
    ? `Montant ≥ ${t} : décision du promoteur.`
    : `Montant < ${t} : décision du manager ou de l’admin.`
}

export function varianceLabel(variance: number, currency: DisbursementCurrency): string {
  if (variance === 0) return 'Aucun écart'
  return `${variance < 0 ? 'Manque' : 'Excédent'} ${formatAmount(Math.abs(variance), currency)}`
}

/** Montant saisi : virgule décimale et espaces des milliers acceptés ; null si vide ou illisible. */
function parseCounted(raw: string): number | null {
  const v = raw.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')
  if (v === '' || !/^\d+(\.\d+)?$/.test(v)) return null
  return Number(v)
}

/**
 * Contrôle de caisse : les deux tiroirs sont comptés, même vides (0 tapé exprès).
 * Un champ vide n'est jamais lu comme 0 : ce serait un faux écart égal à tout le tiroir.
 */
export function validateCashCount(
  usd: string,
  cdf: string,
): { ok: true; usd: number; cdf: number } | { ok: false; error: string } {
  const u = parseCounted(usd)
  if (u == null) return { ok: false, error: 'Indiquez les dollars comptés (tapez 0 si le tiroir $ est vide).' }
  const c = parseCounted(cdf)
  if (c == null) return { ok: false, error: 'Indiquez les francs comptés (tapez 0 si le tiroir FC est vide).' }
  return { ok: true, usd: u, cdf: c }
}

/** Catégories courantes des écoles en RDC (document « COMPTABLE », module 04). */
export const EXPENSE_CATEGORIES: { label: string; examples: string; expenseKind: ExpenseKind }[] = [
  { label: 'Personnel', examples: 'Salaires, primes, indemnités', expenseKind: 'OPERATING' },
  { label: 'Fonctionnement', examples: 'Fournitures de bureau', expenseKind: 'OPERATING' },
  { label: 'Pédagogie', examples: 'Matériel didactique', expenseKind: 'OPERATING' },
  { label: 'Énergie', examples: 'SNEL, carburant, groupe électrogène', expenseKind: 'OPERATING' },
  { label: 'Eau', examples: 'REGIDESO, autres fournisseurs', expenseKind: 'OPERATING' },
  { label: 'Entretien', examples: 'Réparations, maintenance', expenseKind: 'OPERATING' },
  { label: 'Transport', examples: 'Déplacements, missions', expenseKind: 'OPERATING' },
  { label: 'Communication', examples: 'Internet, téléphone', expenseKind: 'OPERATING' },
  { label: 'Administration', examples: 'Frais administratifs', expenseKind: 'OPERATING' },
  { label: 'Immobilisations', examples: 'Ordinateurs, bancs, mobilier', expenseKind: 'INVESTMENT' },
]
