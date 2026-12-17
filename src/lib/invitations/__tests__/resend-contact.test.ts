import { describe, expect, it } from '@jest/globals'
import { buildResendContact } from '../staff-invitation.utils'

describe('buildResendContact', () => {
  it('n’envoie rien si rien ne change', () => {
    expect(buildResendContact({ currentEmail: 'admin@ecole.cd', email: 'admin@ecole.cd', phone: '' })).toEqual({})
  })

  it('ignore la casse et les espaces de l’e-mail', () => {
    expect(
      buildResendContact({ currentEmail: 'Admin@Ecole.cd', email: '  admin@ecole.CD ', phone: '' }),
    ).toEqual({})
  })

  it('envoie l’e-mail corrigé, normalisé', () => {
    expect(
      buildResendContact({ currentEmail: 'admin@ecol.cd', email: ' Admin@Ecole.cd ', phone: '' }),
    ).toEqual({ email: 'admin@ecole.cd' })
  })

  it('envoie un téléphone saisi', () => {
    expect(
      buildResendContact({ currentEmail: 'a@b.cd', email: 'a@b.cd', phone: ' 081 234 5678 ' }),
    ).toEqual({ phone: '081 234 5678' })
  })

  it('n’envoie pas un e-mail vidé (on garde celui enregistré)', () => {
    expect(buildResendContact({ currentEmail: 'a@b.cd', email: '   ', phone: '' })).toEqual({})
  })
})
