import {
  academicYearsOf,
  canEditEducationLevels,
  classLevelSummary,
  cleanLabel,
  copyNationalMessage,
  levelOptionGroups,
  pendingAssignments,
} from '../education-levels.utils'
import type { ClassLevelRow, EducationCycle } from '@/types/education-levels'

function level(id: number, label: string, sortOrder: number, isActive = true) {
  return { id, label, sortOrder, isActive, sourceLevelId: null, classCount: 0 }
}

const cycles: EducationCycle[] = [
  {
    id: 2,
    label: 'Humanités',
    sortOrder: 40,
    isActive: true,
    sourceCycleId: null,
    levels: [level(21, '4e année', 40), level(20, '1re année', 10), level(22, 'Ancienne', 90, false)],
  },
  { id: 1, label: 'Primaire', sortOrder: 20, isActive: true, sourceCycleId: null, levels: [level(10, '1re année', 10)] },
  { id: 3, label: 'Fermé', sortOrder: 50, isActive: false, sourceCycleId: null, levels: [level(30, 'X', 10)] },
  { id: 4, label: 'Vide', sortOrder: 60, isActive: true, sourceCycleId: null, levels: [] },
]

function row(classId: number, educationLevelId: number | null, academicYear: string | null = '2026-2027'): ClassLevelRow {
  return {
    classId,
    className: `C${classId}`,
    academicYear,
    sectionName: 'S',
    optionName: 'O',
    freeLevel: 'NIVEAU 1',
    educationLevelId,
    educationLevelLabel: null,
    cycleLabel: null,
  }
}

describe('levelOptionGroups', () => {
  it('trie cycles et niveaux, et écarte cycles fermés, niveaux désactivés et cycles vides', () => {
    expect(levelOptionGroups(cycles)).toEqual([
      { cycleId: 1, cycleLabel: 'Primaire', options: [{ id: 10, label: '1re année' }] },
      {
        cycleId: 2,
        cycleLabel: 'Humanités',
        options: [
          { id: 20, label: '1re année' },
          { id: 21, label: '4e année' },
        ],
      },
    ])
  })

  it('garde un niveau désactivé déjà choisi par une classe', () => {
    const groups = levelOptionGroups(cycles, new Set([22, 30]))
    expect(groups.find((g) => g.cycleId === 2)?.options.map((o) => o.id)).toEqual([20, 21, 22])
    expect(groups.find((g) => g.cycleId === 3)?.options.map((o) => o.id)).toEqual([30])
  })
})

describe('pendingAssignments', () => {
  it('ne renvoie que les vrais changements, détachement compris', () => {
    const rows = [row(1, null), row(2, 21), row(3, 21)]
    expect(pendingAssignments(rows, { 1: 21, 2: 21, 3: null })).toEqual([
      { classId: 1, educationLevelId: 21 },
      { classId: 3, educationLevelId: null },
    ])
  })
})

describe('résumés', () => {
  it('compte les classes rattachées', () => {
    expect(classLevelSummary([row(1, null), row(2, 21)])).toEqual({ total: 2, attached: 1, unattached: 1 })
  })

  it('liste les années, la plus récente d’abord', () => {
    expect(academicYearsOf([row(1, null, '2025-2026'), row(2, null, '2026-2027'), row(3, null, null)])).toEqual([
      '2026-2027',
      '2025-2026',
    ])
  })
})

describe('copyNationalMessage', () => {
  it('résume la copie', () => {
    expect(copyNationalMessage({ cyclesCreated: 2, cyclesLinked: 0, levelsCreated: 9, levelsLinked: 1 })).toBe(
      'Copié : 2 cycles et 9 niveaux. 1 élément déjà saisi relié au modèle.',
    )
  })

  it('dit quand il n’y a rien à copier', () => {
    expect(copyNationalMessage({ cyclesCreated: 0, cyclesLinked: 0, levelsCreated: 0, levelsLinked: 0 })).toMatch(
      /Rien à copier/,
    )
  })
})

describe('divers', () => {
  it('droits de modification', () => {
    expect(canEditEducationLevels('ADMIN')).toBe(true)
    expect(canEditEducationLevels('DIRECTOR')).toBe(false)
    expect(canEditEducationLevels(null)).toBe(false)
  })

  it('nettoie un libellé', () => {
    expect(cleanLabel('  4e   année ')).toBe('4e année')
  })
})
