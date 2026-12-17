import { describe, expect, it } from '@jest/globals'
import {
  bulkReminderWarning,
  deskReminderShareUrl,
  filterDeskReminderRows,
  formatReminderDay,
  planBulkReminders,
  planSelectedReminders,
  reminderPressure,
  toggleVisibleSelection,
} from '../desk-reminders'

const rows = [
  {
    studentName: 'Amina KABILA',
    parentName: 'Papa Kabila',
    className: '6ème',
    whatsappUrl: 'https://wa.me/243812345678?text=bonjour',
  },
  {
    studentName: 'Jean ILUNGA',
    parentName: null,
    className: '1ère',
    whatsappUrl: null,
  },
]

describe('relances du guichet', () => {
  it('filtre par nom et par numéro manquant', () => {
    expect(filterDeskReminderRows(rows, 'ilunga', false).map((row) => row.studentName)).toEqual([
      'Jean ILUNGA',
    ])
    expect(filterDeskReminderRows(rows, '', true)).toHaveLength(1)
  })

  it('prépare le lien promoteur sans numéro', () => {
    const url = deskReminderShareUrl('Relances du jour')
    expect(url?.startsWith('https://wa.me/?text=')).toBe(true)
    expect(deskReminderShareUrl('  ')).toBeNull()
  })

  it('écrit la date de la prochaine vague', () => {
    expect(formatReminderDay('2026-09-08')).toMatch(/8/)
    expect(formatReminderDay('2026-09-08')).toMatch(/septembre/i)
  })

  it('garde une file de liens tant que la messagerie n’est pas branchée', () => {
    const plan = planBulkReminders(rows, false)
    expect(plan.mode).toBe('queue')
    expect(plan.reachable).toHaveLength(1)
    expect(plan.missingPhone).toHaveLength(1)
    expect(planBulkReminders(rows, true).mode).toBe('api')
  })

  it('sélectionne toute la liste filtrée puis prépare WhatsApp ou SMS', () => {
    const visible = [
      { studentId: 1, whatsappUrl: 'https://wa.me/243811111111?text=a', smsUrl: 'sms:+243811111111?body=a', preferredChannel: 'whatsapp' as const },
      { studentId: 2, whatsappUrl: 'https://wa.me/243822222222?text=b', smsUrl: 'sms:+243822222222?body=b', preferredChannel: 'sms' as const },
      { studentId: 3, whatsappUrl: null, smsUrl: null, preferredChannel: 'sms' as const },
    ]
    const all = toggleVisibleSelection([1, 2], new Set())
    expect(Array.from(all).sort()).toEqual([1, 2])
    expect(Array.from(toggleVisibleSelection([1, 2], all))).toEqual([])
    const plan = planSelectedReminders(visible, all, new Map([[2, 'sms']]))
    expect(plan.reachable.map((item) => item.channel)).toEqual(['whatsapp', 'sms'])
    expect(plan.reachable[1].url.startsWith('sms:+243822222222?body=')).toBe(true)
    expect(plan.missingPhone).toHaveLength(0)
    const withMissing = planSelectedReminders(visible, new Set([3]), new Map())
    expect(withMissing.reachable).toHaveLength(0)
    expect(withMissing.missingPhone).toHaveLength(1)
  })
})

describe('reminderPressure', () => {
  const now = new Date('2026-11-12T10:00:00Z')

  it('relances reçues et dernière date', () => {
    expect(reminderPressure({ remindersLast30Days: 2, lastReminderAt: '2026-11-10T08:00:00Z' }, 4, now)).toEqual({
      label: '2 relances / 30 j · dernière il y a 2 jours',
      tone: 'calm',
    })
    expect(reminderPressure({ remindersLast30Days: 1, lastReminderAt: '2026-11-12T08:00:00Z' }, null, now)?.label).toBe(
      '1 relance / 30 j · dernière aujourd’hui',
    )
    expect(reminderPressure({ remindersLast30Days: 1, lastReminderAt: '2026-11-11T08:00:00Z' }, null, now)?.label).toBe(
      '1 relance / 30 j · dernière hier',
    )
  })

  it('à une relance du plafond : avertissement ; plafond atteint : alerte', () => {
    expect(reminderPressure({ remindersLast30Days: 3, lastReminderAt: '2026-11-10T08:00:00Z' }, 4, now)?.tone).toBe('warn')
    expect(
      reminderPressure({ remindersLast30Days: 4, lastReminderAt: '2026-11-10T08:00:00Z', capReached: true }, 4, now),
    ).toEqual({ label: 'Plafond atteint · 4 relances / 30 j · dernière il y a 2 jours', tone: 'cap' })
  })

  it('sans plafond, jamais d’alerte même avec beaucoup de relances', () => {
    expect(reminderPressure({ remindersLast30Days: 9, lastReminderAt: '2026-11-10T08:00:00Z' }, null, now)?.tone).toBe('calm')
  })

  it('jamais relancée, ou relancée il y a longtemps', () => {
    expect(reminderPressure({ remindersLast30Days: 0, lastReminderAt: null }, 4, now)).toEqual({ label: 'Jamais relancée', tone: 'calm' })
    expect(reminderPressure({ remindersLast30Days: 0, lastReminderAt: '2026-09-01T08:00:00Z' }, 4, now)?.label).toBe(
      'Aucune relance sur 30 j · dernière il y a 72 jours',
    )
  })

  it('backend plus ancien : rien à afficher', () => {
    expect(reminderPressure({}, 4, now)).toBeNull()
  })
})

describe('bulkReminderWarning', () => {
  it('rien à signaler', () => {
    expect(bulkReminderWarning([{ capReached: false, promiseActive: null }, {}])).toBeNull()
  })

  it('familles au plafond et en promesse', () => {
    const text = bulkReminderWarning([
      { capReached: true },
      { capReached: true },
      { promiseActive: { id: 1, promisedDate: '2026-11-20' } },
    ])
    expect(text).toContain('2 familles ont déjà atteint le plafond')
    expect(text).toContain('1 famille a une promesse de paiement en cours')
    expect(text).toContain('Envoyer quand même ?')
  })
})
