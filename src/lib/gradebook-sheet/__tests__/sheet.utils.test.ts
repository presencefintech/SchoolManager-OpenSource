import {
  EMPTY_QUEUE,
  addColumn,
  applySaveResult,
  buildPayload,
  enqueueCell,
  formatCell,
  nextPosition,
  parseCellInput,
  conflictsOf,
  knownVersion,
  pendingValue,
  rejectionOf,
  resolveConflict,
  savedValue,
} from '../sheet.utils'
import type { GradebookSheet } from '@/types/gradebook-sheet'

const page = { classId: 27, subjectId: 5, gradingPeriodId: 11 }

describe('parseCellInput', () => {
  it('lit une note avec virgule ou point, A, D, et le vide', () => {
    expect(parseCellInput('7,5', 10)).toEqual({ ok: true, value: { score: 7.5, status: 'REGULAR' } })
    expect(parseCellInput(' 8.25 ', 10)).toEqual({ ok: true, value: { score: 8.25, status: 'REGULAR' } })
    expect(parseCellInput('a', 10)).toEqual({ ok: true, value: { score: null, status: 'ABSENT_JUSTIFIED' } })
    expect(parseCellInput('D', 10)).toEqual({ ok: true, value: { score: null, status: 'DISPENSED' } })
    expect(parseCellInput('', 10)).toEqual({ ok: true, value: null })
  })

  it('refuse une note au-dessus du barème, négative ou illisible', () => {
    expect(parseCellInput('11', 10)).toEqual({ ok: false, error: 'Au-dessus du barème (sur 10).' })
    expect(parseCellInput('-1', 10).ok).toBe(false)
    expect(parseCellInput('7/10', 10).ok).toBe(false)
    expect(parseCellInput('10', 10).ok).toBe(true)
  })
})

describe('formatCell', () => {
  it('affiche la note à la française, A ou D', () => {
    expect(formatCell({ score: 7.5, status: 'REGULAR' })).toBe('7,5')
    expect(formatCell({ score: null, status: 'ABSENT_JUSTIFIED' })).toBe('A')
    expect(formatCell({ score: null, status: 'DISPENSED' })).toBe('D')
    expect(formatCell(null)).toBe('')
  })
})

describe('file des cases', () => {
  it('une nouvelle saisie de la même case remplace la précédente', () => {
    let q = enqueueCell(EMPTY_QUEUE, { evaluationId: 1 }, 7, { score: 4, status: 'REGULAR' }, null)
    q = enqueueCell(q, { evaluationId: 1 }, 7, { score: 8, status: 'REGULAR' }, null)
    q = enqueueCell(q, { evaluationId: 1 }, 8, { score: 5, status: 'REGULAR' }, null)
    expect(q.cells).toHaveLength(2)
    expect(pendingValue(q, { evaluationId: 1 }, 7)).toEqual({ score: 8, status: 'REGULAR' })
  })

  it("l'envoi porte les colonnes nouvelles et chaque case avec sa colonne", () => {
    let q = addColumn(EMPTY_QUEUE, { clientRef: 'web-abc12345', title: 'Interro 3', type: 'INTERRO', maxScore: 10, evaluatedAt: '2026-10-20' })
    q = enqueueCell(q, { clientRef: 'web-abc12345' }, 7, { score: 9, status: 'REGULAR' }, null)
    q = enqueueCell(q, { evaluationId: 100 }, 8, { score: null, status: 'DISPENSED' }, null)
    const body = buildPayload(q, page)
    expect(body.columns).toHaveLength(1)
    expect(body.cells).toEqual([
      expect.objectContaining({ clientRef: 'web-abc12345', studentId: 7, score: 9, status: 'REGULAR' }),
      expect.objectContaining({ evaluationId: 100, studentId: 8, score: null, status: 'DISPENSED' }),
    ])
  })

  it('période verrouillée en dérogation : le motif (sans espaces autour) part avec l’envoi', () => {
    const q = enqueueCell(EMPTY_QUEUE, { evaluationId: 100 }, 8, { score: 12, status: 'REGULAR' }, null)
    expect(buildPayload(q, page, '  Erreur de recopie signalée  ').reason).toBe('Erreur de recopie signalée')
  })

  it('sans dérogation : aucun motif dans l’envoi', () => {
    const q = enqueueCell(EMPTY_QUEUE, { evaluationId: 100 }, 8, { score: 12, status: 'REGULAR' }, null)
    expect('reason' in buildPayload(q, page)).toBe(false)
    expect('reason' in buildPayload(q, page, '   ')).toBe(false)
  })

  it('réponse : enregistrées retirées, refusées gardées avec la raison, ressaisies pendant l’envoi gardées', () => {
    let q = addColumn(EMPTY_QUEUE, { clientRef: 'web-abc12345', title: 'Interro 3', type: 'INTERRO', maxScore: 10, evaluatedAt: '2026-10-20' })
    q = enqueueCell(q, { clientRef: 'web-abc12345' }, 7, { score: 9, status: 'REGULAR' }, null)
    q = enqueueCell(q, { evaluationId: 100 }, 8, { score: 12, status: 'REGULAR' }, null)
    const sent = buildPayload(q, page)
    // ressaisie de l'élève 7 pendant l'envoi
    q = enqueueCell(q, { clientRef: 'web-abc12345' }, 7, { score: 6, status: 'REGULAR' }, null)
    const after = applySaveResult(q, sent, {
      columns: [{ clientRef: 'web-abc12345', evaluationId: 900, status: 'CREATED' }],
      cells: [
        { key: sent.cells[0].key, status: 'SAVED' },
        { key: sent.cells[1].key, status: 'REJECTED', code: 'INVALID_GRADE_SCORE', message: 'La note ne peut pas dépasser 10.' },
      ],
      saved: 1,
      rejected: 1,
    })
    expect(after.columns).toEqual([])
    // la ressaisie reste en file, rattachée à l'épreuve créée
    expect(after.cells).toEqual([expect.objectContaining({ column: { evaluationId: 900 }, studentId: 7, value: { score: 6, status: 'REGULAR' } })])
    expect(rejectionOf(after, { evaluationId: 100 }, 8)?.message).toBe('La note ne peut pas dépasser 10.')
  })

  it('colonne refusée : elle et ses cases quittent la file (le motif est signalé à part)', () => {
    let q = addColumn(EMPTY_QUEUE, { clientRef: 'web-abc12345', title: 'Interro 3', type: 'INTERRO', maxScore: 10, evaluatedAt: '2026-10-20' })
    q = enqueueCell(q, { clientRef: 'web-abc12345' }, 7, { score: 9, status: 'REGULAR' }, null)
    const sent = buildPayload(q, page)
    const after = applySaveResult(q, sent, {
      columns: [{ clientRef: 'web-abc12345', evaluationId: null, status: 'REJECTED', message: 'Période clôturée.' }],
      cells: [{ key: sent.cells[0].key, status: 'REJECTED', code: 'COLUMN_REJECTED', message: 'Période clôturée.' }],
      saved: 0,
      rejected: 1,
    })
    expect(after).toEqual({ columns: [], cells: [], rejected: [], versions: {} })
  })

  it('une nouvelle saisie efface le refus de la case', () => {
    const q = { ...EMPTY_QUEUE, rejected: [{ key: 'x', column: { evaluationId: 1 }, studentId: 7, value: { score: 12, status: 'REGULAR' as const }, base: null, message: 'trop' }] }
    expect(enqueueCell(q, { evaluationId: 1 }, 7, { score: 9, status: 'REGULAR' }, null).rejected).toEqual([])
  })
})

describe('savedValue', () => {
  const sheet = {
    students: [
      { studentId: 7, cells: { '1': { evaluationId: 1, score: 7.5, isAbsent: false, status: 'REGULAR', maxScore: 10 } } },
      { studentId: 8, cells: { '1': { evaluationId: 1, score: null, isAbsent: true, status: 'ABSENT_JUSTIFIED', maxScore: 10 } } },
      { studentId: 9, cells: { '1': { evaluationId: 1, score: null, isAbsent: false, status: 'DISPENSED', maxScore: 10 } } },
      { studentId: 10, cells: { '1': { evaluationId: 1, score: null, isAbsent: false, status: null, maxScore: 10 } } },
    ],
  } as unknown as GradebookSheet
  it('lit note, absence, dispense, case vide', () => {
    expect(savedValue(sheet, 7, 1)).toEqual({ score: 7.5, status: 'REGULAR' })
    expect(savedValue(sheet, 8, 1)?.status).toBe('ABSENT_JUSTIFIED')
    expect(savedValue(sheet, 9, 1)?.status).toBe('DISPENSED')
    expect(savedValue(sheet, 10, 1)).toBeNull()
  })
})

describe('nextPosition', () => {
  it('se déplace sans sortir de la grille', () => {
    expect(nextPosition({ row: 0, col: 0 }, 'down', 3, 2)).toEqual({ row: 1, col: 0 })
    expect(nextPosition({ row: 2, col: 0 }, 'down', 3, 2)).toEqual({ row: 2, col: 0 })
    expect(nextPosition({ row: 0, col: 0 }, 'left', 3, 2)).toEqual({ row: 0, col: 0 })
    expect(nextPosition({ row: 0, col: 0 }, 'right', 3, 2)).toEqual({ row: 0, col: 1 })
  })
})

describe('versions et conflits', () => {
  const V1 = '2026-10-05T08:00:00.000Z'
  const V2 = '2026-10-05T09:00:00.000Z'
  const V3 = '2026-10-05T10:00:00.000Z'

  it("l'envoi porte la version vue ; une ressaisie partie après l'envoi prend la version écrite", () => {
    let q = enqueueCell(EMPTY_QUEUE, { evaluationId: 100 }, 7, { score: 6, status: 'REGULAR' }, V1)
    const sent = buildPayload(q, page)
    expect(sent.cells[0].baseUpdatedAt).toBe(V1)
    q = enqueueCell(q, { evaluationId: 100 }, 7, { score: 9, status: 'REGULAR' }, V1)
    const after = applySaveResult(q, sent, {
      columns: [],
      cells: [{ key: sent.cells[0].key, status: 'SAVED', updatedAt: V2 }],
      saved: 1,
      rejected: 0,
    })
    expect(after.cells[0].base).toBe(V2)
    expect(after.versions['e:100|7']).toBe(V2)
  })

  it('knownVersion : la plus récente entre la grille et cet appareil', () => {
    const sheet = { students: [{ studentId: 7, cells: { '100': { updatedAt: V3 } } }] } as unknown as GradebookSheet
    const q = { ...EMPTY_QUEUE, versions: { 'e:100|7': V2 } }
    expect(knownVersion(q, sheet, { evaluationId: 100 }, 7)).toBe(V3)
    expect(knownVersion({ ...EMPTY_QUEUE, versions: { 'e:100|7': V2 } }, undefined, { evaluationId: 100 }, 7)).toBe(V2)
    expect(knownVersion(EMPTY_QUEUE, undefined, { evaluationId: 100 }, 7)).toBeNull()
  })

  it('conflit : gardé avec la note du serveur ; « la mienne » renvoie avec la version actuelle', () => {
    const q = enqueueCell(EMPTY_QUEUE, { evaluationId: 100 }, 7, { score: 8, status: 'REGULAR' }, V1)
    const sent = buildPayload(q, page)
    const after = applySaveResult(q, sent, {
      columns: [],
      cells: [
        {
          key: sent.cells[0].key,
          status: 'REJECTED',
          code: 'CONFLICT',
          message: 'modifiée',
          current: { score: 6, status: 'REGULAR', updatedAt: V2 },
        },
      ],
      saved: 0,
      rejected: 1,
    })
    const [conflict] = conflictsOf(after)
    expect(conflict.current).toEqual({ score: 6, status: 'REGULAR', updatedAt: V2 })

    const mine = resolveConflict(after, conflict, 'mine')
    expect(mine.rejected).toEqual([])
    expect(mine.cells).toEqual([expect.objectContaining({ value: { score: 8, status: 'REGULAR' }, base: V2 })])

    const server = resolveConflict(after, conflict, 'server')
    expect(server.rejected).toEqual([])
    expect(server.cells).toEqual([])
  })
})
