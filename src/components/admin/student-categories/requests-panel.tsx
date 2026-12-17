'use client'

import { useState } from 'react'
import { ArrowRight, Check, Clock, Loader2, ShieldCheck, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatMoney, type FinanceCurrencyCode } from '@/lib/finance/currency'
import { useToast } from '@/providers/toast-provider'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { describeCategoryError } from '@/lib/admin/student-categories/errors'
import { useCategoryChangeRequests, useDecideCategoryRequest } from '@/lib/admin/student-categories/hooks'
import { MIN_REASON_LENGTH, MAX_REASON_LENGTH, categoryLabel, signedDelta } from '@/lib/admin/student-categories/review-logic'
import type { CategoryChangeRequest, CategoryChangeStatus } from '@/lib/admin/student-categories/types'

const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

const STATUS_LABEL: Record<CategoryChangeStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Validée',
  REJECTED: 'Refusée',
  CANCELLED: 'Annulée',
}

const STATUS_STYLE: Record<CategoryChangeStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  REJECTED: 'bg-red-50 text-red-700 ring-red-200',
  CANCELLED: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
}

type Decision = { request: CategoryChangeRequest; decision: 'approve' | 'reject' }

/** Demandes de baisse de frais : contexte complet, décision confirmée, motif obligatoire au refus. */
export function RequestsPanel({ canDecide }: { canDecide: boolean }) {
  const toast = useToast()
  const query = useCategoryChangeRequests('PENDING')
  const decide = useDecideCategoryRequest()
  const [current, setCurrent] = useState<Decision | null>(null)
  const [note, setNote] = useState('')

  const close = () => {
    if (decide.isPending) return
    setCurrent(null)
    setNote('')
  }

  const confirm = () => {
    if (!current || decide.isPending) return
    decide.mutate(
      { id: current.request.id, decision: current.decision, note },
      {
        onSuccess: () => {
          toast.success(
            current.decision === 'approve' ? 'Demande validée' : 'Demande refusée',
            current.decision === 'approve'
              ? `${current.request.student.fullName} passe en « ${current.request.toCategory.name} » ; ses frais sont recalculés.`
              : `${current.request.student.fullName} reste en « ${current.request.fromCategory.name} ».`,
          )
          setCurrent(null)
          setNote('')
        },
        onError: (err) => {
          const view = describeCategoryError(err)
          if (view.kind === 'conflict') toast.info(view.title, view.message)
          else toast.error(view.title, view.message)
          if (view.refresh) {
            setCurrent(null)
            setNote('')
          }
        },
      },
    )
  }

  if (query.isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-surface ring-1 ring-line" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return (
      <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        {describeCategoryError(query.error).message}{' '}
        <button type="button" className="font-semibold underline" onClick={() => void query.refetch()}>
          Réessayer
        </button>
      </p>
    )
  }
  const requests = query.data ?? []
  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
        <ShieldCheck className="h-8 w-8 text-emerald-600" />
        <p className="mt-2 text-sm font-semibold text-ink">Aucune demande en attente</p>
        <p className="mt-1 text-xs text-muted">Les baisses de frais proposées par le secrétariat apparaîtront ici.</p>
      </div>
    )
  }

  const rejecting = current?.decision === 'reject'
  const noteOk = !rejecting || note.trim().length >= MIN_REASON_LENGTH

  return (
    <>
      {!canDecide && (
        <p className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs text-muted">
          Lecture seule : un Admin ou le Promoteur valide ou refuse ces demandes.
        </p>
      )}
      <ul className="space-y-3">
        {requests.map((r) => (
          <RequestCard
            key={r.id}
            request={r}
            canDecide={canDecide}
            busy={decide.isPending && current?.request.id === r.id}
            onDecide={(decision) => {
              setNote('')
              setCurrent({ request: r, decision })
            }}
          />
        ))}
      </ul>

      <ConfirmDialog
        open={current != null}
        title={rejecting ? 'Refuser cette baisse de frais ?' : 'Valider cette baisse de frais ?'}
        description={
          rejecting
            ? 'L’élève garde sa catégorie actuelle et ses frais ne changent pas. Le motif est conservé dans l’historique.'
            : 'La catégorie de l’élève change et ses frais sont recalculés immédiatement. Les paiements reçus ne sont pas modifiés.'
        }
        impact={current ? impactLines(current.request) : []}
        confirmLabel={rejecting ? 'Refuser' : 'Valider'}
        variant={rejecting ? 'danger' : 'default'}
        loading={decide.isPending}
        reasonLabel={rejecting ? 'Motif du refus (obligatoire)' : 'Note (facultative)'}
        reasonPlaceholder={rejecting ? 'Ex. : pas de justificatif d’emploi du parent' : 'Ex. : justificatif vu en direction'}
        reason={note}
        onReasonChange={(v) => setNote(v.slice(0, MAX_REASON_LENGTH))}
        confirmDisabled={!noteOk || decide.isPending}
        onConfirm={confirm}
        onCancel={close}
      />
    </>
  )
}

function impactLines(r: CategoryChangeRequest): string[] {
  const money = (n: number) => formatMoney(n, r.currency as FinanceCurrencyCode)
  return [
    `Élève : ${r.student.fullName}${r.student.className ? ` (${r.student.className})` : ''}`,
    `Catégorie : ${categoryLabel(r.fromCategory)} → ${categoryLabel(r.toCategory)}`,
    `Frais de l’année : ${money(r.totalBefore)} → ${money(r.totalAfter)} (${signedDelta(r.delta, money)})`,
    `Demandé par ${r.requestedBy.name ?? `utilisateur #${r.requestedBy.id}`} le ${dateTime(r.createdAt)}`,
  ]
}

function RequestCard({
  request: r,
  canDecide,
  busy,
  onDecide,
}: {
  request: CategoryChangeRequest
  canDecide: boolean
  busy: boolean
  onDecide: (d: 'approve' | 'reject') => void
}) {
  const money = (n: number) => formatMoney(n, r.currency as FinanceCurrencyCode)
  return (
    <li className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-ink">
            {r.student.fullName}
            <span className="ml-2 text-xs font-normal text-muted">
              {[r.student.className, r.student.matricule].filter(Boolean).join(' · ')}
            </span>
          </p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink">
            {categoryLabel(r.fromCategory)} <ArrowRight size={12} className="text-muted" /> <strong>{categoryLabel(r.toCategory)}</strong>
          </p>
          <p className="text-xs text-muted">
            Frais de l’année : {money(r.totalBefore)} → <strong className="text-ink">{money(r.totalAfter)}</strong>{' '}
            <span className="font-semibold text-amber-700">({signedDelta(r.delta, money)})</span>
          </p>
          <p className="text-xs text-muted">
            <Clock size={11} className="mr-1 inline" />
            {r.requestedBy.name ?? `Utilisateur #${r.requestedBy.id}`} · {dateTime(r.createdAt)}
          </p>
          {r.reason && <p className="rounded-lg bg-canvas px-2.5 py-1.5 text-xs text-ink">« {r.reason} »</p>}
        </div>
        {canDecide && (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecide('reject')}
              className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
            >
              <X size={13} /> Refuser
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecide('approve')}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Valider
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

/** Historique : qui a décidé, quand, et pourquoi. */
export function RequestsHistory() {
  const [status, setStatus] = useState<Exclude<CategoryChangeStatus, 'PENDING'>>('APPROVED')
  const query = useCategoryChangeRequests(status)
  const rows = query.data ?? []
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Statut">
        {(['APPROVED', 'REJECTED', 'CANCELLED'] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            onClick={() => setStatus(s)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium',
              status === s ? 'border-brand bg-[rgb(var(--pf-accent-soft))] font-semibold text-brand' : 'border-line bg-surface text-ink',
            )}
          >
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {query.isLoading ? (
        <div className="h-24 animate-pulse rounded-2xl bg-surface ring-1 ring-line" />
      ) : query.isError ? (
        <p className="text-sm text-red-700">{describeCategoryError(query.error).message}</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-surface px-4 py-8 text-center text-xs text-muted">
          Aucune demande « {STATUS_LABEL[status].toLowerCase()} ».
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="min-w-full text-sm">
            <thead className="bg-canvas text-left text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">Élève</th>
                <th className="px-3 py-2">Changement</th>
                <th className="px-3 py-2">Demandé par</th>
                <th className="px-3 py-2">Décision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2">
                    <p className="font-medium text-ink">{r.student.fullName}</p>
                    <p className="text-[11px] text-muted">{r.student.className ?? '—'}</p>
                  </td>
                  <td className="px-3 py-2 text-xs text-ink">
                    {categoryLabel(r.fromCategory)} → {categoryLabel(r.toCategory)}
                    <span className="block text-muted">
                      {signedDelta(r.delta, (n) => formatMoney(n, r.currency as FinanceCurrencyCode))}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-muted">
                    {r.requestedBy.name ?? `#${r.requestedBy.id}`}
                    <span className="block">{dateTime(r.createdAt)}</span>
                    {r.reason && <span className="block italic">« {r.reason} »</span>}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <span className={cn('rounded-full px-2 py-0.5 font-semibold ring-1 ring-inset', STATUS_STYLE[r.status])}>
                      {STATUS_LABEL[r.status]}
                    </span>
                    <span className="mt-1 block text-muted">
                      {r.decidedBy?.name ?? (r.decidedBy ? `#${r.decidedBy.id}` : 'Système')} · {dateTime(r.decidedAt)}
                    </span>
                    {r.decisionNote && <span className="block italic text-ink">« {r.decisionNote} »</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
