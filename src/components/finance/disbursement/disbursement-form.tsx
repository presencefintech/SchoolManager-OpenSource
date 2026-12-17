'use client'

import { useMemo, useState } from 'react'
import { ArrowRight, BadgeDollarSign, HandCoins, Info, Loader2, Receipt, Save } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { EXPENSE_CATEGORIES, formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import type { DisbursementCurrency, DisbursementDraftInput, DisbursementDTO, DisbursementKind, ExpenseKind } from '@/lib/finance/disbursements/types'
import { useStaffAdvances } from '@/lib/hooks/use-disbursements'
import { PartyPicker, type PartyValue } from './party-picker'
import { DD_BTN_PRIMARY, DD_BTN_SECONDARY, DD_CARD, DD_INPUT, DD_LABEL, Notice, SectionTitle } from './ui'

type Draft = {
  kind: DisbursementKind
  category: string
  customCategory: string
  expenseKind: ExpenseKind
  label: string
  invoiceNumber: string
  amount: string
  currency: DisbursementCurrency
  beneficiary: PartyValue | null
  requester: PartyValue | null
  deductions: Record<number, string>
}

function initialDraft(d?: DisbursementDTO): Draft {
  if (!d) {
    return {
      kind: 'EXPENSE',
      category: '',
      customCategory: '',
      expenseKind: 'OPERATING',
      label: '',
      invoiceNumber: '',
      amount: '',
      currency: 'CDF',
      beneficiary: null,
      requester: null,
      deductions: {},
    }
  }
  const known = EXPENSE_CATEGORIES.some((c) => c.label === d.category)
  return {
    kind: d.kind,
    category: d.category ? (known ? d.category : 'AUTRE') : '',
    customCategory: d.category && !known ? d.category : '',
    expenseKind: d.expenseKind ?? 'OPERATING',
    label: d.label,
    invoiceNumber: d.invoiceNumber ?? '',
    amount: String(d.amount),
    currency: d.currency,
    beneficiary:
      d.beneficiaryKind === 'STAFF' && d.beneficiaryStaffId
        ? { mode: 'STAFF', staffId: d.beneficiaryStaffId, label: d.beneficiaryLabel }
        : { mode: 'FREE', name: d.beneficiaryLabel },
    requester: d.requesterStaffId ? { mode: 'STAFF', staffId: d.requesterStaffId, label: d.requesterLabel } : { mode: 'FREE', name: d.requesterLabel },
    deductions: Object.fromEntries(d.advanceDeductions.map((x) => [x.advanceId, String(x.amount)])),
  }
}

/** Contrôles avant envoi ; renvoie la liste des problèmes en clair. */
function validate(d: Draft): { body?: DisbursementDraftInput; problems: string[] } {
  const problems: string[] = []
  const amount = Number(d.amount.replace(',', '.').replace(/\s/g, ''))
  if (!Number.isFinite(amount) || amount <= 0) problems.push('Indiquez un montant supérieur à 0.')
  if (!d.label.trim()) problems.push('Décrivez l’objet de la dépense.')
  if (!d.beneficiary) problems.push(d.kind === 'STAFF_ADVANCE' ? 'Choisissez l’agent qui reçoit l’avance.' : 'Indiquez qui reçoit l’argent.')
  if (d.kind === 'STAFF_ADVANCE' && d.beneficiary?.mode !== 'STAFF') problems.push('Une avance se fait toujours à un membre du personnel.')
  if (!d.requester) problems.push('Indiquez qui demande la dépense.')
  const category = d.category === 'AUTRE' ? d.customCategory.trim() : d.category
  if (d.kind === 'EXPENSE' && !category) problems.push('Choisissez une catégorie.')
  const deductions = Object.entries(d.deductions)
    .map(([id, v]) => ({ advanceId: Number(id), amount: Number(v.replace(',', '.')) }))
    .filter((x) => Number.isFinite(x.amount) && x.amount > 0)
  const totalDeduction = deductions.reduce((s, x) => s + x.amount, 0)
  if (Number.isFinite(amount) && totalDeduction > amount) problems.push('Les retenues dépassent le montant à payer.')
  if (problems.length) return { problems }

  return {
    problems,
    body: {
      kind: d.kind,
      ...(d.kind === 'EXPENSE' ? { expenseKind: d.expenseKind, category } : {}),
      invoiceNumber: d.invoiceNumber.trim() || null,
      label: d.label.trim(),
      amount,
      currency: d.currency,
      requester: d.requester!.mode === 'STAFF' ? { staffId: d.requester!.staffId } : { name: d.requester!.name.trim() },
      beneficiary:
        d.beneficiary!.mode === 'STAFF' ? { kind: 'STAFF', staffId: d.beneficiary!.staffId } : { kind: 'EXTERNAL', name: d.beneficiary!.name.trim() },
      ...(deductions.length ? { advanceDeductions: deductions } : {}),
    },
  }
}

export function DisbursementForm({
  initial,
  submitting,
  onSubmit,
  onCancel,
}: {
  initial?: DisbursementDTO
  submitting: boolean
  onSubmit: (body: DisbursementDraftInput, then: 'stay' | 'attach') => Promise<void>
  onCancel?: () => void
}) {
  const [d, setD] = useState<Draft>(() => initialDraft(initial))
  const [problems, setProblems] = useState<string[]>([])
  const [serverError, setServerError] = useState<string | null>(null)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))

  const beneficiaryStaffId = d.beneficiary?.mode === 'STAFF' ? d.beneficiary.staffId : undefined
  const advances = useStaffAdvances({ status: 'OPEN', staffMemberId: beneficiaryStaffId }, d.kind === 'EXPENSE' && beneficiaryStaffId != null)
  const openAdvances = (advances.data ?? []).filter((a) => a.currency === d.currency && a.outstanding > 0)

  const amountNum = Number(d.amount.replace(',', '.').replace(/\s/g, ''))
  const deductionTotal = Object.values(d.deductions).reduce((s, v) => s + (Number(v.replace(',', '.')) || 0), 0)
  const categoryLabel = d.category === 'AUTRE' ? d.customCategory : d.category

  const summary = useMemo(() => {
    const parts = [
      d.kind === 'STAFF_ADVANCE' ? 'Avance au personnel' : categoryLabel || 'Catégorie à choisir',
      Number.isFinite(amountNum) && amountNum > 0 ? formatAmount(amountNum, d.currency) : 'Montant à saisir',
      d.beneficiary ? (d.beneficiary.mode === 'STAFF' ? d.beneficiary.label : d.beneficiary.name) : 'Bénéficiaire à choisir',
    ]
    return parts
  }, [d, amountNum, categoryLabel])

  async function save(then: 'stay' | 'attach') {
    setServerError(null)
    const { body, problems: p } = validate(d)
    setProblems(p)
    if (!body) return
    try {
      await onSubmit(body, then)
    } catch (e) {
      setServerError(getApiErrorMessage(e))
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        {/* 1. Quoi */}
        <section className={cn(DD_CARD, 'p-5 sm:p-6')}>
          <SectionTitle step={1} title="Que souhaitez-vous payer ?" hint="Une dépense de l’école, ou une avance d’argent à un membre du personnel." />
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                { id: 'EXPENSE', title: 'Une dépense', text: 'Facture, achat, service, salaire…', icon: Receipt },
                { id: 'STAFF_ADVANCE', title: 'Une avance au personnel', text: 'L’agent justifie ou rembourse ensuite.', icon: HandCoins },
              ] as const
            ).map((k) => {
              const active = d.kind === k.id
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setD((p) => ({ ...p, kind: k.id, deductions: {}, ...(k.id === 'STAFF_ADVANCE' && p.beneficiary?.mode === 'FREE' ? { beneficiary: null } : {}) }))}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-4 text-left transition',
                    active ? 'border-emerald-500 bg-emerald-50/60 ring-4 ring-emerald-500/10' : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50',
                  )}
                  aria-pressed={active}
                >
                  <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', active ? 'bg-emerald-600 text-white' : 'bg-zinc-100 text-zinc-500')}>
                    <k.icon className="h-[18px] w-[18px]" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-zinc-900">{k.title}</span>
                    <span className="block text-xs text-zinc-500">{k.text}</span>
                  </span>
                </button>
              )
            })}
          </div>

          {d.kind === 'EXPENSE' && (
            <div className="mt-5">
              <p className={DD_LABEL}>Catégorie</p>
              <div className="flex flex-wrap gap-2">
                {EXPENSE_CATEGORIES.map((c) => {
                  const active = d.category === c.label
                  return (
                    <button
                      key={c.label}
                      type="button"
                      title={c.examples}
                      onClick={() => setD((p) => ({ ...p, category: c.label, expenseKind: c.expenseKind }))}
                      className={cn(
                        'rounded-full border px-3 py-1.5 text-xs font-medium transition',
                        active ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm' : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300',
                      )}
                    >
                      {c.label}
                    </button>
                  )
                })}
                <button
                  type="button"
                  onClick={() => setD((p) => ({ ...p, category: 'AUTRE', expenseKind: 'OPERATING' }))}
                  className={cn(
                    'rounded-full border border-dashed px-3 py-1.5 text-xs font-medium transition',
                    d.category === 'AUTRE' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-zinc-300 text-zinc-600 hover:bg-zinc-50',
                  )}
                >
                  Autre…
                </button>
              </div>
              {d.category && d.category !== 'AUTRE' && (
                <p className="mt-2 text-xs text-zinc-500">Exemples : {EXPENSE_CATEGORIES.find((c) => c.label === d.category)?.examples}</p>
              )}
              {d.category === 'AUTRE' && (
                <input
                  className={cn(DD_INPUT, 'mt-3')}
                  value={d.customCategory}
                  onChange={(e) => set('customCategory', e.target.value)}
                  placeholder="Nom de la catégorie"
                  maxLength={80}
                />
              )}
              {d.expenseKind === 'INVESTMENT' && (
                <p className="mt-2 text-xs font-medium text-violet-700">Matériel durable : enregistré comme investissement (immobilisation).</p>
              )}
            </div>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
            <div>
              <label className={DD_LABEL} htmlFor="dd-label">
                Objet
              </label>
              <input
                id="dd-label"
                className={DD_INPUT}
                value={d.label}
                onChange={(e) => set('label', e.target.value)}
                placeholder={d.kind === 'STAFF_ADVANCE' ? 'Ex. avance sur salaire de décembre' : 'Ex. carburant du groupe électrogène'}
                maxLength={200}
              />
            </div>
            <div>
              <label className={DD_LABEL} htmlFor="dd-invoice">
                N° facture <span className="font-normal text-zinc-400">(facultatif)</span>
              </label>
              <input id="dd-invoice" className={DD_INPUT} value={d.invoiceNumber} onChange={(e) => set('invoiceNumber', e.target.value)} maxLength={80} />
            </div>
          </div>
        </section>

        {/* 2. Combien */}
        <section className={cn(DD_CARD, 'p-5 sm:p-6')}>
          <SectionTitle step={2} title="Montant à payer" hint="Dollars et francs congolais restent séparés : jamais convertis ni additionnés." />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <input
                inputMode="decimal"
                className={cn(DD_INPUT, 'py-3 pr-16 text-lg font-semibold tabular-nums')}
                value={d.amount}
                onChange={(e) => set('amount', e.target.value.replace(/[^\d.,\s]/g, ''))}
                placeholder="0"
                aria-label="Montant"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-zinc-400">
                {d.currency === 'USD' ? '$' : 'FC'}
              </span>
            </div>
            <div role="radiogroup" aria-label="Devise" className="inline-flex rounded-xl bg-zinc-100 p-1">
              {(['CDF', 'USD'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={d.currency === c}
                  onClick={() => setD((p) => ({ ...p, currency: c, deductions: {} }))}
                  className={cn(
                    'rounded-lg px-4 py-2 text-sm font-semibold transition',
                    d.currency === c ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800',
                  )}
                >
                  {c === 'CDF' ? 'Francs (FC)' : 'Dollars ($)'}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Pour qui */}
        <section className={cn(DD_CARD, 'p-5 sm:p-6')}>
          <SectionTitle step={3} title="Pour qui ?" hint="Le bénéficiaire reçoit l’argent ; le demandeur est la personne qui a besoin de la dépense." />
          <div className="grid gap-6 xl:grid-cols-2">
            <div>
              <p className={DD_LABEL}>{d.kind === 'STAFF_ADVANCE' ? 'Agent qui reçoit l’avance' : 'Bénéficiaire (qui reçoit l’argent)'}</p>
              <PartyPicker
                value={d.beneficiary}
                onChange={(v) => setD((p) => ({ ...p, beneficiary: v, deductions: {} }))}
                freeLabel="Fournisseur / externe"
                staffOnly={d.kind === 'STAFF_ADVANCE'}
              />
            </div>
            <div>
              <p className={DD_LABEL}>Demandeur</p>
              <PartyPicker value={d.requester} onChange={(v) => set('requester', v)} freeLabel="Autre personne" />
            </div>
          </div>

          {d.kind === 'EXPENSE' && openAdvances.length > 0 && (
            <div className="mt-6 rounded-xl border border-sky-200 bg-sky-50/60 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-sky-900">
                <BadgeDollarSign className="h-4 w-4" aria-hidden /> Cet agent a une avance à rembourser
              </p>
              <p className="mt-0.5 text-xs text-sky-800">Vous pouvez la retenir sur ce paiement (salaire par exemple). Laissez vide pour ne rien retenir.</p>
              <ul className="mt-3 space-y-2">
                {openAdvances.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 ring-1 ring-sky-100">
                    <span className="text-sm text-zinc-700">
                      Reste dû : <strong className="tabular-nums">{formatAmount(a.outstanding, a.currency)}</strong>
                      <span className="ml-2 text-xs text-zinc-400">depuis {a.ageDays} j</span>
                    </span>
                    <input
                      inputMode="decimal"
                      className={cn(DD_INPUT, 'w-40 py-1.5 text-right tabular-nums')}
                      placeholder="Retenue"
                      value={d.deductions[a.id] ?? ''}
                      onChange={(e) => setD((p) => ({ ...p, deductions: { ...p.deductions, [a.id]: e.target.value.replace(/[^\d.,]/g, '') } }))}
                      aria-label="Montant retenu"
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Résumé */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className={cn(DD_CARD, 'overflow-hidden')}>
          <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-800 px-5 py-5 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-200">Résumé de l’opération</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">
              {Number.isFinite(amountNum) && amountNum > 0 ? formatAmount(amountNum, d.currency) : '—'}
            </p>
            <p className="mt-1 text-sm text-slate-200">{summary.join(' · ')}</p>
            {deductionTotal > 0 && Number.isFinite(amountNum) && (
              <p className="mt-2 text-xs text-emerald-200">
                Retenue {formatAmount(deductionTotal, d.currency)} → net versé {formatAmount(Math.max(0, amountNum - deductionTotal), d.currency)}
              </p>
            )}
          </div>
          <div className="space-y-3 p-5">
            <Notice tone="sky" icon={Info}>
              La demande sera approuvée par le manager, l’admin ou le promoteur selon le montant. Personne n’approuve sa propre demande.
            </Notice>
            {problems.length > 0 && (
              <Notice tone="amber">
                <ul className="list-disc space-y-0.5 pl-4">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </Notice>
            )}
            {serverError && <Notice tone="rose">{serverError}</Notice>}
            <button type="button" className={cn(DD_BTN_PRIMARY, 'w-full')} disabled={submitting} onClick={() => save('attach')}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {initial ? 'Enregistrer' : 'Continuer : joindre la pièce'}
            </button>
            {!initial && (
              <button type="button" className={cn(DD_BTN_SECONDARY, 'w-full')} disabled={submitting} onClick={() => save('stay')}>
                <Save className="h-4 w-4" /> Enregistrer en brouillon
              </button>
            )}
            {onCancel && (
              <button type="button" onClick={onCancel} className="w-full py-1 text-center text-sm text-zinc-500 hover:text-zinc-800">
                Annuler
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
