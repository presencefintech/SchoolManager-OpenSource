'use client'

import { useEffect, useState } from 'react'
import { FolderOpen, ShieldCheck } from 'lucide-react'
import { FinanceStudentSearchField } from '@/components/finance/student-search-field'
import { useGrantPromiseWaiver } from '@/lib/finance/hooks/use-payment-promises'
import { REASON_MIN_LENGTH, WAIVER_MAX_DAYS, promiseErrorMessage } from '@/lib/finance/payment-promises'
import type { PaymentPromiseWaiver } from '@/types/finance'
import { PromiseModal, fieldHint, fieldInput, fieldLabel } from './promise-modal'

const VALIDITY_CHOICES = [3, 7, 14, 30]

/**
 * Dérogation du Gérant : autorise UNE promesse de plus depuis l'app parent,
 * malgré la limite de promesses non tenues.
 */
export function WaiverDialog({
  open,
  family,
  onClose,
  onGranted,
  onOpenFile,
}: {
  open: boolean
  /** Famille ciblée depuis une ligne ; sinon le Gérant choisit un élève. */
  family: { studentId: number; label: string } | null
  onClose: () => void
  onGranted: (waiver: PaymentPromiseWaiver) => void
  /** Ouvre le dossier famille de l'élève choisi, pour décider en connaissance de cause. */
  onOpenFile?: (studentId: number) => void
}) {
  const grant = useGrantPromiseWaiver()
  const [studentId, setStudentId] = useState(0)
  const [validDays, setValidDays] = useState(7)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setStudentId(family?.studentId ?? 0)
    setValidDays(7)
    setReason('')
    setError(null)
    grant.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, family])

  const reasonOk = reason.trim().length >= REASON_MIN_LENGTH

  async function submit() {
    setError(null)
    try {
      const waiver = await grant.mutateAsync({ studentId, reason: reason.trim(), validDays })
      onGranted(waiver)
    } catch (e) {
      setError(promiseErrorMessage(e))
    }
  }

  return (
    <PromiseModal
      open={open}
      tone="violet"
      title="Accorder une dérogation"
      subtitle="Autorise une promesse de plus depuis l’app parent, malgré trop de promesses non tenues."
      icon={ShieldCheck}
      error={error}
      submitLabel="Accorder la dérogation"
      submitting={grant.isPending}
      submitDisabled={studentId <= 0 || !reasonOk}
      onSubmit={submit}
      onClose={onClose}
    >
      {family ? (
        <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5 text-sm">
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">Famille</p>
          <p className="font-medium text-zinc-800">{family.label}</p>
        </div>
      ) : (
        <FinanceStudentSearchField
          studentId={studentId}
          onSelect={(id) => setStudentId(id)}
          label="Élève de la famille"
          required
        />
      )}

      {onOpenFile && studentId > 0 && (
        <button
          type="button"
          onClick={() => onOpenFile(studentId)}
          className="flex w-full items-center gap-2 rounded-xl border border-violet-100 bg-violet-50/60 px-3 py-2.5 text-left text-sm text-violet-800 hover:bg-violet-50"
        >
          <FolderOpen size={16} className="shrink-0" />
          <span>
            <span className="font-medium">Voir le dossier avant de décider</span>
            <span className="block text-xs text-violet-700/80">Dettes, promesses, dérogations passées, paiements et relances.</span>
          </span>
        </button>
      )}

      <div>
        <span className={fieldLabel}>Valable pendant</span>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Durée de validité">
          {VALIDITY_CHOICES.map((days) => (
            <button
              key={days}
              type="button"
              role="radio"
              aria-checked={validDays === days}
              onClick={() => setValidDays(days)}
              className={
                validDays === days
                  ? 'rounded-xl border border-violet-300 bg-violet-50 px-2 py-2 text-sm font-semibold text-violet-700'
                  : 'rounded-xl border border-zinc-200 px-2 py-2 text-sm text-zinc-600 hover:bg-zinc-50'
              }
            >
              {days} j
            </button>
          ))}
        </div>
        <p className={fieldHint}>
          Au-delà, la dérogation expire si le parent ne l’a pas utilisée ({WAIVER_MAX_DAYS} jours au plus).
        </p>
      </div>

      <div>
        <label htmlFor="waiver-reason" className={fieldLabel}>
          Motif
        </label>
        <textarea
          id="waiver-reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ex. parent reçu au bureau, situation expliquée, s’engage pour la fin du mois"
          className={`${fieldInput} resize-none focus:ring-violet-400/40`}
        />
        <p className={fieldHint}>
          {reasonOk ? 'Le motif est conservé dans le journal d’audit.' : `${REASON_MIN_LENGTH} caractères au moins.`}
        </p>
      </div>
    </PromiseModal>
  )
}
