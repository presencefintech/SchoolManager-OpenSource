import {
  ANOMALY_CODES,
  SEVERITY_OF,
  cardTitle,
  defaultTab,
  formatPhone,
  severityTotals,
  visibleTabs,
  type FamilyAnomaly,
} from '../family-anomalies'

const anomaly = (code: FamilyAnomaly['code'], over: Partial<FamilyAnomaly> = {}): FamilyAnomaly => ({
  key: `${code}:s1:`,
  fingerprint: 'f'.repeat(64),
  code,
  label: code,
  studentIds: [1],
  parentIds: [],
  students: [{ id: 1, name: 'KAMENA MUTUNDA RUDILCIA', className: '7ème EB Tech', dateOfBirth: '2015-03-17', phone: null }],
  parents: [],
  details: {},
  ...over,
})

describe('gravité', () => {
  it('rouge pour ce qui bloque les SMS, ambre à vérifier, gris information', () => {
    expect(SEVERITY_OF.SHARED_PHONE_DIFFERENT_NAMES).toBe('blocking')
    expect(SEVERITY_OF.STUDENT_WITHOUT_GUARDIAN).toBe('blocking')
    expect(SEVERITY_OF.STUDENT_WITHOUT_PHONE).toBe('blocking')
    expect(SEVERITY_OF.INVALID_PHONE).toBe('blocking')
    expect(SEVERITY_OF.SAME_BIRTH_SAME_PHONE).toBe('review')
    expect(SEVERITY_OF.SIMILAR_NAME_SAME_BIRTH).toBe('review')
    expect(SEVERITY_OF.NEAR_PHONE).toBe('review')
    expect(SEVERITY_OF.PHONE_NOT_NORMALIZED).toBe('info')
  })

  it('totaux par gravité à partir des compteurs du serveur', () => {
    expect(
      severityTotals({ SHARED_PHONE_DIFFERENT_NAMES: 3, STUDENT_WITHOUT_PHONE: 4, NEAR_PHONE: 2, PHONE_NOT_NORMALIZED: 212 }),
    ).toEqual({ blocking: 7, review: 2, info: 212 })
  })
})

describe('onglets', () => {
  it('un onglet par code non vide, dans l’ordre du serveur', () => {
    expect(visibleTabs({ NEAR_PHONE: 2, STUDENT_WITHOUT_GUARDIAN: 1, INVALID_PHONE: 0 })).toEqual([
      { code: 'STUDENT_WITHOUT_GUARDIAN', count: 1 },
      { code: 'NEAR_PHONE', count: 2 },
    ])
  })

  it('le premier onglet non vide est sélectionné par défaut', () => {
    expect(defaultTab({ NEAR_PHONE: 2, STUDENT_WITHOUT_GUARDIAN: 1 })).toBe('STUDENT_WITHOUT_GUARDIAN')
    expect(defaultTab({})).toBeNull()
  })

  it('l’ordre suit celui du backend', () => {
    expect(ANOMALY_CODES[0]).toBe('SHARED_PHONE_DIFFERENT_NAMES')
    expect(ANOMALY_CODES[ANOMALY_CODES.length - 1]).toBe('PHONE_NOT_NORMALIZED')
  })
})

describe('formatPhone', () => {
  it('numéro RDC canonique → format local lisible', () => {
    expect(formatPhone('+243995120980')).toBe('0995 120 980')
  })
  it('autre valeur : inchangée', () => {
    expect(formatPhone('09723888111')).toBe('09723888111')
    expect(formatPhone(null)).toBe('')
  })
})

describe('cardTitle', () => {
  it('même numéro : numéro et nombre de noms', () => {
    expect(
      cardTitle(anomaly('SHARED_PHONE_DIFFERENT_NAMES', { details: { phone: '+243995120980' } })),
    ).toBe('0995 120 980 — plusieurs noms pour un même numéro')
  })
  it('numéros proches : les deux numéros', () => {
    expect(
      cardTitle(anomaly('NEAR_PHONE', { details: { phones: ['+243971120035', '+243971220035'] } })),
    ).toBe('0971 120 035 / 0971 220 035 — un chiffre d’écart')
  })
  it('jumeaux : date et numéro', () => {
    expect(
      cardTitle(anomaly('SAME_BIRTH_SAME_PHONE', { details: { dateOfBirth: '2015-02-02', phone: '+243814308738' } })),
    ).toBe('Né(e)s le 02/02/2015 — 0814 308 738')
  })
  it('élève seul : son nom', () => {
    expect(cardTitle(anomaly('STUDENT_WITHOUT_PHONE'))).toBe('KAMENA MUTUNDA RUDILCIA')
  })
  it('parent seul (sans élève) : son nom', () => {
    expect(
      cardTitle(anomaly('PHONE_NOT_NORMALIZED', { students: [], parents: [{ id: 12, name: 'MUNONGO BANENE', phone: '995120980' }] })),
    ).toBe('MUNONGO BANENE')
  })
})
