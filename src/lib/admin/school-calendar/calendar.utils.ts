/**
 * Règles du calendrier scolaire côté web : pures, sans React, testées.
 * Elles reprennent celles du serveur (school-calendar.service.ts) pour que l'écran
 * annonce exactement ce que le serveur fera.
 */
import type { UserRole } from '@/types/auth'
import type {
  SchoolCalendarEvent,
  SchoolCalendarKind,
  SchoolCalendarPayload,
} from '@/types/school-calendar'

// ── Types d'événements ───────────────────────────────────────────────────

export type KindMeta = {
  label: string
  /** Titre proposé quand l'école choisit ce type. */
  defaultTitle: string
  /** « Pas d'école » coché par défaut. */
  noSchool: boolean
  /** Classes Tailwind : pastille, fond doux, texte. */
  dot: string
  soft: string
  text: string
}

export const KIND_META: Record<SchoolCalendarKind, KindMeta> = {
  PUBLIC_HOLIDAY: {
    label: 'Jour férié',
    defaultTitle: '',
    noSchool: true,
    dot: 'bg-rose-500',
    soft: 'bg-rose-50 ring-rose-200',
    text: 'text-rose-700',
  },
  VACATION: {
    label: 'Vacances',
    defaultTitle: 'Vacances',
    noSchool: true,
    dot: 'bg-amber-500',
    soft: 'bg-amber-50 ring-amber-200',
    text: 'text-amber-800',
  },
  CLOSURE: {
    label: 'Fermeture',
    defaultTitle: 'École fermée',
    noSchool: true,
    dot: 'bg-zinc-700',
    soft: 'bg-zinc-100 ring-zinc-300',
    text: 'text-zinc-800',
  },
  EXAM: {
    label: 'Examens',
    defaultTitle: 'Examens',
    noSchool: false,
    dot: 'bg-violet-500',
    soft: 'bg-violet-50 ring-violet-200',
    text: 'text-violet-700',
  },
  PARENT_MEETING: {
    label: 'Réunion de parents',
    defaultTitle: 'Réunion des parents',
    noSchool: false,
    dot: 'bg-sky-500',
    soft: 'bg-sky-50 ring-sky-200',
    text: 'text-sky-700',
  },
  TERM_START: {
    label: 'Début de trimestre',
    defaultTitle: 'Rentrée du trimestre',
    noSchool: false,
    dot: 'bg-emerald-500',
    soft: 'bg-emerald-50 ring-emerald-200',
    text: 'text-emerald-700',
  },
  TERM_END: {
    label: 'Fin de trimestre',
    defaultTitle: 'Fin du trimestre',
    noSchool: false,
    dot: 'bg-teal-500',
    soft: 'bg-teal-50 ring-teal-200',
    text: 'text-teal-700',
  },
  OTHER: {
    label: 'Autre',
    defaultTitle: '',
    noSchool: false,
    dot: 'bg-slate-400',
    soft: 'bg-slate-50 ring-slate-200',
    text: 'text-slate-700',
  },
}

export const KIND_ORDER: SchoolCalendarKind[] = [
  'VACATION',
  'PUBLIC_HOLIDAY',
  'CLOSURE',
  'EXAM',
  'PARENT_MEETING',
  'TERM_START',
  'TERM_END',
  'OTHER',
]

/** Même liste que SCHOOL_CALENDAR_WRITE_ROLES côté serveur. */
const WRITE_ROLES: readonly UserRole[] = [
  'ADMIN',
  'SUPER_ADMIN',
  'PROMOTER',
  'SUPER_ADMIN_NETWORK',
  'DIRECTOR',
]

export function canEditSchoolCalendar(role?: UserRole | null): boolean {
  return role != null && WRITE_ROLES.includes(role)
}

// ── Dates (AAAA-MM-JJ, sans fuseau) ───────────────────────────────────────

export const MAX_EVENT_DAYS = 120

function toDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`)
}

function fromDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function addDays(ymd: string, days: number): string {
  const d = toDate(ymd)
  d.setUTCDate(d.getUTCDate() + days)
  return fromDate(d)
}

/** 1 = lundi … 7 = dimanche. */
export function isoDow(ymd: string): number {
  const day = toDate(ymd).getUTCDay()
  return day === 0 ? 7 : day
}

export function daysInclusive(start: string, end: string): number {
  return Math.round((toDate(end).getTime() - toDate(start).getTime()) / 86_400_000) + 1
}

export function isValidYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = toDate(value)
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

/** Date du jour sur le poste (l'école et son personnel sont dans le même fuseau). */
export function todayYmd(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// ── Année scolaire RDC : septembre → août ────────────────────────────────────

/** Année de rentrée : 2026 pour l'année 2026-2027. */
export function schoolYearStartOf(ymd: string): number {
  const [y, m] = ymd.split('-').map(Number)
  return m >= 9 ? y : y - 1
}

export function schoolYearRange(startYear: number): { from: string; to: string } {
  return { from: `${startYear}-09-01`, to: `${startYear + 1}-08-31` }
}

export function schoolYearLabel(startYear: number): string {
  return `${startYear}-${startYear + 1}`
}

/** Années civiles couvertes par une année scolaire (pour les jours fériés). */
export function civilYearsOf(startYear: number): [number, number] {
  return [startYear, startYear + 1]
}

// ── Lecture du calendrier ───────────────────────────────────────────────

function active(events: readonly SchoolCalendarEvent[]): SchoolCalendarEvent[] {
  return events.filter((e) => !e.cancelled)
}

export function eventsOn(events: readonly SchoolCalendarEvent[], ymd: string): SchoolCalendarEvent[] {
  return active(events).filter((e) => e.startDate <= ymd && ymd <= e.endDate)
}

/** Le plus court des événements « pas d'école » ce jour-là (comme le serveur). */
export function closureOn(
  events: readonly SchoolCalendarEvent[],
  ymd: string,
): SchoolCalendarEvent | null {
  let best: SchoolCalendarEvent | null = null
  for (const e of eventsOn(events, ymd)) {
    if (!e.noSchool) continue
    if (!best || daysInclusive(e.startDate, e.endDate) < daysInclusive(best.startDate, best.endDate)) {
      best = e
    }
  }
  return best
}

export function isSchoolDay(events: readonly SchoolCalendarEvent[], ymd: string): boolean {
  return isoDow(ymd) <= 5 && !closureOn(events, ymd)
}

/** Prochain jour de cours après `ymd`, ou null au-delà de `maxDays`. */
export function nextSchoolDay(
  events: readonly SchoolCalendarEvent[],
  ymd: string,
  maxDays = MAX_EVENT_DAYS + 14,
): string | null {
  for (let i = 1; i <= maxDays; i += 1) {
    const day = addDays(ymd, i)
    if (isSchoolDay(events, day)) return day
  }
  return null
}

/** Jours de semaine sans école entre deux dates incluses. */
export function closedWeekdays(
  events: readonly SchoolCalendarEvent[],
  from: string,
  to: string,
): number {
  let count = 0
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (isoDow(day) <= 5 && closureOn(events, day)) count += 1
  }
  return count
}

/** Prochain événement « pas d'école » en cours ou à venir. */
export function nextClosure(
  events: readonly SchoolCalendarEvent[],
  today: string,
): SchoolCalendarEvent | null {
  return (
    active(events)
      .filter((e) => e.noSchool && e.endDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null
  )
}

export function upcomingCount(events: readonly SchoolCalendarEvent[], today: string): number {
  return active(events).filter((e) => e.endDate >= today).length
}

// ── Mise en forme ─────────────────────────────────────────────────────────

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
]
const MONTHS_SHORT = [
  'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
  'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
]
const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const DAYS_SHORT = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']

export const WEEKDAY_HEADERS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

export function dayName(ymd: string): string {
  return DAYS[isoDow(ymd) - 1]
}

export function monthLabel(year: number, month: number): string {
  const name = MONTHS[month - 1]
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`
}

/** « lun. 21 déc. » ; l'année seulement si elle diffère de `refYear`. */
export function shortDate(ymd: string, refYear?: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const short = MONTHS_SHORT[m - 1]
  const year = refYear != null && refYear !== y ? ` ${y}` : ''
  return `${DAYS_SHORT[isoDow(ymd) - 1]} ${d} ${short}${year}`
}

export function formatRange(start: string, end: string, refYear?: number): string {
  if (start === end) return shortDate(start, refYear)
  return `${shortDate(start, refYear)} → ${shortDate(end, refYear)}`
}

export function durationLabel(start: string, end: string): string {
  const n = daysInclusive(start, end)
  return n === 1 ? '1 jour' : `${n} jours`
}

/** « lundi 04/01 », comme dans la phrase envoyée aux parents. */
export function dayAndDate(ymd: string): string {
  const [, m, d] = ymd.split('-')
  return `${dayName(ymd)} ${d}/${m}`
}

export type MonthGroup = { key: string; label: string; events: SchoolCalendarEvent[] }

/** Événements groupés par mois de début, dans l'ordre. */
export function groupByMonth(events: readonly SchoolCalendarEvent[]): MonthGroup[] {
  const sorted = [...events].sort(
    (a, b) => a.startDate.localeCompare(b.startDate) || a.id - b.id,
  )
  const groups = new Map<string, MonthGroup>()
  for (const e of sorted) {
    const key = e.startDate.slice(0, 7)
    const [y, m] = key.split('-').map(Number)
    if (!groups.has(key)) groups.set(key, { key, label: monthLabel(y, m), events: [] })
    groups.get(key)!.events.push(e)
  }
  return [...groups.values()]
}

export type MonthCell = { ymd: string; inMonth: boolean; weekend: boolean }

/** Grille lundi → dimanche du mois, semaines complètes. */
export function monthGrid(year: number, month: number): MonthCell[][] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  let cursor = addDays(first, 1 - isoDow(first))
  const weeks: MonthCell[][] = []
  do {
    const week: MonthCell[] = []
    for (let i = 0; i < 7; i += 1) {
      week.push({
        ymd: cursor,
        inMonth: Number(cursor.slice(5, 7)) === month,
        weekend: i >= 5,
      })
      cursor = addDays(cursor, 1)
    }
    weeks.push(week)
  } while (Number(cursor.slice(5, 7)) === month)
  return weeks
}

/** Les 12 mois de l'année scolaire, septembre → août. */
export function schoolYearMonths(startYear: number): Array<{ year: number; month: number }> {
  return Array.from({ length: 12 }, (_, i) => {
    const month = ((8 + i) % 12) + 1
    return { year: month >= 9 ? startYear : startYear + 1, month }
  })
}

// ── Formulaire ────────────────────────────────────────────────────────────

export type EventForm = {
  kind: SchoolCalendarKind
  title: string
  startDate: string
  endDate: string
  singleDay: boolean
  noSchool: boolean
  /** L'école a changé la case « pas d'école » : on ne la recalcule plus au changement de type. */
  noSchoolTouched: boolean
  note: string
}

export function emptyEventForm(today: string, kind: SchoolCalendarKind = 'VACATION'): EventForm {
  return {
    kind,
    title: KIND_META[kind].defaultTitle,
    startDate: today,
    endDate: today,
    singleDay: kind === 'PUBLIC_HOLIDAY',
    noSchool: KIND_META[kind].noSchool,
    noSchoolTouched: false,
    note: '',
  }
}

export function eventToForm(e: SchoolCalendarEvent): EventForm {
  return {
    kind: e.kind,
    title: e.title,
    startDate: e.startDate,
    endDate: e.endDate,
    singleDay: e.startDate === e.endDate,
    noSchool: e.noSchool,
    noSchoolTouched: true,
    note: e.note ?? '',
  }
}

/** Changement de type : titre proposé et « pas d'école » suivent, sauf saisie de l'école. */
export function withKind(form: EventForm, kind: SchoolCalendarKind): EventForm {
  const previousDefault = KIND_META[form.kind].defaultTitle
  const keepTitle = form.title.trim() !== '' && form.title !== previousDefault
  return {
    ...form,
    kind,
    title: keepTitle ? form.title : KIND_META[kind].defaultTitle,
    noSchool: form.noSchoolTouched ? form.noSchool : KIND_META[kind].noSchool,
    singleDay: kind === 'PUBLIC_HOLIDAY' ? true : form.singleDay,
  }
}

/** Erreur de saisie à montrer, ou null (mêmes règles que le serveur). */
export function validateEventForm(form: EventForm): string | null {
  const title = form.title.trim()
  if (title.length < 2) return 'Donnez un titre (au moins 2 caractères).'
  if (title.length > 120) return 'Titre trop long (120 caractères au plus).'
  if (!isValidYmd(form.startDate)) return 'Date de début invalide.'
  const end = form.singleDay ? form.startDate : form.endDate
  if (!isValidYmd(end)) return 'Date de fin invalide.'
  if (end < form.startDate) return 'La date de fin doit être le même jour ou après la date de début.'
  if (daysInclusive(form.startDate, end) > MAX_EVENT_DAYS) {
    return `Un événement ne peut pas dépasser ${MAX_EVENT_DAYS} jours.`
  }
  if (form.note.trim().length > 500) return 'Note trop longue (500 caractères au plus).'
  return null
}

export function formToPayload(form: EventForm): SchoolCalendarPayload {
  return {
    kind: form.kind,
    title: form.title.trim(),
    startDate: form.startDate,
    endDate: form.singleDay ? form.startDate : form.endDate,
    noSchool: form.noSchool,
    note: form.note.trim() || null,
  }
}

/** Autres jours sans école qui chevauchent la période (avertissement, pas un blocage). */
export function overlappingClosures(
  events: readonly SchoolCalendarEvent[],
  start: string,
  end: string,
  excludeId?: number,
): SchoolCalendarEvent[] {
  return active(events).filter(
    (e) => e.noSchool && e.id !== excludeId && e.startDate <= end && start <= e.endDate,
  )
}

/**
 * Phrase que les parents liront la veille, en français (comme le serveur) :
 * « Pas d'école demain (Vacances de Noël) — reprise lundi 04/01. »
 * Null si l'événement ne ferme pas l'école ou tombe un week-end.
 */
export function parentPreview(
  form: EventForm,
  events: readonly SchoolCalendarEvent[],
  excludeId?: number,
): { eve: string; sentence: string } | null {
  if (!form.noSchool || validateEventForm(form)) return null
  const payload = formToPayload(form)
  // Premier jour de semaine fermé par cet événement.
  let firstClosed = payload.startDate
  while (isoDow(firstClosed) >= 6 && firstClosed <= payload.endDate) {
    firstClosed = addDays(firstClosed, 1)
  }
  if (firstClosed > payload.endDate) return null
  const draft: SchoolCalendarEvent = {
    id: -1,
    ...payload,
    holidayCode: null,
    cancelled: false,
    createdAt: '',
    updatedAt: '',
  }
  const others = active(events).filter((e) => e.id !== excludeId)
  const reopen = nextSchoolDay([...others, draft], firstClosed)
  // La veille = le jour de semaine précédent (vendredi pour un lundi fermé).
  let eve = addDays(firstClosed, -1)
  while (isoDow(eve) >= 6) eve = addDays(eve, -1)
  const isTomorrow = addDays(eve, 1) === firstClosed
  const when = isTomorrow ? 'demain' : dayName(firstClosed)
  const tail = reopen ? ` — reprise ${dayAndDate(reopen)}` : ''
  return {
    eve,
    sentence: `Pas d’école ${when} (${payload.title})${tail}.`,
  }
}
