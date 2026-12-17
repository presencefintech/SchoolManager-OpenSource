import { formatHistoryValue, roleLabel } from '../history.utils'
import { GRADE_ENTRY_SOURCE_LABELS, isOverrideReasonValid, OVERRIDE_REASON_MIN_LENGTH } from '../locked-override'

describe('historique d’une case', () => {
  it('écrit la valeur comme dans le cahier : note à la virgule, A, D, vide', () => {
    expect(formatHistoryValue({ score: 7.5, status: 'REGULAR' })).toBe('7,5')
    expect(formatHistoryValue({ score: 0, status: 'REGULAR' })).toBe('0')
    expect(formatHistoryValue({ score: null, status: 'ABSENT_JUSTIFIED' })).toBe('A')
    expect(formatHistoryValue({ score: null, status: 'DISPENSED' })).toBe('D')
    expect(formatHistoryValue({ score: null, status: 'REGULAR' })).toBe('vide')
    expect(formatHistoryValue(null)).toBe('vide')
  })

  it('rôle en clair, code brut pour un rôle inconnu', () => {
    expect(roleLabel('DIRECTOR')).toBe('Préfet / direction')
    expect(roleLabel('FINANCE')).toBe('FINANCE')
  })

  it('chaque canal du serveur a un libellé', () => {
    for (const s of ['WEB_SHEET', 'WEB_FORM', 'MOBILE_SHEET', 'MOBILE_FORM', 'EXCEL_IMPORT', 'OTHER'] as const) {
      expect(GRADE_ENTRY_SOURCE_LABELS[s]).toBeTruthy()
    }
  })
})

describe('motif de dérogation', () => {
  it('même seuil que le serveur, espaces ignorés', () => {
    expect(OVERRIDE_REASON_MIN_LENGTH).toBe(5)
    for (const r of [null, undefined, '', '    ', 'abcd', '  abcd  ']) expect(isOverrideReasonValid(r)).toBe(false)
    expect(isOverrideReasonValid('Erreur de recopie')).toBe(true)
  })
})
