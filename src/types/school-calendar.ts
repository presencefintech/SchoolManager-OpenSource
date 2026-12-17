/** Calendrier scolaire — contrat du serveur (`/web/admin/school-calendar`). */

export type SchoolCalendarKind =
  | 'PUBLIC_HOLIDAY'
  | 'VACATION'
  | 'CLOSURE'
  | 'EXAM'
  | 'PARENT_MEETING'
  | 'TERM_START'
  | 'TERM_END'
  | 'OTHER'

export type SchoolCalendarEvent = {
  id: number
  kind: SchoolCalendarKind
  title: string
  /** AAAA-MM-JJ, date locale de l'école. */
  startDate: string
  /** AAAA-MM-JJ, inclus. */
  endDate: string
  noSchool: boolean
  note: string | null
  /** Jour férié national ajouté depuis la proposition RDC (son nom est traduit pour les parents). */
  holidayCode: string | null
  cancelled: boolean
  createdAt: string
  updatedAt: string
}

export type SchoolCalendarPayload = {
  kind: SchoolCalendarKind
  title: string
  startDate: string
  endDate: string
  noSchool: boolean
  note: string | null
}

export type RdcHolidayProposal = {
  code: string
  title: string
  date: string
  isoDow: number
  onWeekend: boolean
  added: boolean
  removed: boolean
}

export type RdcHolidaysResult = { year: number; added: number; unchanged: number }
