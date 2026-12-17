'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, FileWarning, Info, Paperclip } from 'lucide-react'
import { useAuth } from '@/providers/auth-provider'
import { getApiErrorMessage } from '@/lib/api/client'
import { AttachmentPreview } from '@/components/finance/disbursement/attachments'
import { DecisionButtons } from '@/components/finance/disbursement/disbursement-actions'
import { InfoRow, LevelBadge, Notice, StatusBadge, fmtDate } from '@/components/finance/disbursement/ui'
import { approvalExplanation, canApprove, formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import { useDisbursement } from '@/lib/hooks/use-disbursements'

/** Fiche d'approbation : tout sur une page, pièces chargées à l'ouverture, boutons en bas d'écran. */
export default function ApprobationDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { user } = useAuth()
  const { data: d, isLoading, isError, error } = useDisbursement(Number(params.id))
  const [done, setDone] = useState<string | null>(null)

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <div className="h-40 animate-pulse rounded-2xl bg-white ring-1 ring-zinc-200/70" />
        <div className="h-64 animate-pulse rounded-2xl bg-white ring-1 ring-zinc-200/70" />
      </div>
    )
  }
  if (isError || !d) {
    return (
      <div className="mx-auto max-w-2xl">
        <Notice tone="rose">{getApiErrorMessage(error)}</Notice>
        <Link href="/admin/finance/approbations" className="mt-3 inline-block text-sm font-medium text-emerald-700">
          ← Retour
        </Link>
      </div>
    )
  }

  const decidable = canApprove(d, { role: user?.role, id: user?.id }) && !done
  const deductions = d.advanceDeductions.reduce((s, x) => s + x.amount, 0)

  return (
    <div className={decidable ? 'mx-auto max-w-2xl space-y-4 pb-36' : 'mx-auto max-w-2xl space-y-4 pb-10'}>
      <Link href="/admin/finance/approbations" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="h-4 w-4" /> À décider
      </Link>

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200/70">
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-800 px-5 pb-5 pt-4 text-white">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-slate-300">{d.number}</span>
            {d.schoolName && <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10.5px] font-medium">{d.schoolName}</span>}
          </div>
          <p className="mt-2 text-4xl font-bold tabular-nums tracking-tight">{formatAmount(d.amount, d.currency)}</p>
          {deductions > 0 && <p className="text-xs text-emerald-200">dont retenue sur avance {formatAmount(deductions, d.currency)}</p>}
          <p className="mt-1.5 text-base font-medium text-slate-100">{d.label}</p>
          <p className="text-sm text-slate-300">{d.kind === 'STAFF_ADVANCE' ? 'Avance au personnel' : d.category ?? 'Dépense'}</p>
        </div>
        <dl className="divide-y divide-zinc-100 px-5">
          <InfoRow label="Pour">{d.beneficiaryLabel}</InfoRow>
          <InfoRow label="Demandé par">{d.requesterLabel}</InfoRow>
          <InfoRow label="Soumise">{fmtDate(d.submittedAt)}</InfoRow>
          {d.invoiceNumber && <InfoRow label="N° facture">{d.invoiceNumber}</InfoRow>}
          <InfoRow label="Statut">
            <span className="inline-flex flex-wrap justify-end gap-1.5">
              <StatusBadge status={d.status} /> <LevelBadge level={d.requiredLevel} />
            </span>
          </InfoRow>
        </dl>
        {approvalExplanation(d) && (
          <p className="flex items-center gap-1.5 border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
            <Info className="h-3.5 w-3.5" /> {approvalExplanation(d)}
          </p>
        )}
      </section>

      {done && (
        <Notice tone="emerald" icon={CheckCircle2}>
          <p className="font-medium">{done}</p>
          <button type="button" onClick={() => router.push('/admin/finance/approbations')} className="mt-1 text-sm font-semibold underline">
            Demande suivante
          </button>
        </Notice>
      )}

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-900">
          <Paperclip className="h-4 w-4 text-zinc-400" /> Pièces justificatives
        </h2>
        {d.attachments.length === 0 ? (
          <Notice tone="amber" icon={FileWarning}>
            Aucune facture ni reçu joint. Vous pouvez rejeter en demandant la pièce.
          </Notice>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {d.attachments.map((a) => (
              <AttachmentPreview key={a.id} requestId={d.id} attachment={a} />
            ))}
          </ul>
        )}
      </section>

      {d.status === 'SUBMITTED' && !decidable && !done && (
        <Notice tone="zinc">
          Cette demande n’est pas à votre niveau de décision, ou vous y êtes lié (créateur, demandeur ou bénéficiaire).
        </Notice>
      )}

      {decidable && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.15)] backdrop-blur">
          <div className="mx-auto max-w-2xl">
            <DecisionButtons request={d} size="lg" onDone={setDone} />
          </div>
        </div>
      )}
    </div>
  )
}
