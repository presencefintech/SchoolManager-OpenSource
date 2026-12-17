'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Ban, Check, Landmark, Loader2, Send, Vault, Wallet, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import type { DisbursementDTO, PaymentSource } from '@/lib/finance/disbursements/types'
import {
  useApproveDisbursement,
  useCancelDisbursement,
  usePayDisbursement,
  useRejectDisbursement,
  useSubmitDisbursement,
} from '@/lib/hooks/use-disbursements'
import { DD_BTN_DANGER, DD_BTN_PRIMARY, DD_BTN_SECONDARY, DD_INPUT, Notice } from './ui'

/** Feuille du bas sur téléphone, fenêtre centrée sur ordinateur. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="w-full max-w-md rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
            initial={{ y: 40, opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-zinc-200 sm:hidden" />
            <div className="flex items-center justify-between px-5 pb-2 pt-4">
              <h3 className="text-base font-semibold text-zinc-900">{title}</h3>
              <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700" aria-label="Fermer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Approuver / Rejeter (motif obligatoire). Un double appui n'envoie qu'une décision. */
export function DecisionButtons({ request, onDone, size = 'md' }: { request: DisbursementDTO; onDone?: (msg: string) => void; size?: 'md' | 'lg' }) {
  const approve = useApproveDisbursement()
  const reject = useRejectDisbursement()
  const [sheet, setSheet] = useState<'approve' | 'reject' | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const busy = approve.isPending || reject.isPending

  async function confirm() {
    setError(null)
    try {
      if (sheet === 'approve') {
        await approve.mutateAsync({ id: request.id, note: note.trim() || undefined })
        onDone?.(`${request.number} approuvée.`)
      } else {
        if (!note.trim()) return setError('Le motif du rejet est obligatoire.')
        await reject.mutateAsync({ id: request.id, note: note.trim() })
        onDone?.(`${request.number} rejetée.`)
      }
      setSheet(null)
      setNote('')
    } catch (e) {
      setError(getApiErrorMessage(e))
    }
  }

  const big = size === 'lg' ? 'py-3.5 text-base' : ''
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className={cn(DD_BTN_DANGER, big)} onClick={() => setSheet('reject')} disabled={busy}>
          <X className="h-4 w-4" /> Rejeter
        </button>
        <button type="button" className={cn(DD_BTN_PRIMARY, big)} onClick={() => setSheet('approve')} disabled={busy}>
          <Check className="h-4 w-4" /> Approuver
        </button>
      </div>

      <Sheet open={sheet != null} title={sheet === 'approve' ? 'Approuver la demande' : 'Rejeter la demande'} onClose={() => !busy && setSheet(null)}>
        <div className="space-y-3">
          <div className="rounded-xl bg-zinc-50 px-4 py-3">
            <p className="text-xs text-zinc-500">{request.number}</p>
            <p className="text-lg font-bold tabular-nums text-zinc-900">{formatAmount(request.amount, request.currency)}</p>
            <p className="truncate text-sm text-zinc-600">
              {request.label} · {request.beneficiaryLabel}
            </p>
          </div>
          <label className="block text-xs font-medium text-zinc-600" htmlFor="dd-note">
            {sheet === 'reject' ? 'Motif du rejet (obligatoire)' : 'Commentaire (facultatif)'}
          </label>
          <textarea
            id="dd-note"
            rows={3}
            className={DD_INPUT}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder={sheet === 'reject' ? 'Ex. facture manquante, montant à revoir…' : ''}
            autoFocus
          />
          {error && <Notice tone="rose">{error}</Notice>}
          <button
            type="button"
            onClick={confirm}
            disabled={busy || (sheet === 'reject' && !note.trim())}
            className={cn(sheet === 'reject' ? 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50' : cn(DD_BTN_PRIMARY, 'w-full py-3'))}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : sheet === 'reject' ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            {sheet === 'reject' ? 'Confirmer le rejet' : 'Confirmer l’approbation'}
          </button>
        </div>
      </Sheet>
    </>
  )
}

/** Payer une demande approuvée : depuis la caisse ouverte ou la trésorerie (coffre). */
export function PayButton({ request, onDone }: { request: DisbursementDTO; onDone?: (msg: string) => void }) {
  const pay = usePayDisbursement()
  const [open, setOpen] = useState(false)
  const [source, setSource] = useState<PaymentSource>('CASH_SESSION')
  const [error, setError] = useState<string | null>(null)
  const deductions = request.advanceDeductions.reduce((s, x) => s + x.amount, 0)
  const net = Math.max(0, request.amount - deductions)

  async function confirm() {
    setError(null)
    try {
      const r = await pay.mutateAsync({ id: request.id, source })
      setOpen(false)
      onDone?.(`Paiement enregistré : ${formatAmount(r.netPaid, request.currency)} versés.`)
    } catch (e) {
      setError(getApiErrorMessage(e))
    }
  }

  return (
    <>
      <button type="button" className={cn(DD_BTN_PRIMARY, 'w-full')} onClick={() => setOpen(true)}>
        <Wallet className="h-4 w-4" /> Payer {formatAmount(net, request.currency)}
      </button>
      <Sheet open={open} title="Enregistrer le paiement" onClose={() => !pay.isPending && setOpen(false)}>
        <div className="space-y-3">
          <p className="text-sm text-zinc-600">D’où sort l’argent ?</p>
          {(
            [
              { id: 'CASH_SESSION', title: 'Ma caisse ouverte', text: 'L’argent sort de la caisse du jour.', icon: Vault },
              { id: 'TREASURY', title: 'Trésorerie (coffre)', text: 'L’argent sort du coffre de l’école.', icon: Landmark },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSource(s.id)}
              aria-pressed={source === s.id}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition',
                source === s.id ? 'border-emerald-500 bg-emerald-50/60 ring-4 ring-emerald-500/10' : 'border-zinc-200 hover:bg-zinc-50',
              )}
            >
              <s.icon className={cn('h-5 w-5', source === s.id ? 'text-emerald-600' : 'text-zinc-400')} aria-hidden />
              <span>
                <span className="block text-sm font-semibold text-zinc-900">{s.title}</span>
                <span className="block text-xs text-zinc-500">{s.text}</span>
              </span>
            </button>
          ))}
          <div className="rounded-xl bg-zinc-50 px-4 py-3 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>Montant approuvé</span>
              <span className="tabular-nums">{formatAmount(request.amount, request.currency)}</span>
            </div>
            {deductions > 0 && (
              <div className="flex justify-between text-zinc-600">
                <span>Retenue sur avance</span>
                <span className="tabular-nums">− {formatAmount(deductions, request.currency)}</span>
              </div>
            )}
            <div className="mt-1 flex justify-between border-t border-zinc-200 pt-1 font-semibold text-zinc-900">
              <span>À verser</span>
              <span className="tabular-nums">{formatAmount(net, request.currency)}</span>
            </div>
          </div>
          {error && <Notice tone="rose">{error}</Notice>}
          <button type="button" onClick={confirm} disabled={pay.isPending} className={cn(DD_BTN_PRIMARY, 'w-full py-3')}>
            {pay.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Confirmer le paiement
          </button>
          <p className="text-center text-xs text-zinc-400">La dépense est enregistrée automatiquement dans le journal.</p>
        </div>
      </Sheet>
    </>
  )
}

export function SubmitButton({ request, onDone }: { request: DisbursementDTO; onDone?: (msg: string) => void }) {
  const submit = useSubmitDisbursement()
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="space-y-2">
      <button
        type="button"
        className={cn(DD_BTN_PRIMARY, 'w-full')}
        disabled={submit.isPending}
        onClick={async () => {
          setError(null)
          try {
            await submit.mutateAsync(request.id)
            onDone?.('Demande soumise pour approbation.')
          } catch (e) {
            setError(getApiErrorMessage(e))
          }
        }}
      >
        {submit.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Soumettre pour approbation
      </button>
      {request.withoutReceipt && <p className="text-center text-xs text-amber-700">Sans pièce justificative, l’approbateur verra « sans justificatif ».</p>}
      {error && <Notice tone="rose">{error}</Notice>}
    </div>
  )
}

export function CancelButton({ request, onDone }: { request: DisbursementDTO; onDone?: (msg: string) => void }) {
  const cancel = useCancelDisbursement()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <>
      <button type="button" className={cn(DD_BTN_SECONDARY, 'w-full')} onClick={() => setOpen(true)}>
        <Ban className="h-4 w-4" /> Annuler la demande
      </button>
      <Sheet open={open} title="Annuler la demande" onClose={() => !cancel.isPending && setOpen(false)}>
        <div className="space-y-3">
          <p className="text-sm text-zinc-600">La demande reste visible dans l’historique avec le motif.</p>
          <textarea rows={3} className={DD_INPUT} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Motif de l’annulation" maxLength={500} autoFocus />
          {error && <Notice tone="rose">{error}</Notice>}
          <button
            type="button"
            disabled={cancel.isPending || !note.trim()}
            onClick={async () => {
              setError(null)
              try {
                await cancel.mutateAsync({ id: request.id, note: note.trim() })
                setOpen(false)
                onDone?.('Demande annulée.')
              } catch (e) {
                setError(getApiErrorMessage(e))
              }
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {cancel.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Confirmer l’annulation
          </button>
        </div>
      </Sheet>
    </>
  )
}
