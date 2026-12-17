import { AxiosError, AxiosHeaders } from 'axios'
import { getApiErrorMessage } from '@/lib/api/client'
import { buildRows, cellState } from '../grid-model'
import type { SwitchGrid } from '../types'

function forbidden(message: string, code: string) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed with status code 403', 'ERR_BAD_REQUEST', config as never, null, {
    status: 403,
    statusText: 'Forbidden',
    headers: {},
    config: config as never,
    data: { success: false, message, errors: { code } },
  })
}

describe('écran admin « Envois »', () => {
  it('refus du serveur : le message est affiché en clair', () => {
    expect(getApiErrorMessage(forbidden('Désactivé par la plateforme.', 'SWITCH_LOCKED'))).toBe('Désactivé par la plateforme.')
    expect(getApiErrorMessage(forbidden('Ce type de message est réglé par la plateforme uniquement.', 'SWITCH_NOT_ADJUSTABLE'))).toBe(
      'Ce type de message est réglé par la plateforme uniquement.',
    )
  })

  it('types non réglables absents, case verrouillée non modifiable', () => {
    const grid: SwitchGrid = {
      level: 'SCHOOL_ADMIN',
      schoolId: 4,
      purposes: [
        { code: 'DEBT_REMINDER', label: 'Relances', adminAdjustable: true },
        { code: 'AUTH_CODE', label: 'Codes', adminAdjustable: false },
        { code: 'ACCOUNT_ACCESS', label: 'Accès', adminAdjustable: false },
        { code: 'SECURITY_SYSTEM', label: 'Sécurité', adminAdjustable: false },
      ],
      cells: [{ channel: 'SMS', purpose: 'DEBT_REMINDER', enabled: true, effective: false, lockedBy: 'PLATFORM' }],
    }
    const rows = buildRows(grid, { hideNotAdjustable: true }).flatMap((g) => g.rows)
    expect(rows.map((r) => r.purpose)).toEqual(['DEBT_REMINDER'])
    expect(cellState(rows[0].cells[0])).toBe('locked')
  })
})
