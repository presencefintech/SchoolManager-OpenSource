import { familiesExportFilename, familyExportRows, pdfSafe } from '../families-export'
import type { FamilyAnomaly } from '../family-anomalies'

jest.mock('jspdf', () => ({ jsPDF: jest.fn() }))

const anomaly = (code: FamilyAnomaly['code'], over: Partial<FamilyAnomaly> = {}): FamilyAnomaly => ({
  key: `${code}:s1:`,
  fingerprint: 'f'.repeat(64),
  code,
  label: code,
  studentIds: [1],
  parentIds: [],
  students: [{ id: 1, name: 'KAMENA RUDILCIA', className: '7ème EB', dateOfBirth: '2015-03-17', phone: null }],
  parents: [],
  details: {},
  ...over,
})

describe('familyExportRows', () => {
  it('trie dans l’ordre des onglets et garde l’ordre du serveur à l’intérieur', () => {
    const rows = familyExportRows([
      anomaly('PHONE_NOT_NORMALIZED'),
      anomaly('STUDENT_WITHOUT_PHONE', { students: [{ id: 2, name: 'B', className: null, dateOfBirth: null, phone: null }] }),
      anomaly('SHARED_PHONE_DIFFERENT_NAMES', { details: { phone: '+243995120980' } }),
      anomaly('STUDENT_WITHOUT_PHONE', { students: [{ id: 3, name: 'C', className: null, dateOfBirth: null, phone: null }] }),
    ])
    expect(rows.map((r) => r.Type)).toEqual(['Même numéro, noms différents', 'Sans téléphone', 'Sans téléphone', 'Sans +243'])
    expect(rows[1].Élèves).toBe('B')
    expect(rows[2].Élèves).toBe('C')
  })

  it('remplit élèves, parents, gravité et statut', () => {
    const [row] = familyExportRows([
      anomaly('SHARED_PHONE_DIFFERENT_NAMES', {
        details: { phone: '+243995120980' },
        parents: [
          { id: 1, name: 'MAMAN A', phone: '+243995120980' },
          { id: 2, name: 'PAPA B', phone: '+243995120980' },
        ],
        dismissed: { reason: 'couple', by: 1, at: '2026-11-30T10:00:00Z' },
      }),
    ])
    expect(row).toEqual({
      Gravité: 'Bloque les SMS',
      Type: 'Même numéro, noms différents',
      Signalement: '0995 120 980 — plusieurs noms pour un même numéro',
      Explication: 'Des familles différentes reçoivent peut-être les mêmes SMS.',
      Élèves: 'KAMENA RUDILCIA (7ème EB)',
      Parents: 'MAMAN A 0995 120 980 ; PAPA B 0995 120 980',
      Statut: 'Écarté : couple',
    })
  })

  it('« À traiter » quand le signalement n’est pas écarté', () => {
    expect(familyExportRows([anomaly('STUDENT_WITHOUT_GUARDIAN')])[0].Statut).toBe('À traiter')
  })
})

describe('pdfSafe', () => {
  it('remplace les caractères hors latin-1 et garde les accents', () => {
    expect(pdfSafe('L’élève — né… « ok » 😀')).toBe("L'élève - né... « ok » ")
  })
})

describe('familiesExportFilename', () => {
  it('date du jour en AAAA-MM-JJ', () => {
    expect(familiesExportFilename('csv', new Date(2026, 10, 3))).toBe('familles-a-verifier-2026-11-03.csv')
  })
})
