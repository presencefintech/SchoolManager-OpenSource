import {
  assignmentsByCycle,
  copyNationalMessage,
  draftProblems,
  gradingYearSummary,
  gradingYears,
  isDraftDirty,
  moveItem,
  newDivision,
  newPeriod,
  previousYearWithSchemes,
  toDivisionsPayload,
  toDraft,
} from '../grading-schemes.utils'
import type { GradingScheme } from '@/types/grading-schemes'

function scheme(overrides: Partial<GradingScheme> = {}): GradingScheme {
  return {
    id: 1,
    label: 'Humanités — 2 semestres',
    academicYear: '2026-2027',
    isActive: true,
    sourceSchemeId: null,
    cycles: [{ id: 41, label: 'Humanités' }],
    divisions: [
      {
        id: 11,
        label: 'Premier semestre',
        shortLabel: null,
        sortOrder: 10,
        periods: [
          { id: 21, label: '1ère période', shortLabel: '1ère P', kind: 'DAILY_WORK', sortOrder: 10, startsOn: '2026-09-01', endsOn: '2026-10-31', evaluationCount: 2 },
          { id: 22, label: 'Examen du 1er semestre', shortLabel: 'Ex.', kind: 'EXAM', sortOrder: 20, startsOn: null, endsOn: null, evaluationCount: 0 },
        ],
      },
    ],
    ...overrides,
  }
}

describe('brouillon', () => {
  it('reprend la structure enregistrée sans changement', () => {
    const saved = scheme()
    expect(isDraftDirty(toDraft(saved), saved, false)).toBe(false)
  })

  it('détecte une date ajoutée ou un ordre changé', () => {
    const saved = scheme()
    const draft = toDraft(saved)
    draft.divisions[0].periods[1].startsOn = '2026-12-10'
    expect(isDraftDirty(draft, saved, false)).toBe(true)

    const moved = toDraft(saved)
    moved.divisions[0].periods = moveItem(moved.divisions[0].periods, 0, 1)
    expect(isDraftDirty(moved, saved, false)).toBe(true)
  })

  it('envoie les identifiants existants, null pour une date vide, et aucune date pour le national', () => {
    const draft = toDraft(scheme())
    draft.divisions[0].periods.push({ ...newPeriod('DAILY_WORK'), label: ' 2ème  période ', shortLabel: '2ème P' })
    const [division] = toDivisionsPayload(draft, false)
    expect(division).toMatchObject({ id: 11, shortLabel: null })
    expect(division.periods[0]).toMatchObject({ id: 21, startsOn: '2026-09-01' })
    expect(division.periods[1]).toMatchObject({ id: 22, startsOn: null, endsOn: null })
    expect(division.periods[2]).toEqual({ label: '2ème période', shortLabel: '2ème P', kind: 'DAILY_WORK', startsOn: null, endsOn: null })

    const [national] = toDivisionsPayload(draft, true)
    expect(national.periods[0]).not.toHaveProperty('startsOn')
  })

  it('signale les manques évidents avant envoi', () => {
    const draft = { label: ' ', isActive: true, divisions: [newDivision()] }
    expect(draftProblems(draft)).toEqual([
      'Donnez un nom à la structure.',
      'Division 1 : nom manquant.',
      'Division 1 : ajoutez au moins une période.',
    ])
    const dated = toDraft(scheme())
    dated.divisions[0].periods[1].startsOn = '2026-12-10'
    expect(draftProblems(dated)).toEqual([
      'Premier semestre, période 2 : saisissez le début et la fin, ou aucun des deux.',
    ])
  })

  it('ne déplace pas hors de la liste', () => {
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
    expect(moveItem([1, 2, 3], 2, -1)).toEqual([1, 3, 2])
  })
})

describe('année', () => {
  it('résume structures, cycles couverts et périodes sans dates (structures actives seulement)', () => {
    const inactive = scheme({ id: 2, isActive: false, cycles: [{ id: 42, label: 'Primaire' }] })
    expect(gradingYearSummary([scheme(), inactive])).toEqual({
      structures: 1,
      cyclesWithStructure: 1,
      periodsWithoutDates: 1,
    })
    expect(assignmentsByCycle([scheme(), inactive])).toEqual(new Map([[41, 1], [42, 2]]))
  })

  it('propose les années des classes et des structures, la plus récente d’abord', () => {
    expect(gradingYears(['2026-2027'], [scheme({ academicYear: '2025-2026' })])).toEqual(['2026-2027', '2025-2026'])
  })

  it('trouve l’année précédente à reprendre', () => {
    const all = [scheme({ academicYear: '2024-2025' }), scheme({ academicYear: '2025-2026' }), scheme({ academicYear: '2026-2027' })]
    expect(previousYearWithSchemes(all, '2026-2027')).toBe('2025-2026')
    expect(previousYearWithSchemes(all, '2024-2025')).toBeNull()
  })

  it('explique le résultat d’une copie nationale', () => {
    expect(
      copyNationalMessage({ schemesCreated: 1, assignmentsCreated: 1, cyclesNotCopied: ['Maternelle'], assignmentsKept: [] }),
    ).toBe(
      '1 structure(s) copiée(s), 1 cycle(s) affecté(s). Cycles à copier d’abord dans « Niveaux RDC » : Maternelle. Saisissez maintenant les dates des périodes.',
    )
  })
})
