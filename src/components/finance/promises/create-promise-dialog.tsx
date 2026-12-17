'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock } from 'lucide-react'
import { FinanceStudentSearchField } from '@/components/finance/student-search-field'
import { useCreatePaymentPromise } from '@/lib/finance/hooks/use-payment-promises'
import {
  DESK_PROMISE_MAX_DAYS,
  addDaysIso,
  formatIsoDay,
  parseUsdInput,
  promiseErrorMessage,
  todayIso,
} from '@/lib/finance/payment-promises'
import type { PaymentPromise } from '@/types/finance'
import { PromiseModal, fieldHint, fieldInput, fieldLabel } from './promise-modal'

function newKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** Saisie guichet : remplace la promesse active de la famille s'il y en a une (règle serveur). */
export function CreatePromiseDialog({
  open,
  activePromises,
  onClose,
  onCreated,
}: {
  open: boolean
  activePromises: PaymentPromise[]
  onClose: () => void
  onCreated: (promise: PaymentPromise) => void
}) {
  const create = useCreatePaymentPromise()
  const today = todayIso()
  const [studentId, setStudentId] = useState(0)
  const [date, setDate] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  // Une clé par ouverture : un double clic ou un renvoi après coupure ne crée qu'une promesse.
  const [idempotencyKey, setIdempotencyKey] = useState(newKey)

  useEffect(() => {
    if (!open) return
    setStudentId(0)
    setDate(addDaysIso(today, 7))
    setAmount('')
    setNote('')
    setError(null)
    setIdempotencyKey(newKey())
    create.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const replaced = useMemo(
    () => activePromises.find((p) => studentId > 0 && p.studentIds.includes(studentId)) ?? null,
    [activePromises, studentId],
  )

  const minDate = addDaysIso(today, 1)
  const maxDate = addDaysIso(today, DESK_PROMISE_MAX_DAYS)

  async function submit() {
    setError(null)
    const amountUsd = parseUsdInput(amount)
    if (Number.isNaN(amountUsd)) {
      setError('Montant invalide : saisissez un nombre positif, par exemple 25 ou 25,50.')
      return
    }
    if (!date || date < minDate || date > maxDate) {
      setError(`Choisissez une date entre le ${formatIsoDay(minDate)} et le ${formatIsoDay(maxDate)}.`)
      return
    }
    try {
      const promise = await create.mutateAsync({
        input: { studentId, promisedDate: date, amountUsd, note: note.trim() || null },
        idempotencyKey,
      })
      onCreated(promise)
    } catch (e) {
      setError(promiseErrorMessage(e))
    }
  }

  return (
    <PromiseModal
      open={open}
      title="Nouvelle promesse de paiement"
      subtitle="La famille ne reçoit plus de relance automatique jusqu’à la date promise."
      icon={CalendarClock}
      error={error}
      submitLabel="Enregistrer la promesse"
      submitting={create.isPending}
      submitDisabled={studentId <= 0 || !date}
      onSubmit={submit}
      onClose={onClose}
    >
      <FinanceStudentSearchField
        studentId={studentId}
        onSelect={(id) => setStudentId(id)}
        label="Élève (la promesse couvre toute sa famille)"
        required
      />

      {replaced && (
        <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <p>
            Cette famille a déjà une promesse active pour le <strong>{formatIsoDay(replaced.promisedDate)}</strong>. Elle sera
            remplacée par la nouvelle.
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="promise-date" className={fieldLabel}>
            Date promise
          </label>
          <input
            id="promise-date"
            type="date"
            required
            min={minDate}
            max={maxDate}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={fieldInput}
          />
          <p className={fieldHint}>De demain à {DESK_PROMISE_MAX_DAYS} jours.</p>
        </div>
        <div>
          <label htmlFor="promise-amount" className={fieldLabel}>
            Montant (USD, facultatif)
          </label>
          <input
            id="promise-amount"
            inputMode="decimal"
            placeholder="Tout le solde"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={fieldInput}
          />
          <p className={fieldHint}>Vide = tout le solde dû.</p>
        </div>
      </div>

      <div>
        <label htmlFor="promise-note" className={fieldLabel}>
          Note interne (facultatif)
        </label>
        <textarea
          id="promise-note"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ex. paiera après la paie du 25"
          className={`${fieldInput} resize-none`}
        />
      </div>
    </PromiseModal>
  )
}
