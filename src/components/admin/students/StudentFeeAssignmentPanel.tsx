'use client'

import { useMemo, useState } from 'react'
import { Hourglass, Loader2, Pencil, Plus, ShieldOff, Tag, X } from 'lucide-react'
import {
  useAdminStudentFeeAssignments,
  useCreateStudentFeeAssignment,
  useFeeWaiverRequests,
  useRevokeStudentFeeAssignment,
  useUpdateStudentFeeAssignment,
} from '@/lib/hooks/use-admin'
import { useAuth } from '@/providers/auth-provider'
import { isPromoterRole } from '@/types/auth'
import { FEE_WAIVER_KIND_LABEL, FEE_WAIVER_PENDING_MESSAGE } from '@/lib/finance/fee-waiver'
import { financeApi } from '@/lib/admin/api/finance.api'
import { useQuery } from '@tanstack/react-query'
import { formatMoney, type FinanceCurrencyCode } from '@/lib/finance/currency'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { cn } from '@/lib/utils'
import {
  PROFILE_BTN_PRIMARY, PROFILE_BTN_SECONDARY, PROFILE_CARD, PROFILE_INPUT, ProfileEmpty, ProfileIcon,
} from './profile-ui'
import type {
  CreateStudentFeeAssignmentPayload,
  FeeWaiverOutcome,
  FeeWaiverRequestDto,
  StudentFeeAssignmentDto,
  StudentFeeAssignmentType,
  UpdateStudentFeeAssignmentPayload,
} from '@/types/finance'

const TYPE_LABEL: Record<StudentFeeAssignmentType, string> = {
  ASSIGN: 'Attribution',
  OVERRIDE: 'Montant custom',
  EXEMPT: 'Exonération',
}

const TYPE_CLASS: Record<StudentFeeAssignmentType, string> = {
  ASSIGN: 'bg-sky-50 text-sky-700',
  OVERRIDE: 'bg-amber-50 text-amber-800',
  EXEMPT: 'bg-zinc-100 text-zinc-600',
}

interface StudentFeeAssignmentPanelProps {
  studentId: number
  sessionId?: number
  className?: string
  /** Guichet : attribuer un pack sans afficher ni saisir de montants. */
  hideAmounts?: boolean
}

function toDateInput(iso?: string | null): string {
  if (!iso) return ''
  return iso.slice(0, 10)
}

function fromDateInput(value: string, endOfDay = false): string | undefined {
  if (!value.trim()) return undefined
  return endOfDay ? `${value}T23:59:59.000Z` : `${value}T00:00:00.000Z`
}

/**
 * Attribution amont des frais (catalogue → compte élève).
 * Distinct du picker d’encaissement (attribution aval des lignes à payer).
 */
export function StudentFeeAssignmentPanel({
  studentId,
  sessionId,
  className,
  hideAmounts = false,
}: StudentFeeAssignmentPanelProps) {
  const { success, error, info } = useToast()
  const { user } = useAuth()
  const isPromoter = isPromoterRole(user?.role)
  const [open, setOpen] = useState(false)
  const [includeRevoked, setIncludeRevoked] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [type, setType] = useState<StudentFeeAssignmentType>('ASSIGN')
  const [feeStructureId, setFeeStructureId] = useState<number | ''>('')
  const [reason, setReason] = useState('')
  const [amountOverride, setAmountOverride] = useState('')
  const [percentOverride, setPercentOverride] = useState('')
  const [validFrom, setValidFrom] = useState('')
  const [validTo, setValidTo] = useState('')

  const assignmentsQuery = useAdminStudentFeeAssignments(studentId, {
    sessionId,
    includeRevoked,
  })
  const createMutation = useCreateStudentFeeAssignment(studentId)
  const updateMutation = useUpdateStudentFeeAssignment(studentId)
  const revokeMutation = useRevokeStudentFeeAssignment(studentId)
  const pendingWaiversQuery = useFeeWaiverRequests({ studentId, status: 'PENDING' })
  const pendingWaivers = pendingWaiversQuery.data ?? []

  const structuresQuery = useQuery({
    queryKey: ['admin', 'fee-structures', 'assignable', sessionId],
    queryFn: () => financeApi.listFeeStructures({ sessionId, isActive: true }),
    enabled: open && editingId == null,
    staleTime: 60_000,
  })

  const structures = useMemo(() => {
    const raw = structuresQuery.data
    return Array.isArray(raw) ? raw : []
  }, [structuresQuery.data])

  const rows = assignmentsQuery.data ?? []
  const active = rows.filter((a) => !a.revokedAt)
  const revoked = rows.filter((a) => a.revokedAt)
  const saving = createMutation.isPending || updateMutation.isPending

  function resetForm() {
    setEditingId(null)
    setType('ASSIGN')
    setFeeStructureId('')
    setReason('')
    setAmountOverride('')
    setPercentOverride('')
    setValidFrom('')
    setValidTo('')
  }

  /** Applique le retour du serveur : attribution enregistrée, ou remise transmise au Promoteur. */
  function handleOutcome(outcome: FeeWaiverOutcome<StudentFeeAssignmentDto>, appliedTitle: string) {
    if (outcome.status === 'PENDING_APPROVAL') {
      info('Remise transmise au Promoteur', FEE_WAIVER_PENDING_MESSAGE)
    } else {
      success(appliedTitle)
    }
    setOpen(false)
    resetForm()
  }

  function startEdit(a: StudentFeeAssignmentDto) {
    setOpen(true)
    setEditingId(a.id)
    setType(a.type)
    setFeeStructureId(a.feeStructureId ?? '')
    setReason(a.reason)
    setAmountOverride(a.amountOverride != null ? String(a.amountOverride) : '')
    setPercentOverride(a.percentOverride != null ? String(a.percentOverride) : '')
    setValidFrom(toDateInput(a.validFrom))
    setValidTo(toDateInput(a.validTo))
  }

  async function handleSubmit() {
    if (reason.trim().length < 3) {
      error('Motif requis (min. 3 caractères)')
      return
    }

    if (editingId != null) {
      const payload: UpdateStudentFeeAssignmentPayload = {
        reason: reason.trim(),
      }
      if (amountOverride !== '') payload.amountOverride = Number(amountOverride)
      else if (type !== 'EXEMPT') payload.amountOverride = null
      if (percentOverride !== '') payload.percentOverride = Number(percentOverride)
      else payload.percentOverride = null
      const from = fromDateInput(validFrom)
      const to = fromDateInput(validTo, true)
      if (from) payload.validFrom = from
      payload.validTo = to ?? null

      try {
        const outcome = await updateMutation.mutateAsync({ assignmentId: editingId, payload })
        handleOutcome(outcome, 'Attribution mise à jour')
      } catch (err) {
        error('Échec', getApiErrorMessage(err))
      }
      return
    }

    if (!feeStructureId) {
      error('Raison et barème requis')
      return
    }

    const payload: CreateStudentFeeAssignmentPayload = {
      feeStructureId: Number(feeStructureId),
      type,
      reason: reason.trim(),
    }

    if (type === 'OVERRIDE') {
      if (amountOverride) payload.amountOverride = Number(amountOverride)
      else if (percentOverride) payload.percentOverride = Number(percentOverride)
      else {
        error('Indiquez un montant ou un %')
        return
      }
    }
    if (type === 'ASSIGN' && amountOverride) {
      payload.amountOverride = Number(amountOverride)
    }
    const from = fromDateInput(validFrom)
    const to = fromDateInput(validTo, true)
    if (from) payload.validFrom = from
    if (to) payload.validTo = to

    try {
      const outcome = await createMutation.mutateAsync(payload)
      handleOutcome(outcome, 'Attribution enregistrée')
    } catch (err) {
      error('Échec', getApiErrorMessage(err))
    }
  }

  async function handleRevoke(assignmentId: number) {
    try {
      await revokeMutation.mutateAsync(assignmentId)
      success('Attribution révoquée')
      if (editingId === assignmentId) {
        setOpen(false)
        resetForm()
      }
    } catch (err) {
      error('Échec', getApiErrorMessage(err))
    }
  }

  return (
    <section className={cn(PROFILE_CARD, 'overflow-hidden', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <ProfileIcon icon={Tag} tone="violet" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-zinc-900">Attribution des frais</h3>
            <p className="text-xs text-zinc-500">
              Barèmes optionnels, montants personnalisés, exonérations
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-600 cursor-pointer hover:bg-zinc-50">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              checked={includeRevoked}
              onChange={(e) => setIncludeRevoked(e.target.checked)}
            />
            Révoquées
          </label>
          <button
            type="button"
            onClick={() => {
              if (open) {
                setOpen(false)
                resetForm()
              } else {
                resetForm()
                setOpen(true)
              }
            }}
            className={open ? PROFILE_BTN_SECONDARY : PROFILE_BTN_PRIMARY}
          >
            {open ? <X size={12} /> : <Plus size={12} />}
            {open ? 'Fermer' : 'Attribuer'}
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-4 border-b border-zinc-100 bg-zinc-50/60 px-5 py-5">
          {editingId != null && (
            <p className="text-[11px] font-medium text-amber-800">
              Amendment attribution #{editingId}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Type
              <select
                value={type}
                disabled={editingId != null}
                onChange={(e) => setType(e.target.value as StudentFeeAssignmentType)}
                className={cn(PROFILE_INPUT, 'mt-1.5 normal-case tracking-normal')}
              >
                <option value="ASSIGN">Attribuer (frais optionnel / hors classe)</option>
                {!hideAmounts && <option value="OVERRIDE">Montant personnalisé</option>}
                <option value="EXEMPT">Exonérer</option>
              </select>
            </label>
            <label className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Barème
              <select
                value={feeStructureId}
                disabled={editingId != null}
                onChange={(e) =>
                  setFeeStructureId(e.target.value ? Number(e.target.value) : '')
                }
                className={cn(PROFILE_INPUT, 'mt-1.5 normal-case tracking-normal')}
              >
                <option value="">Choisir…</option>
                {structures.map((s) => {
                  const currency = (s.currency || 'USD') as FinanceCurrencyCode
                  return (
                    <option key={s.id} value={s.id}>
                      {s.label}
                      {hideAmounts ? '' : ` · ${formatMoney(s.amount, currency)}`}
                      {s.assignmentMode === 'EXPLICIT' ? ' · optionnel' : ''}
                    </option>
                  )
                })}
              </select>
            </label>
          </div>

          {!hideAmounts && (type === 'OVERRIDE' || type === 'ASSIGN' || editingId != null) && type !== 'EXEMPT' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                Montant custom
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={amountOverride}
                  onChange={(e) => setAmountOverride(e.target.value)}
                  className={cn(PROFILE_INPUT, 'mt-1.5 normal-case tracking-normal')}
                  placeholder="Laisser vide = catalogue"
                />
              </label>
              {(type === 'OVERRIDE' || editingId != null) && (
                <label className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                  Réduction %
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={percentOverride}
                    onChange={(e) => setPercentOverride(e.target.value)}
                    className={cn(PROFILE_INPUT, 'mt-1.5 normal-case tracking-normal')}
                    placeholder="ex. 50"
                  />
                </label>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Valide du
              <input
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className={cn(PROFILE_INPUT, 'mt-1.5 normal-case tracking-normal')}
              />
            </label>
            <label className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Valide jusqu&apos;au
              <input
                type="date"
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className={cn(PROFILE_INPUT, 'mt-1.5 normal-case tracking-normal')}
              />
            </label>
          </div>

          <label className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">
            Motif (audit)
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={cn(PROFILE_INPUT, 'mt-1.5 normal-case tracking-normal')}
              placeholder="ex. Bourse 50% — décision direction"
            />
          </label>

          {!isPromoter && (type === 'EXEMPT' || type === 'OVERRIDE' || editingId != null) && (
            <p className="flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
              <Hourglass size={12} className="mt-0.5 shrink-0" />
              Une exonération, un montant réduit ou une remise prolongée est transmis au Promoteur.
              L’élève doit le montant plein jusqu’à sa validation.
            </p>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className={PROFILE_BTN_PRIMARY}
          >
            {saving && <Loader2 size={12} className="animate-spin" />}
            {editingId != null ? 'Enregistrer l’amendment' : 'Enregistrer l’attribution'}
          </button>
        </div>
      )}

      {pendingWaivers.length > 0 && (
        <div className="space-y-2 border-b border-amber-100 bg-amber-50/50 px-5 py-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
            <Hourglass size={12} />
            En attente du Promoteur ({pendingWaivers.length})
          </p>
          {pendingWaivers.map((w) => (
            <PendingWaiverRow key={w.id} waiver={w} hideAmounts={hideAmounts} />
          ))}
        </div>
      )}
      {pendingWaiversQuery.isError && (
        <p className="border-b border-red-100 bg-red-50 px-5 py-2.5 text-xs text-red-700">
          Impossible de charger les remises en attente : {getApiErrorMessage(pendingWaiversQuery.error)}
        </p>
      )}

      <div className="divide-y divide-zinc-100">
        {assignmentsQuery.isLoading ? (
          <div className="space-y-2 p-5">
            {[0, 1].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-zinc-100" />)}
          </div>
        ) : active.length === 0 && (!includeRevoked || revoked.length === 0) ? (
          <div className="p-5">
            <ProfileEmpty
              icon={Tag}
              message="Aucune attribution spécifique"
              hint="L’élève suit les barèmes automatiques de sa classe."
            />
          </div>
        ) : (
          <>
            {active.map((a) => (
              <AssignmentRow
                key={a.id}
                assignment={a}
                onEdit={() => startEdit(a)}
                onRevoke={() => void handleRevoke(a.id)}
                revoking={revokeMutation.isPending}
                hideAmounts={hideAmounts}
              />
            ))}
            {includeRevoked &&
              revoked.map((a) => (
                <AssignmentRow key={a.id} assignment={a} revoked hideAmounts={hideAmounts} />
              ))}
          </>
        )}
      </div>
    </section>
  )
}

function AssignmentRow({
  assignment: a,
  onEdit,
  onRevoke,
  revoking,
  revoked,
  hideAmounts,
}: {
  assignment: StudentFeeAssignmentDto
  onEdit?: () => void
  onRevoke?: () => void
  revoking?: boolean
  revoked?: boolean
  hideAmounts?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-zinc-50/50',
        revoked && 'bg-zinc-50/80 opacity-70',
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ring-black/5', TYPE_CLASS[a.type])}
          >
            {TYPE_LABEL[a.type]}
          </span>
          {revoked && (
            <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
              Révoquée
            </span>
          )}
          <p className="text-sm font-medium text-zinc-800 truncate">
            {a.feeStructure?.category.name ?? `Barème #${a.feeStructureId}`}
          </p>
        </div>
        <p className="mt-0.5 text-xs text-zinc-500">{a.reason}</p>
        <p className="mt-0.5 text-[11px] text-zinc-400 tabular-nums">
          {!hideAmounts && a.amountOverride != null &&
            `Montant ${a.amountOverride}${a.feeStructure?.currency ? ` ${a.feeStructure.currency}` : ''}`}
          {!hideAmounts && a.percentOverride != null && ` · −${a.percentOverride}%`}
          {(a.validFrom || a.validTo) && (
            <span className="ml-1">
              · {toDateInput(a.validFrom) || '…'}
              {a.validTo ? ` → ${toDateInput(a.validTo)}` : ''}
            </span>
          )}
        </p>
      </div>
      {!revoked && (
        <div className="flex shrink-0 items-center gap-1">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50"
              title="Modifier"
            >
              <Pencil size={12} />
              Éditer
            </button>
          )}
          {onRevoke && (
            <button
              type="button"
              disabled={revoking}
              onClick={onRevoke}
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50"
              title="Révoquer"
            >
              <ShieldOff size={12} />
              Révoquer
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function PendingWaiverRow({ waiver: w, hideAmounts }: { waiver: FeeWaiverRequestDto; hideAmounts?: boolean }) {
  const currency = (w.currency || 'USD') as FinanceCurrencyCode
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <div className="min-w-0">
        <p className="font-medium text-zinc-800">
          {FEE_WAIVER_KIND_LABEL[w.kind]}
          <span className="font-normal text-zinc-500"> · {w.reason}</span>
        </p>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          Demandée par {w.requestedBy.name ?? '—'} le{' '}
          {new Date(w.requestedAt).toLocaleDateString('fr-FR')}
        </p>
      </div>
      {!hideAmounts && w.baseAmount != null && w.proposedAmount != null && (
        <p className="shrink-0 text-right tabular-nums text-zinc-700">
          <span className="text-zinc-400 line-through">{formatMoney(w.baseAmount, currency)}</span>
          <span className="ml-1.5 font-semibold">{formatMoney(w.proposedAmount, currency)}</span>
        </p>
      )}
    </div>
  )
}
