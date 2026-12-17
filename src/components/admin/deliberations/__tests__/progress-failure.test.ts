import { progressFailureMessage } from '../progress-failure'
import type { BulkJobProgress } from '@/lib/admin/api/deliberations.api'

const base: BulkJobProgress = {
  jobId: 'j',
  jobName: 'deliberate-batch',
  schoolId: 2,
  status: 'failed',
  total: 0,
  processed: 0,
  succeeded: 0,
  failed: 1,
  percent: 0,
  updatedAt: '2026-12-09T11:01:51Z',
}

describe('progressFailureMessage', () => {
  it('affiche la cause donnée par le serveur', () => {
    expect(
      progressFailureMessage(
        { ...base, message: 'Aucun coefficient de matière configuré pour cette classe / année.' },
        false,
      ),
    ).toBe('Aucun coefficient de matière configuré pour cette classe / année.')
  })

  it('reprend la première erreur détaillée à défaut de message', () => {
    expect(
      progressFailureMessage({ ...base, errors: [{ entityId: '199', message: 'Élève 199 : aucune note.' }] }, false),
    ).toBe('Élève 199 : aucune note.')
  })

  it('garde un texte générique sans information du serveur', () => {
    expect(progressFailureMessage(base, false)).toMatch(/n’a pas pu aboutir/)
    expect(progressFailureMessage({ ...base, message: '  ' }, true)).toMatch(/archive a échoué/)
    expect(progressFailureMessage(null, false)).toMatch(/n’a pas pu aboutir/)
  })
})
