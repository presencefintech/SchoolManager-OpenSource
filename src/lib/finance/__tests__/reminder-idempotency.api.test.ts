import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const post = jest.fn<(...args: unknown[]) => Promise<{ data: { data: unknown } }>>()
jest.mock('@/lib/api/client', () => ({ apiClient: { post: (...args: unknown[]) => post(...args) } }))

import { financeRoleApi } from '../api/finance.api'

beforeEach(() => {
  post.mockReset()
  post.mockResolvedValue({ data: { data: {} } })
})

describe('Idempotency-Key des envois manuels de relance', () => {
  it('envoi guichet : la clé part dans l’en-tête', async () => {
    await financeRoleApi.dispatchDeskReminders([7, 9], 'cle-guichet-123')
    expect(post).toHaveBeenCalledWith(
      '/finance/debt-reminders/today/dispatch',
      { studentIds: [7, 9] },
      { headers: { 'Idempotency-Key': 'cle-guichet-123' } },
    )
  })

  it('déclenchement manuel : la clé part dans l’en-tête', async () => {
    await financeRoleApi.triggerDebtReminders({ dryRun: false }, 'cle-trigger-456')
    expect(post).toHaveBeenCalledWith(
      '/finance/debt-reminders/trigger',
      { dryRun: false },
      { headers: { 'Idempotency-Key': 'cle-trigger-456' } },
    )
  })

  it('prévisualisation : pas de clé, rien n’est envoyé', async () => {
    await financeRoleApi.triggerDebtReminders({ dryRun: true })
    expect(post).toHaveBeenCalledWith('/finance/debt-reminders/trigger', { dryRun: true }, undefined)
  })
})
