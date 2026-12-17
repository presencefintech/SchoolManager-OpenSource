import axios from 'axios'
import { getApiErrorMessage } from '@/lib/api/client'
import type { PaymentPromise, PaymentPromiseStatus } from '@/types/finance'

/** Onglets : actives, tenues, non tenues, autres (caduques, annulées, remplacées), toutes. */
export type PromiseTab = 'ACTIVE' | 'KEPT' | 'BROKEN' | 'OTHER' | 'ALL'

export const PROMISE_STATUS_LABEL: Record<PaymentPromiseStatus, string> = {
  ACTIVE: 'Active',
  KEPT: 'Tenue',
  BROKEN: 'Non tenue',
  CANCELLED: 'Annulée',
  REPLACED: 'Remplacée',
  LAPSED: 'Caduque',
}

export const PROMISE_STATUS_TONE: Record<PaymentPromiseStatus, string> = {
  ACTIVE: 'bg-sky-50 text-sky-700 ring-sky-100',
  KEPT: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  BROKEN: 'bg-red-50 text-red-700 ring-red-100',
  CANCELLED: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
  REPLACED: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
  LAPSED: 'bg-amber-50 text-amber-700 ring-amber-100',
}

/** Délai maximal d'une promesse saisie au guichet (miroir de DESK_MAX_DAYS côté serveur). */
export const DESK_PROMISE_MAX_DAYS = 90
export const WAIVER_MAX_DAYS = 30
export const REASON_MIN_LENGTH = 10

const DAY_MS = 24 * 60 * 60 * 1000

function isoToUtc(iso: string): number {
  return Date.parse(`${iso}T00:00:00.000Z`)
}

export function addDaysIso(iso: string, days: number): string {
  return new Date(isoToUtc(iso) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Date du jour (navigateur) au format AAAA-MM-JJ. */
export function todayIso(now = new Date()): string {
  const pad = (v: number) => String(v).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((isoToUtc(toIso) - isoToUtc(fromIso)) / DAY_MS)
}

/** 15/11/2026 */
export function formatIsoDay(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export type DueTone = 'late' | 'today' | 'soon' | 'later'

/** Échéance relative d'une promesse active ; `null` pour une promesse close. */
export function dueInfo(promise: PaymentPromise, today: string): { label: string; tone: DueTone } | null {
  if (promise.status !== 'ACTIVE') return null
  const days = daysBetween(today, promise.promisedDate)
  if (days < 0) {
    const late = -days
    return { label: `Dépassée de ${late} jour${late > 1 ? 's' : ''}`, tone: 'late' }
  }
  if (days === 0) return { label: 'Aujourd’hui', tone: 'today' }
  if (days === 1) return { label: 'Demain', tone: 'soon' }
  return { label: `Dans ${days} jours`, tone: days <= 7 ? 'soon' : 'later' }
}

export type PromiseStats = {
  active: number
  /** Actives dont l'échéance tombe dans les 7 prochains jours (ou est dépassée, en attente de clôture). */
  dueSoon: number
  /** Promesses tenues ou non tenues clôturées sur 90 jours. */
  closed90: number
  keptRate90: number | null
}

export function promiseStats(items: PaymentPromise[], today: string): PromiseStats {
  const active = items.filter((p) => p.status === 'ACTIVE')
  const horizon = addDaysIso(today, 7)
  const since = isoToUtc(addDaysIso(today, -90))
  const decided = items.filter(
    (p) => (p.status === 'KEPT' || p.status === 'BROKEN') && p.closedAt && Date.parse(p.closedAt) >= since,
  )
  const kept = decided.filter((p) => p.status === 'KEPT').length
  return {
    active: active.length,
    dueSoon: active.filter((p) => p.promisedDate <= horizon).length,
    closed90: decided.length,
    keptRate90: decided.length ? kept / decided.length : null,
  }
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function haystack(p: PaymentPromise): string {
  return normalize(
    [
      ...p.students.map((s) => `${s.name} ${s.className ?? ''}`),
      p.parent?.name ?? '',
      p.parent?.phone ?? '',
      p.parent?.phone?.replace(/^\+243/, '0') ?? '',
    ].join(' '),
  )
}

/** Onglet + recherche ; les actives sont triées par échéance la plus proche, le reste par date de saisie. */
export function filterPromises(items: PaymentPromise[], tab: PromiseTab, query: string): PaymentPromise[] {
  const q = normalize(query.trim())
  const rows = items.filter((p) => {
    if (tab === 'OTHER' && !(p.status === 'LAPSED' || p.status === 'CANCELLED' || p.status === 'REPLACED')) return false
    if ((tab === 'ACTIVE' || tab === 'KEPT' || tab === 'BROKEN') && p.status !== tab) return false
    return !q || haystack(p).includes(q)
  })
  if (tab === 'ACTIVE') return [...rows].sort((a, b) => a.promisedDate.localeCompare(b.promisedDate) || a.id - b.id)
  return rows
}

function errorCode(error: unknown): string | undefined {
  if (!axios.isAxiosError(error) && !(error as { isAxiosError?: boolean })?.isAxiosError) return undefined
  const data = (error as { response?: { data?: unknown } }).response?.data as
    | { code?: unknown; errors?: unknown; error?: unknown }
    | undefined
  for (const nested of [data?.errors, data?.error]) {
    if (nested && typeof nested === 'object' && 'code' in nested) return String((nested as { code: unknown }).code)
  }
  return typeof data?.code === 'string' ? data.code : undefined
}

function errorStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status
}

/** 404 : interrupteur DEBT_PROMISES_ENABLED coupé (ou backend sans la route). */
export function isPromisesDisabled(error: unknown): boolean {
  return errorStatus(error) === 404
}

const MESSAGES: Record<string, string> = {
  FEATURE_DISABLED: 'Les promesses de paiement ne sont pas encore activées pour votre école.',
  DATE_INVALID: 'Date invalide.',
  DATE_TOO_SOON: 'La date promise doit être au plus tôt demain.',
  DATE_TOO_FAR: `Au guichet, la date promise ne peut pas dépasser ${DESK_PROMISE_MAX_DAYS} jours.`,
  AMOUNT_INVALID: 'Montant invalide.',
  AMOUNT_ABOVE_BALANCE: 'Le montant dépasse le solde dû de la famille.',
  NOTHING_DUE: 'Cette famille n’a aucune dette à couvrir.',
  UNDER_MORATORIUM: 'Élève sous moratoire actif : aucune promesse n’est nécessaire.',
  PROMISE_ALREADY_ACTIVE: 'Une promesse vient d’être enregistrée pour cette famille. Rechargez la liste.',
  PROMISE_NOT_ACTIVE: 'Cette promesse est déjà terminée.',
  PROMISE_NOT_FOUND: 'Promesse introuvable.',
  STUDENT_NOT_FOUND: 'Élève introuvable.',
  STUDENT_REQUIRED: 'Choisissez un élève.',
  REASON_INVALID: `Motif obligatoire (${REASON_MIN_LENGTH} à 500 caractères).`,
  VALID_DAYS_INVALID: `Validité de 1 à ${WAIVER_MAX_DAYS} jours.`,
  NOTE_TOO_LONG: 'Note trop longue (500 caractères au plus).',
  FORBIDDEN_ROLE: 'Votre rôle ne permet pas cette action.',
}

export function promiseErrorMessage(error: unknown): string {
  const code = errorCode(error)
  if (code && MESSAGES[code]) return MESSAGES[code]
  if (errorStatus(error) === 403) return MESSAGES.FORBIDDEN_ROLE
  return getApiErrorMessage(error)
}

/** Montants des promesses : toujours en USD (base interne du serveur). 50 → « 50 USD », 120.5 → « 120,50 USD ». */
export function formatUsd(amount: number): string {
  const digits = Number.isInteger(amount) ? 0 : 2
  return `${amount.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: 2 })} USD`
}

/** Montant saisi (« 25 », « 25,50 », « 1 200 ») ; `null` si vide, `NaN` si illisible ou ≤ 0. */
export function parseUsdInput(raw: string): number | null {
  const text = raw.replace(/[\s  ]/g, '').replace(',', '.')
  if (!text) return null
  const value = Number(text)
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : NaN
}

/**
 * Un backend antérieur à la liste enrichie ne renvoie que `studentIds` :
 * on complète pour que l'écran affiche « Élève n° 7 » au lieu de planter.
 */
export function normalizePaymentPromises(data: unknown): PaymentPromise[] {
  if (!Array.isArray(data)) return []
  return data.map((raw) => {
    const p = raw as PaymentPromise
    const ids = Array.isArray(p.studentIds) ? p.studentIds : []
    return {
      ...p,
      studentIds: ids,
      students: Array.isArray(p.students) ? p.students : ids.map((id) => ({ id, name: `Élève n° ${id}`, className: null })),
      parent: p.parent ?? null,
      note: p.note ?? null,
    }
  })
}

/**
 * Promesses actives à suivre aujourd'hui : échéance dépassée (en attente de clôture), aujourd'hui ou demain.
 * Ordre : la plus en retard d'abord ; à date égale, la plus ancienne saisie.
 */
export function promisesDueSoon(items: PaymentPromise[], today: string): PaymentPromise[] {
  const tomorrow = addDaysIso(today, 1)
  return items
    .filter((p) => p.status === 'ACTIVE' && p.promisedDate <= tomorrow)
    .sort((a, b) => a.promisedDate.localeCompare(b.promisedDate) || a.createdAt.localeCompare(b.createdAt) || a.id - b.id)
}
