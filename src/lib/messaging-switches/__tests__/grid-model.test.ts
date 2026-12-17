import {
  buildRows,
  cellState,
  channelSummary,
  lockLabel,
  purposeWarning,
  toggleBody,
  CHANNELS,
  confirmationFor,
} from '../grid-model'
import type { SwitchGrid, SwitchCell } from '../types'

const PURPOSES = [
  { code: 'PRESENCE_ARRIVAL_EXIT', label: 'Arrivée / sortie', adminAdjustable: true },
  { code: 'DEBT_REMINDER', label: "Relances de dette, avertissement d'exclusion", adminAdjustable: true },
  { code: 'AUTH_CODE', label: 'Codes de connexion', adminAdjustable: false },
  { code: 'ACCOUNT_ACCESS', label: 'Activation, invitations, identifiants, mot de passe', adminAdjustable: false },
  { code: 'SECURITY_SYSTEM', label: 'Alertes fraude, sécurité, système', adminAdjustable: false },
  { code: 'OTHER', label: 'Autres (non classés)', adminAdjustable: true },
] as SwitchGrid['purposes']

function grid(level: SwitchGrid['level'], overrides: Partial<SwitchCell>[] = []): SwitchGrid {
  const cells: SwitchCell[] = []
  for (const channel of CHANNELS.map((c) => c.code)) {
    for (const purpose of ['ALL', ...PURPOSES.map((p) => p.code)] as SwitchCell['purpose'][]) {
      const o = overrides.find((x) => x.channel === channel && x.purpose === purpose)
      cells.push({ channel, purpose, enabled: true, effective: true, lockedBy: null, ...o })
    }
  }
  return { level, schoolId: level === 'PLATFORM' ? null : 4, purposes: PURPOSES, cells }
}

describe('buildRows', () => {
  it('une ligne par type × les 4 canaux, groupées par famille, dans l’ordre du catalogue', () => {
    const groups = buildRows(grid('PLATFORM'))
    const rows = groups.flatMap((g) => g.rows)
    expect(rows.map((r) => r.purpose)).toEqual(PURPOSES.map((p) => p.code))
    for (const r of rows) expect(r.cells.map((c) => c.channel)).toEqual(['SMS', 'WHATSAPP', 'PUSH', 'EMAIL'])
    expect(groups.map((g) => g.title)).toEqual(['Présence', 'Finance', 'Accès & sécurité', 'Autres'])
  })

  it('côté admin d’école, les types non réglables sont retirés de la grille', () => {
    const rows = buildRows(grid('SCHOOL_ADMIN'), { hideNotAdjustable: true }).flatMap((g) => g.rows)
    expect(rows.map((r) => r.purpose)).not.toEqual(expect.arrayContaining(['AUTH_CODE']))
    expect(rows.map((r) => r.purpose)).toEqual(['PRESENCE_ARRIVAL_EXIT', 'DEBT_REMINDER', 'OTHER'])
  })
})

describe('cellState', () => {
  it('allumé, coupé ici, coupé plus haut, verrouillé', () => {
    expect(cellState({ channel: 'SMS', purpose: 'OTHER', enabled: true, effective: true, lockedBy: null })).toBe('on')
    expect(cellState({ channel: 'SMS', purpose: 'OTHER', enabled: false, effective: false, lockedBy: null })).toBe('off')
    // Allumé à ce niveau mais coupé par l'interrupteur général du canal à ce même niveau.
    expect(cellState({ channel: 'SMS', purpose: 'OTHER', enabled: true, effective: false, lockedBy: null })).toBe('inherited-off')
    expect(cellState({ channel: 'SMS', purpose: 'OTHER', enabled: true, effective: false, lockedBy: 'PLATFORM' })).toBe('locked')
    expect(cellState({ channel: 'SMS', purpose: 'AUTH_CODE', enabled: true, effective: true, lockedBy: 'NOT_ADJUSTABLE' })).toBe('locked')
  })

  it('une case verrouillée n’est jamais modifiable ; les autres le sont, sauf en lecture seule', () => {
    const locked: SwitchCell = { channel: 'SMS', purpose: 'OTHER', enabled: true, effective: false, lockedBy: 'PLATFORM' }
    expect(cellState(locked) === 'locked').toBe(true)
  })
})

describe('libellés', () => {
  it('raison du verrou en clair', () => {
    expect(lockLabel('PLATFORM')).toBe('Désactivé par la plateforme')
    expect(lockLabel('SCHOOL_LIMIT')).toBe("Désactivé par la plateforme pour cette école")
    expect(lockLabel('NOT_ADJUSTABLE')).toBe('Réglé par la plateforme uniquement')
    expect(lockLabel(null)).toBeNull()
  })

  it('avertissement sur les codes de connexion', () => {
    expect(purposeWarning('AUTH_CODE')).toBe('Couper = plus de connexion par numéro')
    expect(purposeWarning('OTHER')).toBeNull()
  })
})

describe('toggleBody', () => {
  it('superadmin : corps complet avec niveau et école', () => {
    expect(toggleBody(grid('SCHOOL_LIMIT'), { channel: 'SMS', purpose: 'DEBT_REMINDER', enabled: true, effective: true, lockedBy: null })).toEqual({
      level: 'SCHOOL_LIMIT',
      schoolId: 4,
      channel: 'SMS',
      purpose: 'DEBT_REMINDER',
      enabled: false,
    })
    expect(toggleBody(grid('PLATFORM'), { channel: 'EMAIL', purpose: 'ALL', enabled: false, effective: false, lockedBy: null })).toEqual({
      level: 'PLATFORM',
      schoolId: null,
      channel: 'EMAIL',
      purpose: 'ALL',
      enabled: true,
    })
  })
})

describe('channelSummary', () => {
  it('compte les types qui partent réellement par canal', () => {
    const g = grid('PLATFORM', [
      { channel: 'SMS', purpose: 'OTHER', enabled: false, effective: false },
      { channel: 'SMS', purpose: 'DEBT_REMINDER', effective: false },
    ])
    const sms = channelSummary(g).find((s) => s.channel === 'SMS')!
    expect(sms).toEqual({ channel: 'SMS', active: 4, total: 6, master: true })
    const email = channelSummary(g).find((s) => s.channel === 'EMAIL')!
    expect(email.active).toBe(6)
  })
})

describe('confirmationFor', () => {
  const base = { enabled: true, effective: true, lockedBy: null } as const
  it('couper un canal entier ou les codes de connexion demande confirmation', () => {
    const all = confirmationFor(grid('PLATFORM'), { ...base, channel: 'SMS', purpose: 'ALL' })
    expect(all?.title).toBe('Couper tous les SMS ?')
    expect(all?.impact.join(' ')).toMatch(/toutes les écoles/)
    const school = confirmationFor(grid('SCHOOL_LIMIT'), { ...base, channel: 'PUSH', purpose: 'ALL' })
    expect(school?.impact.join(' ')).toMatch(/cette école/)
    expect(confirmationFor(grid('PLATFORM'), { ...base, channel: 'SMS', purpose: 'AUTH_CODE' })?.impact.join(' ')).toMatch(
      /plus de connexion par numéro/,
    )
  })
  it('rallumer ou couper un type ordinaire : pas de confirmation', () => {
    expect(confirmationFor(grid('PLATFORM'), { ...base, channel: 'SMS', purpose: 'ALL', enabled: false })).toBeNull()
    expect(confirmationFor(grid('PLATFORM'), { ...base, channel: 'SMS', purpose: 'OTHER' })).toBeNull()
  })
})
