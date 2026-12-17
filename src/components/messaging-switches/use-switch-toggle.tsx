'use client'

import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, ShieldAlert, X } from 'lucide-react'
import { getApiErrorMessage } from '@/lib/api/client'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CHANNELS, confirmationFor, toggleBody, type Confirmation } from '@/lib/messaging-switches/grid-model'
import type { SwitchCell, SwitchGrid, SwitchToggleBody } from '@/lib/messaging-switches/types'
import { cellKey } from './SwitchMatrix'

type Feedback = { kind: 'success' | 'error'; message: string } | null

/**
 * Gère un clic sur une case : confirmation si la coupure est lourde, envoi, attente
 * par case, message de résultat (le message du serveur est affiché tel quel en cas de refus).
 */
export function useSwitchToggle(send: (body: SwitchToggleBody) => Promise<unknown>, onDone: () => Promise<unknown> | void) {
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [confirm, setConfirm] = useState<{ grid: SwitchGrid; cell: SwitchCell; text: Confirmation } | null>(null)

  const run = useCallback(
    async (grid: SwitchGrid, cell: SwitchCell) => {
      const key = cellKey(cell)
      const body = toggleBody(grid, cell)
      setPending((p) => new Set(p).add(key))
      setFeedback(null)
      try {
        await send(body)
        await onDone()
        const channel = CHANNELS.find((c) => c.code === cell.channel)!.label
        const what = cell.purpose === 'ALL' ? `${channel} : tout le canal` : `${channel} : ${grid.purposes.find((p) => p.code === cell.purpose)?.label ?? cell.purpose}`
        setFeedback({ kind: 'success', message: `${what} — ${body.enabled ? 'rallumé' : 'coupé'}.` })
      } catch (err) {
        setFeedback({ kind: 'error', message: getApiErrorMessage(err) })
      } finally {
        setPending((p) => {
          const next = new Set(p)
          next.delete(key)
          return next
        })
      }
    },
    [send, onDone],
  )

  const toggle = useCallback(
    (grid: SwitchGrid, cell: SwitchCell) => {
      const text = confirmationFor(grid, cell)
      if (text) setConfirm({ grid, cell, text })
      else void run(grid, cell)
    },
    [run],
  )

  const dialog = (
    <ConfirmDialog
      open={!!confirm}
      variant="danger"
      title={confirm?.text.title ?? ''}
      description={confirm?.text.description ?? ''}
      impact={confirm?.text.impact}
      confirmLabel={confirm?.text.confirmLabel}
      onCancel={() => setConfirm(null)}
      onConfirm={() => {
        if (confirm) void run(confirm.grid, confirm.cell)
        setConfirm(null)
      }}
    />
  )

  const clearFeedback = useCallback(() => setFeedback(null), [])
  return { pending, toggle, feedback, clearFeedback, dialog }
}

/** Bandeau flottant de résultat (succès : disparaît seul ; erreur : reste jusqu'à fermeture). */
export function SwitchFeedbackToast({ feedback, onClose }: { feedback: Feedback; onClose: () => void }) {
  useEffect(() => {
    if (feedback?.kind !== 'success') return
    const t = window.setTimeout(onClose, 3500)
    return () => window.clearTimeout(t)
  }, [feedback, onClose])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[90] flex justify-center px-4">
      <AnimatePresence>
        {feedback && (
          <motion.div
            key={feedback.message}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={
              'pointer-events-auto flex max-w-xl items-start gap-3 rounded-2xl px-4 py-3 text-sm shadow-xl ring-1 backdrop-blur ' +
              (feedback.kind === 'error' ? 'bg-rose-50/95 text-rose-800 ring-rose-200' : 'bg-zinc-900/95 text-white ring-black/10')
            }
          >
            {feedback.kind === 'error' ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
            )}
            <span className="font-medium">{feedback.message}</span>
            <button type="button" onClick={onClose} className="-mr-1 ml-2 rounded-md p-0.5 opacity-60 hover:opacity-100" aria-label="Fermer">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
