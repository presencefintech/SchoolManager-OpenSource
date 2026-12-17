import {
  copyTargets,
  draftProblems,
  formatMax,
  gridTotals,
  isDraftDirty,
  moveRow,
  newDraftRow,
  parseMax,
  rowProblem,
  toDraft,
  toPayload,
  yearMax,
} from '../subject-maxima.utils'
import type { ClassPeriod, MaximaDraftRow } from '@/types/subject-maxima'

const period = (id: number, kind: 'DAILY_WORK' | 'EXAM', divisionId: number): ClassPeriod => ({
  id,
  label: `P${id}`,
  shortLabel: `P${id}`,
  kind,
  divisionId,
  divisionLabel: `Semestre ${divisionId}`,
  startsOn: null,
  endsOn: null,
})

/** Humanités : 2 semestres × (2 périodes + examen). */
const humanites = [
  period(11, 'DAILY_WORK', 1),
  period(12, 'DAILY_WORK', 1),
  period(13, 'EXAM', 1),
  period(21, 'DAILY_WORK', 2),
  period(22, 'DAILY_WORK', 2),
  period(23, 'EXAM', 2),
]

const row = (over: Partial<MaximaDraftRow> = {}): MaximaDraftRow => ({
  subjectId: 1,
  subjectName: 'Mathématiques',
  dailyWorkMax: '40',
  examMax: '80',
  noExam: false,
  ...over,
})

describe('parseMax / formatMax', () => {
  it('accepte la virgule française et deux décimales au plus', () => {
    expect(parseMax('40')).toBe(40)
    expect(parseMax(' 40,5 ')).toBe(40.5)
    expect(parseMax('12.25')).toBe(12.25)
    expect(parseMax('1,255')).toBeNull()
  })

  it('refuse le vide, zéro, le négatif et le texte', () => {
    for (const raw of ['', '0', '-4', 'abc', '4e2']) expect(parseMax(raw)).toBeNull()
  })

  it('affiche à la française', () => {
    expect(formatMax(40.5)).toBe('40,5')
    expect(formatMax(null)).toBe('')
  })
})

describe('brouillon de la grille', () => {
  it("relit la grille : un examen vide devient « sans examen »", () => {
    const draft = toDraft({
      classId: 27,
      className: '4e A',
      academicYear: '2026-2027',
      rows: [
        { subjectId: 1, subjectName: 'Maths', subjectCode: null, domainName: null, subDomainName: null, dailyWorkMax: 40, examMax: 80, sortOrder: 10 },
        { subjectId: 2, subjectName: 'EPS', subjectCode: null, domainName: null, subDomainName: null, dailyWorkMax: 10, examMax: null, sortOrder: 20 },
      ],
    })
    expect(draft[1]).toEqual({ subjectId: 2, subjectName: 'EPS', dailyWorkMax: '10', examMax: '', noExam: true })
  })

  it('une ligne ajoutée arrive vide, sans valeur proposée', () => {
    const fresh = newDraftRow({ id: 3, name: 'Français' })
    expect(fresh).toMatchObject({ dailyWorkMax: '', examMax: '', noExam: false })
    expect(rowProblem(fresh)).toBe('Maximum de période à saisir')
  })

  it("exige un maximum d'examen ou la case « sans examen »", () => {
    expect(rowProblem(row({ examMax: '' }))).toContain('sans examen')
    expect(rowProblem(row({ examMax: '', noExam: true }))).toBeNull()
    expect(rowProblem(row({ examMax: 'x' }))).toBe("Maximum d'examen invalide")
  })

  it('liste les lignes incomplètes par matière', () => {
    expect(draftProblems([row(), row({ subjectName: 'EPS', dailyWorkMax: '0' })])).toEqual([
      { subjectName: 'EPS', problem: 'Maximum de période invalide' },
    ])
  })

  it("envoie null pour une branche sans examen, même si un nombre traîne dans la case", () => {
    const payload = toPayload([row(), row({ subjectId: 2, examMax: '20', noExam: true })], '2026-2027')
    expect(payload).toEqual({
      academicYear: '2026-2027',
      rows: [
        { subjectId: 1, dailyWorkMax: 40, examMax: 80, sortOrder: 10 },
        { subjectId: 2, dailyWorkMax: 40, examMax: null, sortOrder: 20 },
      ],
    })
  })

  it('détecte une vraie modification, pas une écriture différente', () => {
    expect(isDraftDirty([row({ dailyWorkMax: '40,0' })], [row()])).toBe(false)
    expect(isDraftDirty([row({ dailyWorkMax: '41' })], [row()])).toBe(true)
    expect(isDraftDirty([row({ subjectId: 2 }), row()], [row(), row({ subjectId: 2 })])).toBe(true)
  })

  it("déplace une ligne dans l'ordre du bulletin", () => {
    expect(moveRow([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
    expect(moveRow([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
  })
})

describe("maximum de l'année", () => {
  it('additionne 4 périodes et 2 examens', () => {
    expect(yearMax(row(), humanites)).toBe(40 * 4 + 80 * 2)
  })

  it("une branche sans examen ne compte que ses périodes", () => {
    expect(yearMax(row({ dailyWorkMax: '10', noExam: true, examMax: '' }), humanites)).toBe(40)
  })

  it('reste inconnu sans structure ou pour une ligne incomplète', () => {
    expect(yearMax(row(), [])).toBeNull()
    expect(yearMax(row({ examMax: '' }), humanites)).toBeNull()
  })

  it('totalise la grille et compte les lignes incomplètes', () => {
    expect(gridTotals([row(), row({ dailyWorkMax: '' })], humanites)).toEqual({ yearMax: 320, incomplete: 1 })
  })
})

describe('copyTargets', () => {
  it("propose les autres classes de la même année seulement", () => {
    const classes = [
      { id: 27, academicYear: '2026-2027' },
      { id: 28, academicYear: '2026-2027' },
      { id: 29, academicYear: '2025-2026' },
      { id: 30, academicYear: null },
    ]
    expect(copyTargets(classes, 27, '2026-2027').map((c) => c.id)).toEqual([28])
  })
})
