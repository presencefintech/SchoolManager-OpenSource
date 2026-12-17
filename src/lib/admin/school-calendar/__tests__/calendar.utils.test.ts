import type { SchoolCalendarEvent } from '@/types/school-calendar'
import {
  canEditSchoolCalendar,
  closedWeekdays,
  closureOn,
  emptyEventForm,
  formToPayload,
  formatRange,
  groupByMonth,
  monthGrid,
  nextClosure,
  nextSchoolDay,
  overlappingClosures,
  parentPreview,
  schoolYearMonths,
  schoolYearRange,
  schoolYearStartOf,
  validateEventForm,
  withKind,
} from '../calendar.utils'

let id = 1
function ev(p: Partial<SchoolCalendarEvent> & Pick<SchoolCalendarEvent, 'startDate'>): SchoolCalendarEvent {
  return {
    id: id++,
    kind: 'CLOSURE',
    title: 'Fermeture',
    endDate: p.startDate,
    noSchool: true,
    note: null,
    holidayCode: null,
    cancelled: false,
    createdAt: '',
    updatedAt: '',
    ...p,
  }
}

const vacation = ev({ kind: 'VACATION', title: 'Vacances de Noël', startDate: '2026-12-21', endDate: '2027-01-03' })
const christmas = ev({ kind: 'PUBLIC_HOLIDAY', title: 'Noël', startDate: '2026-12-25', holidayCode: 'CHRISTMAS' })
const exams = ev({ kind: 'EXAM', title: 'Examens', startDate: '2026-12-14', endDate: '2026-12-18', noSchool: false })
const removed = ev({ title: 'Grève annulée', startDate: '2026-12-09', cancelled: true })

describe('droits', () => {
  it('administration, promoteur et directeur modifient ; les autres lisent', () => {
    for (const role of ['ADMIN', 'PROMOTER', 'DIRECTOR', 'SUPER_ADMIN', 'SUPER_ADMIN_NETWORK'] as const) {
      expect(canEditSchoolCalendar(role)).toBe(true)
    }
    for (const role of ['IT', 'FINANCE', 'TEACHER', 'MANAGER', 'PARENT'] as const) {
      expect(canEditSchoolCalendar(role)).toBe(false)
    }
    expect(canEditSchoolCalendar(null)).toBe(false)
  })
})

describe('année scolaire', () => {
  it('va de septembre à août', () => {
    expect(schoolYearStartOf('2026-12-08')).toBe(2026)
    expect(schoolYearStartOf('2027-06-30')).toBe(2026)
    expect(schoolYearStartOf('2026-09-01')).toBe(2026)
    expect(schoolYearRange(2026)).toEqual({ from: '2026-09-01', to: '2027-08-31' })
    const months = schoolYearMonths(2026)
    expect(months[0]).toEqual({ year: 2026, month: 9 })
    expect(months[4]).toEqual({ year: 2027, month: 1 })
    expect(months[11]).toEqual({ year: 2027, month: 8 })
  })
})

describe('lecture du calendrier', () => {
  it('un jour férié pendant les vacances s’affiche comme jour férié ; un retrait ne compte plus', () => {
    expect(closureOn([vacation, christmas], '2026-12-25')?.title).toBe('Noël')
    expect(closureOn([exams], '2026-12-15')).toBeNull()
    expect(closureOn([removed], '2026-12-09')).toBeNull()
  })

  it('trouve la reprise et compte les jours sans école', () => {
    expect(nextSchoolDay([vacation], '2026-12-18')).toBe('2027-01-04')
    expect(closedWeekdays([vacation, christmas], '2026-12-21', '2027-01-03')).toBe(10)
    expect(nextClosure([exams, vacation, removed], '2026-12-08')?.id).toBe(vacation.id)
  })

  it('groupe par mois et met les dates en forme', () => {
    const groups = groupByMonth([christmas, exams, vacation])
    expect(groups.map((g) => g.label)).toEqual(['Décembre 2026'])
    expect(groups[0].events.map((e) => e.title)).toEqual(['Examens', 'Vacances de Noël', 'Noël'])
    expect(formatRange('2026-12-21', '2027-01-03', 2026)).toBe('lun. 21 déc. → dim. 3 janv. 2027')
    expect(formatRange('2026-12-25', '2026-12-25', 2026)).toBe('ven. 25 déc.')
  })

  it('construit des semaines complètes du lundi au dimanche', () => {
    const weeks = monthGrid(2026, 12) // 1er décembre 2026 = mardi
    expect(weeks[0][0]).toEqual({ ymd: '2026-11-30', inMonth: false, weekend: false })
    expect(weeks[0][1].ymd).toBe('2026-12-01')
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    expect(weeks[weeks.length - 1][6].ymd).toBe('2027-01-03')
  })
})

describe('formulaire', () => {
  it('le type propose un titre et « pas d’école », sans écraser la saisie', () => {
    const form = emptyEventForm('2026-12-08', 'VACATION')
    expect(form).toMatchObject({ title: 'Vacances', noSchool: true })
    const meeting = withKind(form, 'PARENT_MEETING')
    expect(meeting).toMatchObject({ title: 'Réunion des parents', noSchool: false })
    const typed = withKind({ ...form, title: 'Congé de Pâques' }, 'CLOSURE')
    expect(typed.title).toBe('Congé de Pâques')
    const touched = withKind({ ...form, noSchool: false, noSchoolTouched: true }, 'CLOSURE')
    expect(touched.noSchool).toBe(false)
  })

  it('applique les mêmes règles que le serveur', () => {
    const base = { ...emptyEventForm('2026-12-21'), singleDay: false }
    expect(validateEventForm({ ...base, title: 'V' })).toMatch(/titre/)
    expect(validateEventForm({ ...base, endDate: '2026-12-20' })).toMatch(/fin/)
    expect(validateEventForm({ ...base, startDate: '2026-02-30' })).toMatch(/début/)
    expect(validateEventForm({ ...base, startDate: '2026-01-01', endDate: '2026-12-31' })).toMatch(/120/)
    expect(validateEventForm({ ...base, endDate: '2027-01-03' })).toBeNull()
  })

  it('un seul jour : la fin suit le début', () => {
    const form = { ...emptyEventForm('2027-06-30', 'PUBLIC_HOLIDAY'), title: 'Indépendance', endDate: '2027-07-10' }
    expect(formToPayload(form)).toMatchObject({ startDate: '2027-06-30', endDate: '2027-06-30', noSchool: true, note: null })
  })

  it('signale les chevauchements avec d’autres jours sans école', () => {
    expect(overlappingClosures([vacation, christmas, exams, removed], '2026-12-24', '2026-12-28').map((e) => e.title)).toEqual([
      'Vacances de Noël',
      'Noël',
    ])
    expect(overlappingClosures([vacation], '2026-12-24', '2026-12-28', vacation.id)).toEqual([])
  })
})

describe('aperçu de la phrase parent', () => {
  it('la veille des vacances', () => {
    const form = { ...emptyEventForm('2026-12-21'), title: 'Vacances de Noël', singleDay: false, endDate: '2027-01-03' }
    expect(parentPreview(form, [])).toEqual({
      eve: '2026-12-18',
      sentence: 'Pas d’école lundi (Vacances de Noël) — reprise lundi 04/01.',
    })
  })

  it('un mercredi fermé : « demain » et reprise le jeudi', () => {
    const form = { ...emptyEventForm('2026-12-09', 'CLOSURE'), title: 'Grève des enseignants' }
    expect(parentPreview({ ...form, singleDay: true }, [])?.sentence).toBe(
      'Pas d’école demain (Grève des enseignants) — reprise jeudi 10/12.',
    )
  })

  it('tient compte des autres congés pour la reprise', () => {
    const form = { ...emptyEventForm('2026-12-24', 'CLOSURE'), title: 'Veillée de Noël', singleDay: true }
    expect(parentPreview(form, [vacation])?.sentence).toBe(
      'Pas d’école demain (Veillée de Noël) — reprise lundi 04/01.',
    )
  })

  it('rien quand l’école reste ouverte ou que tout tombe un week-end', () => {
    expect(parentPreview({ ...emptyEventForm('2026-12-14', 'EXAM') }, [])).toBeNull()
    expect(parentPreview({ ...emptyEventForm('2026-12-12', 'CLOSURE'), singleDay: true }, [])).toBeNull()
  })
})
