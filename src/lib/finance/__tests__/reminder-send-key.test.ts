import { describe, expect, it } from '@jest/globals'
import { capWarningNote, createSendKeyHolder } from '../reminder-send-key'

describe('clé d’envoi des relances', () => {
  it('garde la même clé tant que l’envoi n’a pas abouti (double clic, nouvel essai après erreur)', () => {
    let n = 0
    const holder = createSendKeyHolder(() => `cle-${++n}`)
    expect(holder.take()).toBe('cle-1')
    expect(holder.take()).toBe('cle-1')
  })

  it('nouvelle clé après un envoi abouti : un nouvel envoi volontaire repart', () => {
    let n = 0
    const holder = createSendKeyHolder(() => `cle-${++n}`)
    holder.take()
    holder.settle()
    expect(holder.take()).toBe('cle-2')
  })
})

describe('familles relancées malgré le plafond', () => {
  it('rien à dire sous le plafond', () => {
    expect(capWarningNote(0)).toBeNull()
    expect(capWarningNote(undefined)).toBeNull()
  })

  it('singulier et pluriel', () => {
    expect(capWarningNote(1)).toBe('1 famille déjà au plafond du mois, relancée quand même')
    expect(capWarningNote(3)).toBe('3 familles déjà au plafond du mois, relancées quand même')
  })
})
