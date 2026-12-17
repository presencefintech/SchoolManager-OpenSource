import { daysBetween, formatIsoDay } from '@/lib/finance/payment-promises'
import type { FamilyFile, PromiseWaiverState } from '@/types/finance'

/**
 * Titre du dossier. Un parent à un seul enfant (le cas le plus courant) voit l'enfant lui-même,
 * pas « Famille X (1 enfant) ».
 */
export function familyHeading(file: FamilyFile): { title: string; subtitle: string | null; single: boolean } {
  const [first] = file.children
  if (file.children.length <= 1) {
    return { title: first?.name ?? 'Élève', subtitle: first?.className ?? null, single: true }
  }
  const surname = first.name.split(/\s+/)[0]
  return { title: `Famille ${surname}`, subtitle: `${file.children.length} enfants`, single: false }
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`
}

export type VerdictTone = 'danger' | 'waiver' | 'ok' | 'neutral'

/** Ce que le décideur doit lire en premier : le parent peut-il promettre depuis l'app, et pourquoi. */
export function familyVerdict(file: FamilyFile): { tone: VerdictTone; title: string; detail: string } {
  const s = file.summary
  const brokenLine = `${plural(s.brokenLast12Months, 'promesse non tenue', 'promesses non tenues')} sur 12 mois (${s.maxBroken} tolérée${s.maxBroken > 1 ? 's' : ''}).`
  if (s.blockReason === 'NO_PARENT_ACCOUNT') {
    return {
      tone: 'neutral',
      title: 'Aucun compte parent',
      detail: 'La famille ne peut pas promettre depuis l’app : seul le guichet peut enregistrer une promesse.',
    }
  }
  if (s.blockReason === 'TOO_MANY_BROKEN') {
    return { tone: 'danger', title: 'Bloquée dans l’app', detail: brokenLine }
  }
  if (s.validWaiver) {
    return {
      tone: 'waiver',
      title: `Dérogation valable jusqu’au ${formatIsoDay(s.validWaiver.validUntil.slice(0, 10))}`,
      detail: `Le parent peut déclarer une promesse de plus depuis l’app. ${brokenLine}`,
    }
  }
  return { tone: 'ok', title: 'Peut promettre depuis l’app', detail: brokenLine }
}

export type WaiverAdvice = 'NEEDED' | 'NOT_NEEDED' | 'ALREADY_VALID' | 'NO_PARENT'

export function waiverAdvice(file: FamilyFile): WaiverAdvice {
  const s = file.summary
  if (s.blockReason === 'NO_PARENT_ACCOUNT') return 'NO_PARENT'
  if (s.blockReason === 'TOO_MANY_BROKEN') return 'NEEDED'
  if (s.validWaiver) return 'ALREADY_VALID'
  return 'NOT_NEEDED'
}

/** Trois faits courts sous le verdict : historique, dernier paiement, pression des relances. */
export function familyFacts(file: FamilyFile): string[] {
  const s = file.summary
  const history = [
    s.kept ? plural(s.kept, 'tenue', 'tenues') : null,
    s.broken ? plural(s.broken, 'non tenue', 'non tenues') : null,
    s.cancelled ? plural(s.cancelled, 'annulée', 'annulées') : null,
  ].filter(Boolean)
  const payment =
    s.daysSinceLastPayment == null
      ? 'Aucun paiement enregistré'
      : s.daysSinceLastPayment === 0
        ? 'Dernier paiement aujourd’hui'
        : `Dernier paiement il y a ${plural(s.daysSinceLastPayment, 'jour', 'jours')}`
  const cap = s.maxPer30Days == null ? 'sans plafond' : `plafond ${s.maxPer30Days}`
  return [
    history.length ? history.join(' · ') : 'Aucune promesse',
    payment,
    `${plural(s.remindersLast30Days, 'relance', 'relances')} sur 30 jours (${cap})`,
  ]
}

export function dueLabel(dueDate: string, todayIso: string): { text: string; late: boolean } {
  const late = daysBetween(dueDate, todayIso)
  if (late < 0) return { text: `Échéance le ${formatIsoDay(dueDate)}`, late: false }
  if (late === 0) return { text: 'Échu aujourd’hui', late: true }
  return { text: `En retard de ${plural(late, 'jour', 'jours')}`, late: true }
}

export function formatMoney(amount: number, currency: string): string {
  const digits = Number.isInteger(amount) ? 0 : 2
  return `${amount.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: 2 })} ${currency.toUpperCase()}`
}

/** 2026-11-12T09:00:00Z → 12/11/2026 (date locale du navigateur). */
export function formatDateTimeDay(iso: string): string {
  const d = new Date(iso)
  const pad = (v: number) => String(v).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

export const REMINDER_KIND_LABEL: Record<string, string> = {
  STAGE: 'Relance du calendrier',
  MANUAL: 'Relance manuelle',
  PROMISE_EVE: 'Rappel la veille de la promesse',
  PROMISE_BROKEN: 'Avis de promesse non tenue',
  PROMISE_RECORDED: 'Confirmation de promesse',
}

export const REMINDER_STATUS_LABEL: Record<string, string> = {
  RESERVED: 'En préparation',
  QUEUED: 'En file',
  SENT: 'Envoyée',
  UNCERTAIN: 'Incertaine',
  RELEASED: 'Non envoyée',
}

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  CASH: 'Espèces',
  ORANGE_MONEY: 'Orange Money',
  MPESA: 'M-Pesa',
  AIRTEL_MONEY: 'Airtel Money',
  BANK: 'Banque',
  CARD: 'Carte',
}

export const WAIVER_STATE_LABEL: Record<PromiseWaiverState, string> = {
  VALID: 'Valable',
  USED: 'Utilisée',
  EXPIRED: 'Expirée',
}

export const WAIVER_STATE_TONE: Record<PromiseWaiverState, string> = {
  VALID: 'bg-violet-50 text-violet-700 ring-violet-100',
  USED: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
  EXPIRED: 'bg-zinc-50 text-zinc-400 ring-zinc-100',
}
