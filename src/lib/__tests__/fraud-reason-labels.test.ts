import { labelFraudReason, labelFraudReasons } from '@/lib/business-labels'

describe('labelFraudReason', () => {
  it('traduit les codes serveur', () => {
    expect(labelFraudReason('GPS_DATA_MISSING')).toBe('Position GPS absente')
    expect(labelFraudReason('POOR_GPS_ACCURACY')).toBe('GPS imprécis')
    expect(labelFraudReason('OUT_OF_RANGE_812M')).toBe('Hors de l’école (812 m)')
  })

  it('ne montre jamais un code technique inconnu', () => {
    expect(labelFraudReason('SOME_NEW_CODE')).toBe('Anomalie à vérifier')
  })

  it('garde une note libre telle quelle', () => {
    expect(labelFraudReason('[VALIDÉ] Présence confirmée par admin')).toBe('[VALIDÉ] Présence confirmée par admin')
  })
})

describe('labelFraudReasons', () => {
  it('accepte un texte « A,B » et retire les doublons', () => {
    expect(labelFraudReasons('GPS_LOW_ACCURACY, POOR_GPS_ACCURACY,GPS_DATA_MISSING')).toEqual([
      'GPS imprécis',
      'Position GPS absente',
    ])
  })

  it('vide → aucun libellé', () => {
    expect(labelFraudReasons(null)).toEqual([])
    expect(labelFraudReasons([])).toEqual([])
  })
})
