'use client'

import { useEffect, useMemo, useState } from 'react'
import { Loader2, Percent, Tag } from 'lucide-react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  useApplyObligationManualDiscount,
  useAssignStudentCategory,
  useFeeStructuresV2,
} from '@/lib/hooks/use-admin'
import { useStudentProfileCategories } from '@/lib/hooks/admin/fee-creation'
import { formatMoney, type FinanceCurrencyCode } from '@/lib/finance/currency'
import {
  CUSTOM_CATEGORY_LABEL_SUGGESTIONS,
  STUDENT_CATEGORY_OPTIONS,
  formatDiscountPolicyHint,
  labelStudentCategory,
  normalizeCustomCategoryLabel,
  policyMatchesStudentPreview,
  toMoneyNumber,
} from '@/lib/finance/student-category-labels'
import { getApiErrorMessage } from '@/lib/api/client'
import type {
  FeeCatalogV2,
  FeeDiscountType,
  StudentCategory,
  StudentFeeObligationLine,
} from '@/types/admin'
import { cn } from '@/lib/utils'
import {
  PROFILE_BTN_PRIMARY, PROFILE_CARD, PROFILE_INPUT, PROFILE_LABEL, ProfileCardHeader, ProfileNotice,
} from './profile-ui'

type PreviewLine = {
  feeCategoryId: number
  label: string
  gross: number
  discount: number
  net: number
  currency: string
}

function previewObligations(
  catalog: FeeCatalogV2 | undefined,
  category: StudentCategory | string,
  customLabel: string | null,
  sessionId?: number,
): PreviewLine[] {
  if (!catalog) return []
  const byFee = new Map<number, PreviewLine & { spec: number }>()

  for (const rule of catalog.gridRules ?? []) {
    if (!rule.isActive) continue
    if (rule.studentCategory !== category) continue
    if (sessionId && rule.sessionId != null && rule.sessionId !== sessionId) continue

    const feeCat = catalog.categories.find((c) => c.id === rule.feeCategoryId)
    const gross = toMoneyNumber(rule.amount)
    const policies = (catalog.discountPolicies ?? []).filter(
      (p) =>
        p.isActive !== false &&
        policyMatchesStudentPreview(p, category as StudentCategory, customLabel) &&
        (p.feeCategoryId == null || p.feeCategoryId === rule.feeCategoryId),
    )
    let remaining = gross
    let discount = 0
    for (const p of policies) {
      const value = toMoneyNumber(p.value)
      const cut =
        p.discountType === 'PERCENTAGE'
          ? Number(((remaining * value) / 100).toFixed(2))
          : Math.min(remaining, value)
      discount += cut
      remaining = Math.max(0, Number((remaining - cut).toFixed(2)))
    }

    const existing = byFee.get(rule.feeCategoryId)
    const specificity =
      (rule.classId != null ? 4 : 0) + (rule.optionId != null ? 2 : 0) + (rule.sectionId != null ? 1 : 0)
    if (!existing || specificity >= existing.spec) {
      byFee.set(rule.feeCategoryId, {
        feeCategoryId: rule.feeCategoryId,
        label: feeCat?.name ?? `Frais #${rule.feeCategoryId}`,
        gross,
        discount,
        net: remaining,
        currency: rule.currency || 'USD',
        spec: specificity,
      })
    }
  }

  return [...byFee.values()].map(({ feeCategoryId, label, gross, discount, net, currency }) => ({
    feeCategoryId,
    label,
    gross,
    discount,
    net,
    currency,
  }))
}

export function StudentCategoryCard({
  studentId,
  currentCategory = 'STANDARD',
  currentCustomLabel = null,
  scholarshipPercent,
  sessionId,
  className,
  readOnly = false,
}: {
  studentId: number
  currentCategory?: StudentCategory | string | null
  currentCustomLabel?: string | null
  scholarshipPercent?: number | null
  sessionId?: number
  className?: string
  readOnly?: boolean
}) {
  const initial: string = currentCategory || 'STANDARD'
  const initialLabel = normalizeCustomCategoryLabel(currentCustomLabel)
  const [selected, setSelected] = useState<string>(initial)
  const [customLabel, setCustomLabel] = useState(initialLabel ?? '')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [obligations, setObligations] = useState<StudentFeeObligationLine[]>([])
  const [manualObligationId, setManualObligationId] = useState<number | ''>('')
  const [manualType, setManualType] = useState<FeeDiscountType>('PERCENTAGE')
  const [manualValue, setManualValue] = useState('30')
  const [manualReason, setManualReason] = useState('')

  useEffect(() => {
    setSelected(currentCategory || 'STANDARD')
  }, [currentCategory])

  useEffect(() => {
    setCustomLabel(normalizeCustomCategoryLabel(currentCustomLabel) ?? '')
  }, [currentCustomLabel])

  const { data: catalog } = useFeeStructuresV2()
  // Catégories propres à l'école (Ancien, Nouveau…) ; repli sur les catégories historiques.
  const { data: schoolCategories } = useStudentProfileCategories()
  const categoryOptions = useMemo(() => {
    const options: Array<{ value: string; label: string }> = schoolCategories?.length
      ? schoolCategories.map((c) => ({ value: c.code, label: c.name }))
      : STUDENT_CATEGORY_OPTIONS
    return options.some((o) => o.value === initial) ? options : [...options, { value: initial, label: initial }]
  }, [schoolCategories, initial])
  const assign = useAssignStudentCategory(studentId)
  const manualDiscount = useApplyObligationManualDiscount(studentId)

  const normalizedDraftLabel = normalizeCustomCategoryLabel(customLabel)

  const policyHint = useMemo(() => {
    const policy = (catalog?.discountPolicies ?? []).find(
      (p) =>
        p.isActive !== false &&
        policyMatchesStudentPreview(p, selected as StudentCategory, normalizedDraftLabel),
    )
    return formatDiscountPolicyHint(policy)
  }, [catalog, selected, normalizedDraftLabel])

  const preview = useMemo(
    () => previewObligations(catalog, selected, normalizedDraftLabel, sessionId),
    [catalog, selected, normalizedDraftLabel, sessionId],
  )

  const dirty =
    selected !== initial ||
    (normalizedDraftLabel ?? null) !== (initialLabel ?? null)

  async function handleConfirm() {
    setError(null)
    try {
      const result = await assign.mutateAsync({
        studentCategory: selected,
        customCategoryLabel: normalizedDraftLabel,
        ...(sessionId ? { sessionId, academicYearId: sessionId } : {}),
      })
      const lines = result.obligations?.obligations ?? []
      setObligations(lines)
      if (lines[0]) setManualObligationId(lines[0].id)
      setConfirmOpen(false)
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  async function handleManualDiscount() {
    if (!manualObligationId || !manualReason.trim()) {
      setError('Sélectionnez une obligation et un motif (min. 3 caractères).')
      return
    }
    setError(null)
    try {
      const result = await manualDiscount.mutateAsync({
        obligationId: Number(manualObligationId),
        payload: {
          discountType: manualType,
          value: Number(manualValue) || 0,
          reason: manualReason.trim(),
        },
      })
      setObligations(result.obligations ?? [])
      setManualReason('')
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  const impact = preview.map((line) => {
    const cur = (line.currency === 'CDF' ? 'CDF' : 'USD') as FinanceCurrencyCode
    return `${line.label} : ${formatMoney(line.gross, cur)} − ${formatMoney(line.discount, cur)} = ${formatMoney(line.net, cur)}`
  })

  if (preview.length === 0 && dirty) {
    impact.push(
      'Aucune ligne de grille V2 pour cette catégorie — les obligations existantes seront recalculées côté serveur.',
    )
  }
  if (normalizedDraftLabel) {
    impact.unshift(`Libellé dynamique : ${normalizedDraftLabel}`)
  }

  const displayLabel =
    initialLabel ??
    schoolCategories?.find((c) => c.code === initial)?.name ??
    labelStudentCategory(initial, initialLabel)

  return (
    <div className={cn(PROFILE_CARD, 'overflow-hidden', className)}>
      <ProfileCardHeader
        icon={Tag}
        tone="emerald"
        title="Catégorie financière & exonérations"
        subtitle="Le tarif appliqué dépend du statut de l’élève"
      />

      <div className="p-5 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex max-w-full items-center rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-100">
            <span className="truncate">
              {displayLabel}
              {policyHint && !dirty ? ` · ${policyHint}` : ''}
            </span>
          </span>
          {initialLabel ? (
            <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-800 ring-1 ring-sky-100">
              Dynamique
            </span>
          ) : null}
          {scholarshipPercent != null && scholarshipPercent > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-100">
              <Percent size={10} />
              Bourse {scholarshipPercent}%
            </span>
          ) : null}
        </div>

        {!readOnly && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={PROFILE_LABEL}>Catégorie de l&apos;élève</span>
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                className={PROFILE_INPUT}
              >
                {categoryOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={PROFILE_LABEL}>Libellé personnalisé (facultatif)</span>
              <input
                list={`custom-cat-${studentId}`}
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="ex. Famille Nombreuse, Orphelin…"
                className={PROFILE_INPUT}
              />
              <datalist id={`custom-cat-${studentId}`}>
                {CUSTOM_CATEGORY_LABEL_SUGGESTIONS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <span className="mt-1 block text-[11px] text-zinc-400">
                S’il est rempli, il prime sur la catégorie pour les remises qui le visent.
              </span>
            </label>
            </div>

            {dirty && preview.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-emerald-100">
                <p className="bg-emerald-50/70 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                  Aperçu du recalcul
                </p>
                <div className="divide-y divide-zinc-100 bg-white px-3">
                {preview.map((line) => {
                  const cur = (line.currency === 'CDF' ? 'CDF' : 'USD') as FinanceCurrencyCode
                  return (
                    <div key={line.feeCategoryId} className="flex justify-between gap-2 py-2 text-xs text-zinc-700 min-w-0">
                      <span className="truncate min-w-0">{line.label}</span>
                      <span className="tabular-nums shrink-0">
                        {formatMoney(line.gross, cur)}
                        {line.discount > 0 ? (
                          <span className="text-amber-700"> − {formatMoney(line.discount, cur)}</span>
                        ) : null}
                        {' = '}
                        <span className="font-semibold text-emerald-700">{formatMoney(line.net, cur)}</span>
                      </span>
                    </div>
                  )
                })}
                </div>
              </div>
            )}

            {error && <ProfileNotice tone="red">{error}</ProfileNotice>}

            <div className="flex justify-end">
            <button
              type="button"
              disabled={!dirty || assign.isPending}
              onClick={() => setConfirmOpen(true)}
              className={PROFILE_BTN_PRIMARY}
            >
              {assign.isPending && <Loader2 size={14} className="animate-spin" />}
              Appliquer et recalculer
            </button>
            </div>

            {obligations.length > 0 && (
              <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-4 space-y-3">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                    <Percent size={13} /> Ristourne manuelle
                  </p>
                  <p className="text-[11px] text-amber-800/80">
                    Ajuste le net dû sans modifier les paiements déjà encaissés.
                  </p>
                </div>
                <label className="block">
                  <span className={PROFILE_LABEL}>Frais concerné</span>
                  <select
                    value={manualObligationId}
                    onChange={(e) =>
                      setManualObligationId(e.target.value ? Number(e.target.value) : '')
                    }
                    className={PROFILE_INPUT}
                  >
                    {obligations.map((o) => {
                      const cat = catalog?.categories.find((c) => c.id === o.feeCategoryId)
                      return (
                        <option key={o.id} value={o.id}>
                          {cat?.name ?? `Frais #${o.feeCategoryId}`} · net {o.netAmount}
                        </option>
                      )
                    })}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className={PROFILE_LABEL}>Type</span>
                    <select
                      value={manualType}
                      onChange={(e) => setManualType(e.target.value as FeeDiscountType)}
                      className={PROFILE_INPUT}
                    >
                      <option value="PERCENTAGE">%</option>
                      <option value="FIXED_AMOUNT">Montant fixe</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className={PROFILE_LABEL}>Valeur</span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={manualValue}
                      onChange={(e) => setManualValue(e.target.value)}
                      className={cn(PROFILE_INPUT, 'tabular-nums')}
                    />
                  </label>
                </div>
                <label className="block">
                  <span className={PROFILE_LABEL}>Motif</span>
                  <input
                    value={manualReason}
                    onChange={(e) => setManualReason(e.target.value)}
                    placeholder="Ristourne Famille Nombreuse"
                    className={PROFILE_INPUT}
                  />
                </label>
                <button
                  type="button"
                  disabled={manualDiscount.isPending || !manualReason.trim()}
                  onClick={() => void handleManualDiscount()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50 sm:w-auto sm:ml-auto sm:flex"
                >
                  {manualDiscount.isPending && <Loader2 size={12} className="animate-spin" />}
                  Appliquer la ristourne
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirmer le changement de catégorie"
        description={`Passer à « ${labelStudentCategory(selected, normalizedDraftLabel)} » recalcule les tranches restantes de l’élève.`}
        impact={impact.slice(0, 8)}
        confirmLabel="Confirmer"
        loading={assign.isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
