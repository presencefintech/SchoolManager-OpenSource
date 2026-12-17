import {
  EXPENSE_CATEGORIES,
  approvalExplanation,
  canApprove,
  canEditDraft,
  canPay,
  canSubmit,
  formatAmount,
  levelLabel,
  nextStepFor,
  statusLabel,
  statusTone,
  validateCashCount,
  isPayBlockedForApprover,
  canDecideCashCheck,
  varianceLabel,
} from '../disbursement.utils'
import type { DisbursementDTO } from '../types'

const base: DisbursementDTO = {
  id: 1,
  uuid: 'u',
  schoolId: 4,
  number: 'DD-2026-0001',
  kind: 'EXPENSE',
  expenseKind: 'OPERATING',
  category: 'Énergie',
  invoiceNumber: null,
  label: 'Carburant groupe électrogène',
  amount: 120,
  currency: 'USD',
  requesterStaffId: 3,
  requesterLabel: 'Jean K.',
  beneficiaryKind: 'EXTERNAL',
  beneficiaryStaffId: null,
  beneficiaryLabel: 'Station Total',
  advanceDeductions: [],
  status: 'DRAFT',
  requiredLevel: null,
  appliedThreshold: null,
  createdById: 10,
  submittedById: null,
  submittedAt: null,
  decidedById: null,
  decidedAt: null,
  decisionNote: null,
  cancelledById: null,
  cancelledAt: null,
  cancelNote: null,
  paidById: null,
  paidAt: null,
  paidFromCashSessionId: null,
  expenseId: null,
  staffAdvanceId: null,
  attachmentsCount: 0,
  withoutReceipt: true,
  createdAt: '2026-12-04T08:00:00.000Z',
  updatedAt: '2026-12-04T08:00:00.000Z',
}

describe('libellés', () => {
  it('statuts en français simple', () => {
    expect(statusLabel('DRAFT')).toBe('Brouillon')
    expect(statusLabel('SUBMITTED')).toBe('En attente d’approbation')
    expect(statusLabel('APPROVED')).toBe('Approuvée — à payer')
    expect(statusLabel('REJECTED')).toBe('Rejetée')
    expect(statusLabel('PAID')).toBe('Payée')
    expect(statusLabel('CANCELLED')).toBe('Annulée')
    expect(statusTone('PAID')).toBe('emerald')
    expect(statusTone('REJECTED')).toBe('rose')
  })

  it('niveau d’approbation', () => {
    expect(levelLabel('LOCAL')).toBe('Manager ou admin')
    expect(levelLabel('PROMOTER')).toBe('Promoteur')
    expect(levelLabel(null)).toBe('—')
  })
})

describe('formatAmount', () => {
  it('USD avec centimes et symbole, CDF sans décimales et « FC »', () => {
    expect(formatAmount(250, 'USD')).toBe('250,00 $')
    expect(formatAmount(1234.5, 'USD')).toBe('1 234,50 $')
    expect(formatAmount(100000, 'CDF')).toBe('100 000 FC')
  })
})

describe('droits d’action', () => {
  it('Payer : seulement FINANCE ou ADMIN, seulement une demande approuvée', () => {
    const approved = { ...base, status: 'APPROVED' as const }
    expect(canPay(approved, 'FINANCE')).toBe(true)
    expect(canPay(approved, 'ADMIN')).toBe(true)
    expect(canPay(approved, 'MANAGER')).toBe(false)
    expect(canPay(approved, 'PROMOTER')).toBe(false)
    expect(canPay({ ...base, status: 'SUBMITTED' }, 'FINANCE')).toBe(false)
  })

  it('Payer : jamais celui qui a approuvé la demande', () => {
    const approvedByAdmin = { ...base, status: 'APPROVED' as const, decidedById: 7 }
    expect(canPay(approvedByAdmin, 'ADMIN', 7)).toBe(false)
    expect(isPayBlockedForApprover(approvedByAdmin, 7)).toBe(true)
    expect(canPay(approvedByAdmin, 'ADMIN', 8)).toBe(true)
    expect(isPayBlockedForApprover(approvedByAdmin, 8)).toBe(false)
  })

  it('Écart de caisse : ni le contrôleur ni le caissier ne décident', () => {
    expect(canDecideCashCheck({ status: 'OPEN', countedById: 3 }, 'ADMIN', 3)).toBe(false)
    expect(canDecideCashCheck({ status: 'OPEN', countedById: 3 }, 'PROMOTER', 4)).toBe(true)
    expect(canDecideCashCheck({ status: 'OPEN', countedById: 3 }, 'FINANCE', 4)).toBe(false)
    expect(canDecideCashCheck({ status: 'RESOLVED', countedById: 3 }, 'PROMOTER', 4)).toBe(false)
  })

  it('Approuver : rôles décideurs, demande soumise, jamais sa propre demande', () => {
    const submitted = { ...base, status: 'SUBMITTED' as const, requiredLevel: 'LOCAL' as const, submittedById: 10 }
    expect(canApprove(submitted, { role: 'MANAGER', id: 22 })).toBe(true)
    expect(canApprove(submitted, { role: 'FINANCE', id: 22 })).toBe(false)
    expect(canApprove(submitted, { role: 'MANAGER', id: 10 })).toBe(false)
    // Au-dessus du seuil, le manager ne décide pas.
    expect(canApprove({ ...submitted, requiredLevel: 'PROMOTER' }, { role: 'MANAGER', id: 22 })).toBe(false)
    expect(canApprove({ ...submitted, requiredLevel: 'PROMOTER' }, { role: 'PROMOTER', id: 30 })).toBe(true)
    expect(canApprove({ ...submitted, requiredLevel: 'PROMOTER' }, { role: 'ADMIN', id: 31 })).toBe(true)
  })

  it('Brouillon : modifiable et soumissible par les auteurs', () => {
    expect(canEditDraft(base, 'FINANCE')).toBe(true)
    expect(canEditDraft(base, 'MANAGER')).toBe(false)
    expect(canEditDraft({ ...base, status: 'SUBMITTED' }, 'FINANCE')).toBe(false)
    expect(canSubmit(base, 'ADMIN')).toBe(true)
  })
})

describe('accompagnement', () => {
  it('prochaine étape expliquée à l’utilisateur', () => {
    expect(nextStepFor(base)).toMatch(/Joignez la facture/)
    expect(nextStepFor({ ...base, attachmentsCount: 1, withoutReceipt: false })).toMatch(/soumettez/)
    expect(nextStepFor({ ...base, status: 'SUBMITTED', requiredLevel: 'PROMOTER' })).toMatch(/promoteur/)
    expect(nextStepFor({ ...base, status: 'APPROVED' })).toMatch(/caisse/)
    expect(nextStepFor({ ...base, status: 'PAID' })).toBeNull()
  })

  it('explication du seuil appliqué', () => {
    expect(approvalExplanation({ ...base, requiredLevel: 'PROMOTER', appliedThreshold: 50 })).toBe(
      'Montant ≥ 50,00 $ : décision du promoteur.',
    )
    expect(approvalExplanation({ ...base, currency: 'CDF', amount: 20000, requiredLevel: 'LOCAL', appliedThreshold: 100000 })).toBe(
      'Montant < 100 000 FC : décision du manager ou de l’admin.',
    )
  })

  it('écart de caisse lisible', () => {
    expect(varianceLabel(-20000, 'CDF')).toBe('Manque 20 000 FC')
    expect(varianceLabel(5, 'USD')).toBe('Excédent 5,00 $')
    expect(varianceLabel(0, 'USD')).toBe('Aucun écart')
  })

  it('catégories de dépenses du terrain (document comptable)', () => {
    expect(EXPENSE_CATEGORIES.map((c) => c.label)).toEqual(
      expect.arrayContaining(['Personnel', 'Énergie', 'Eau', 'Immobilisations']),
    )
    expect(EXPENSE_CATEGORIES.find((c) => c.label === 'Immobilisations')?.expenseKind).toBe('INVESTMENT')
  })
})

describe('validateCashCount (contrôle de caisse : les deux tiroirs, même vides)', () => {
  it('refuse un champ vide, sans jamais le remplacer par 0', () => {
    expect(validateCashCount('12', '')).toEqual({ ok: false, error: expect.stringMatching(/francs/) })
    expect(validateCashCount('', '0')).toEqual({ ok: false, error: expect.stringMatching(/dollars/) })
    expect(validateCashCount('  ', '0')).toMatchObject({ ok: false })
  })

  it('accepte 0 tapé explicitement', () => {
    expect(validateCashCount('0', '0')).toEqual({ ok: true, usd: 0, cdf: 0 })
  })

  it('lit la virgule et les espaces des milliers', () => {
    expect(validateCashCount('12,5', '150 000')).toEqual({ ok: true, usd: 12.5, cdf: 150000 })
  })

  it('refuse un montant illisible ou négatif', () => {
    expect(validateCashCount('1,2,3', '0')).toMatchObject({ ok: false })
    expect(validateCashCount('-5', '0')).toMatchObject({ ok: false })
  })
})
