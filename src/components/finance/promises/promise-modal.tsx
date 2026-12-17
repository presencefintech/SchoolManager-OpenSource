'use client'

import { useEffect, type ReactNode } from 'react'
import { Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Fenêtre modale commune aux formulaires promesse et dérogation. */
export function PromiseModal({
  open,
  title,
  subtitle,
  icon: Icon,
  children,
  error,
  submitLabel,
  submitting,
  submitDisabled,
  tone = 'default',
  onSubmit,
  onClose,
}: {
  open: boolean
  title: string
  subtitle?: string
  icon: React.ElementType
  children: ReactNode
  error?: string | null
  submitLabel: string
  submitting?: boolean
  submitDisabled?: boolean
  tone?: 'default' | 'violet'
  onSubmit: () => void
  onClose: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, submitting, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose()
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="promise-modal-title"
        onSubmit={(e) => {
          e.preventDefault()
          if (!submitting && !submitDisabled) onSubmit()
        }}
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start gap-3 border-b border-zinc-100 px-5 py-4">
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1',
              tone === 'violet' ? 'bg-violet-50 text-violet-700 ring-violet-100' : 'bg-emerald-50 text-emerald-700 ring-emerald-100',
            )}
          >
            <Icon size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="promise-modal-title" className="text-base font-semibold text-zinc-900">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-50 hover:text-zinc-600 disabled:opacity-50"
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {children}
          {error && (
            <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-zinc-100 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={submitting || submitDisabled}
            className={cn(
              'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50',
              tone === 'violet' ? 'bg-violet-600 hover:bg-violet-700' : 'bg-emerald-600 hover:bg-emerald-700',
            )}
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  )
}

export const fieldLabel = 'mb-1 block text-xs font-medium text-zinc-600'
export const fieldInput =
  'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-400/40'
export const fieldHint = 'mt-1 text-[11px] text-zinc-400'
