'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, CircleDot, Clock3, FileWarning, Info, Pencil, Paperclip, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { useAuth } from '@/providers/auth-provider'
import {
  approvalExplanation,
  canApprove,
  canCancel,
  canEditDraft,
  canPay,
  isPayBlockedForApprover,
  isPayer,
  canSubmit,
  formatAmount,
  nextStepFor,
} from '@/lib/finance/disbursements/disbursement.utils'
import type { DisbursementDetail } from '@/lib/finance/disbursements/types'
import { useDisbursement, useUpdateDisbursement } from '@/lib/hooks/use-disbursements'
import { AttachmentsPanel } from './attachments'
import { CancelButton, DecisionButtons, PayButton, SubmitButton } from './disbursement-actions'
import { DisbursementForm } from './disbursement-form'
import { DD_CARD, InfoRow, LevelBadge, Notice, StatusBadge, fmtDate } from './ui'

type Step = { label: string; at: string | null; done: boolean; note?: string | null; tone?: 'rose' | 'emerald' }

function timeline(d: DisbursementDetail): Step[] {
  const steps: Step[] = [
    { label: 'Demande créée', at: d.createdAt, done: true },
    { label: 'Soumise pour approbation', at: d.submittedAt, done: !!d.submittedAt },
  ]
  if (d.status === 'REJECTED') steps.push({ label: 'Rejetée', at: d.decidedAt, done: true, note: d.decisionNote, tone: 'rose' })
  else steps.push({ label: 'Approuvée', at: d.decidedAt, done: !!d.decidedAt, note: d.decisionNote })
  if (d.status === 'CANCELLED') steps.push({ label: 'Annulée', at: d.cancelledAt, done: true, note: d.cancelNote, tone: 'rose' })
  else if (d.status !== 'REJECTED') steps.push({ label: 'Payée', at: d.paidAt, done: !!d.paidAt, tone: 'emerald' })
  return steps
}

export function DisbursementDetailView({ id, backHref, backLabel }: { id: number; backHref: string; backLabel: string }) {
  const { user } = useAuth()
  const { data: d, isLoading, isError, error } = useDisbursement(id)
  const update = useUpdateDisbursement(id)
  const [editing, setEditing] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-2xl bg-white ring-1 ring-zinc-200/70" />
        <div className="h-80 animate-pulse rounded-2xl bg-white ring-1 ring-zinc-200/70" />
      </div>
    )
  }
  if (isError || !d) {
    return (
      <div className={cn(DD_CARD, 'p-8 text-center')}>
        <p className="font-semibold text-zinc-900">Demande introuvable</p>
        <p className="mt-1 text-sm text-zinc-500">{getApiErrorMessage(error)}</p>
        <Link href={backHref} className="mt-4 inline-block text-sm font-medium text-emerald-700 hover:underline">
          ← {backLabel}
        </Link>
      </div>
    )
  }

  const role = user?.role
  const next = nextStepFor(d)
  const explanation = approvalExplanation(d)
  const deductions = d.advanceDeductions.reduce((s, x) => s + x.amount, 0)
  const showDecision = canApprove(d, { role, id: user?.id })

  if (editing) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setEditing(false)} className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900">
          <ArrowLeft className="h-4 w-4" /> Retour à la demande
        </button>
        <DisbursementForm
          initial={d}
          submitting={update.isPending}
          onCancel={() => setEditing(false)}
          onSubmit={async (body) => {
            await update.mutateAsync(body)
            setEditing(false)
            setFlash('Brouillon mis à jour.')
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-zinc-500 transition hover:text-zinc-900">
        <ArrowLeft className="h-4 w-4" /> {backLabel}
      </Link>

      {/* En-tête */}
      <section className={cn(DD_CARD, 'overflow-hidden')}>
        <div className="h-1 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-600" />
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-zinc-400">{d.number}</span>
              <StatusBadge status={d.status} />
              <LevelBadge level={d.requiredLevel} />
              {d.withoutReceipt && d.status !== 'CANCELLED' && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                  <FileWarning className="h-3 w-3" /> Sans justificatif
                </span>
              )}
            </div>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">{d.label}</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {d.kind === 'STAFF_ADVANCE' ? 'Avance au personnel' : d.category ?? 'Dépense'}
              {d.schoolName ? ` · ${d.schoolName}` : ''}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-3xl font-bold tabular-nums tracking-tight text-zinc-900">{formatAmount(d.amount, d.currency)}</p>
            {deductions > 0 && (
              <p className="text-xs text-zinc-500">
                dont retenue {formatAmount(deductions, d.currency)} · net {formatAmount(d.amount - deductions, d.currency)}
              </p>
            )}
          </div>
        </div>
      </section>

      {flash && (
        <Notice tone="emerald" icon={CheckCircle2}>
          {flash}
        </Notice>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          {next && (
            <Notice tone={d.status === 'REJECTED' ? 'rose' : 'sky'} icon={Info}>
              <p className="font-medium">{next}</p>
              {d.status === 'REJECTED' && d.decisionNote && <p className="mt-1">Motif : « {d.decisionNote} »</p>}
            </Notice>
          )}

          <section className={cn(DD_CARD, 'p-5 sm:p-6')}>
            <h2 className="mb-1 text-[15px] font-semibold text-zinc-900">Détails</h2>
            <dl className="divide-y divide-zinc-100">
              <InfoRow label="Bénéficiaire">
                {d.beneficiaryLabel}
                <span className="ml-1.5 text-xs font-normal text-zinc-400">{d.beneficiaryKind === 'STAFF' ? 'personnel' : 'externe'}</span>
              </InfoRow>
              <InfoRow label="Demandeur">{d.requesterLabel}</InfoRow>
              {d.kind === 'EXPENSE' && <InfoRow label="Nature">{d.expenseKind === 'INVESTMENT' ? 'Investissement (matériel durable)' : 'Fonctionnement'}</InfoRow>}
              {d.invoiceNumber && <InfoRow label="N° facture">{d.invoiceNumber}</InfoRow>}
              <InfoRow label="Approbation">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" /> {explanation ?? 'Déterminée à la soumission'}
                </span>
              </InfoRow>
              {d.paidAt && <InfoRow label="Payée depuis">{d.paidFromCashSessionId ? `Caisse #${d.paidFromCashSessionId}` : 'Trésorerie (coffre)'}</InfoRow>}
            </dl>
          </section>

          <section className={cn(DD_CARD, 'p-5 sm:p-6')}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-zinc-900">
                <Paperclip className="h-4 w-4 text-zinc-400" /> Pièces justificatives
              </h2>
              <span className="text-xs text-zinc-400">{d.attachments.length} pièce(s)</span>
            </div>
            <AttachmentsPanel
              requestId={d.id}
              attachments={d.attachments}
              canAdd={(role === 'FINANCE' || role === 'ADMIN' || role === 'PROMOTER') && d.status !== 'REJECTED' && d.status !== 'CANCELLED'}
              canRemove={canEditDraft(d, role)}
            />
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          {(showDecision || (d.status === 'APPROVED' && isPayer(role)) || canSubmit(d, role) || canCancel(d, role)) && (
            <section className={cn(DD_CARD, 'space-y-3 p-5')}>
              <h2 className="text-[15px] font-semibold text-zinc-900">Actions</h2>
              {canSubmit(d, role) && (
                <>
                  <SubmitButton request={d} onDone={setFlash} />
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    <Pencil className="h-4 w-4" /> Modifier le brouillon
                  </button>
                </>
              )}
              {showDecision && <DecisionButtons request={d} onDone={setFlash} />}
              {canPay(d, role, user?.id) && <PayButton request={d} onDone={setFlash} />}
              {d.status === 'APPROVED' && isPayer(role) && isPayBlockedForApprover(d, user?.id) && (
                <p className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
                  Vous avez approuvé cette demande : un autre membre de la comptabilité doit la payer.
                </p>
              )}
              {canCancel(d, role) && <CancelButton request={d} onDone={setFlash} />}
            </section>
          )}

          <section className={cn(DD_CARD, 'p-5')}>
            <h2 className="mb-4 text-[15px] font-semibold text-zinc-900">Suivi</h2>
            <ol className="relative space-y-4">
              {timeline(d).map((s, i, all) => (
                <li key={s.label} className="relative flex gap-3">
                  {i < all.length - 1 && <span className={cn('absolute left-[9px] top-6 h-[calc(100%-4px)] w-px', s.done ? 'bg-emerald-200' : 'bg-zinc-200')} />}
                  <span
                    className={cn(
                      'relative z-10 mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full',
                      !s.done ? 'bg-white text-zinc-300 ring-1 ring-zinc-200' : s.tone === 'rose' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white',
                    )}
                  >
                    {s.done ? <CheckCircle2 className="h-3 w-3" /> : <CircleDot className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <p className={cn('text-sm font-medium', s.done ? 'text-zinc-900' : 'text-zinc-400')}>{s.label}</p>
                    <p className="flex items-center gap-1 text-xs text-zinc-400">
                      <Clock3 className="h-3 w-3" /> {s.done ? fmtDate(s.at) : 'en attente'}
                    </p>
                    {s.note && <p className="mt-1 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-600">« {s.note} »</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  )
}
