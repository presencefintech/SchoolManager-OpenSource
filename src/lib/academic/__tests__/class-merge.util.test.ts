import { AxiosError, AxiosHeaders } from 'axios'
import {
  canMergeClasses, classifyMergeError, confirmationMatches, formatSlot, groupConflicts, groupCounts,
  rankMergeCandidates, reunionLines, reunionTotal,
} from '../class-merge.util'
import type { ClassListItem, ClassMergePlan } from '@/types/admin'

const cls = (id: number, name: string, over: Partial<ClassListItem> = {}): ClassListItem => ({
  id, name, isActive: true, schoolId: 1, createdAt: '', sectionName: 'Maternelle', optionName: 'Générale', ...over,
})

function axiosError(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('x', 'ERR', config, null, { status, statusText: '', headers: {}, config, data })
}

const emptyReunions: ClassMergePlan['reunions'] = {
  attendanceSheets: [], subjectCoefficients: [], classPeriods: [], feeStructures: [], feeRules: [], feeGridRules: [],
}

describe('rankMergeCandidates', () => {
  const source = { id: 1, name: '1ère Mat', sectionName: 'Maternelle', optionName: 'Générale' }

  it('exclut la source et place le doublon certain en tête', () => {
    const ranked = rankMergeCandidates(source, [cls(1, '1ère Mat'), cls(3, '3e maternelle'), cls(2, '1ère maternelle'), cls(4, '2e Mat')])
    expect(ranked.map((r) => r.cls.id)).not.toContain(1)
    expect(ranked[0]).toMatchObject({ cls: { id: 2 }, match: 'identical' })
    expect(ranked.slice(1).every((r) => r.match !== 'identical')).toBe(true)
  })

  it('doublon de saisie (casse, espaces) : identique', () => {
    const ranked = rankMergeCandidates({ ...source, name: '1ère A' }, [cls(5, '1ERE  a'), cls(6, '1ère B')])
    expect(ranked[0]).toMatchObject({ cls: { id: 5 }, match: 'identical' })
  })

  it('reste trié par nom, numérotation naturelle', () => {
    const ranked = rankMergeCandidates({ ...source, name: 'Zèbre' }, [cls(7, '10e'), cls(8, '2e'), cls(9, '1re')])
    expect(ranked.map((r) => r.cls.name)).toEqual(['1re', '2e', '10e'])
  })
})

describe('groupCounts', () => {
  it('regroupe par domaine, totaux et pluriels', () => {
    const groups = groupCounts({ students: 2, enrollments: 1, grades: 12, evaluations: 1, feeStructures: 0 })
    const pupils = groups.find((g) => g.id === 'pupils')!
    expect(pupils.total).toBe(3)
    expect(pupils.items.find((i) => i.key === 'students')).toEqual({ key: 'students', count: 2, label: 'élèves' })
    expect(groups.find((g) => g.id === 'grades')!.items.find((i) => i.key === 'evaluations')!.label).toBe('évaluation')
    expect(groups.find((g) => g.id === 'fees')!.total).toBe(0)
  })

  it('couvre les 26 volumes du serveur, sans doublon', () => {
    const keys = groupCounts({}).flatMap((g) => g.items.map((i) => i.key))
    expect(keys).toHaveLength(26)
    expect(new Set(keys).size).toBe(26)
  })
})

describe('conflits, réunions, créneaux', () => {
  it('groupe les conflits par nature avec une piste de correction', () => {
    const g = groupConflicts([
      { kind: 'fee', label: 'Minerval : 120 contre 150' },
      { kind: 'student', label: '2 élèves…' },
      { kind: 'fee', label: 'Uniforme : 30 contre 35' },
    ])
    expect(g.map((x) => x.kind)).toEqual(['fee', 'student'])
    expect(g[0].labels).toHaveLength(2)
    expect(g[0].fix).toMatch(/Barèmes/)
  })

  it('dimanche ISO (7) et minutes', () => {
    expect(formatSlot(7, 450)).toBe('dimanche 07h30')
    expect(formatSlot(1, 480)).toBe('lundi 08h00')
  })

  it('réunions : sections non vides seulement, total', () => {
    const r = { ...emptyReunions, feeStructures: [{ fee: 'Minerval', sourceId: 1, targetId: 2 }], classPeriods: [{ dayOfWeek: 2, startMinute: 600, sourceId: 3, targetId: 4 }] }
    const lines = reunionLines(r)
    expect(lines.map((l) => l.section)).toEqual(['Créneaux identiques', 'Barèmes identiques'])
    expect(lines[1].items[0]).toMatch(/paiements déjà reçus reportés/)
    expect(reunionTotal(r)).toBe(2)
  })
})

describe('confirmation, erreurs, droits', () => {
  it('confirmation tolérante à la casse et aux accents, jamais vide', () => {
    expect(confirmationMatches(' 1ERE mat', '1ère Mat')).toBe(true)
    expect(confirmationMatches('1ère B', '1ère Mat')).toBe(false)
    expect(confirmationMatches('', '')).toBe(false)
  })

  it('distingue aperçu périmé, conflit, refus', () => {
    expect(classifyMergeError(axiosError(409, { code: 'CLASS_MERGE_STALE' }))).toBe('stale')
    expect(classifyMergeError(axiosError(409, { success: false, error: { code: 'CLASS_MERGE_CONFLICT' } }))).toBe('conflict')
    expect(classifyMergeError(axiosError(403, { code: 'FORBIDDEN' }))).toBe('forbidden')
    expect(classifyMergeError(new Error('x'))).toBe('other')
  })

  it('ADMIN et SUPER_ADMIN seulement', () => {
    expect(canMergeClasses('ADMIN')).toBe(true)
    expect(canMergeClasses('SUPER_ADMIN')).toBe(true)
    expect(['DIRECTOR', 'IT', 'FINANCE', undefined].some((r) => canMergeClasses(r))).toBe(false)
  })
})
