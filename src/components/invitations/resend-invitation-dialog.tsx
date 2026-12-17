'use client'

import { useEffect, useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { buildResendContact, type ResendContact } from '@/lib/invitations/staff-invitation.utils'

export interface ResendInvitationDialogProps {
  /** Invitation à renvoyer ; null = fenêtre fermée. */
  invitation: { email?: string | null; name?: string | null } | null
  loading?: boolean
  /** Message d'erreur du serveur (téléphone manquant, e-mail déjà utilisé…). */
  error?: string | null
  onConfirm: (contact: ResendContact) => void
  onCancel: () => void
}

/**
 * Renvoi d'une invitation : nouveau lien (72 h) et nouveau code SMS.
 * Permet de corriger l'e-mail ou le téléphone en cas de faute de frappe.
 */
export function ResendInvitationDialog({
  invitation,
  loading,
  error,
  onConfirm,
  onCancel,
}: ResendInvitationDialogProps) {
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')

  useEffect(() => {
    setEmail(invitation?.email ?? '')
    setPhone('')
  }, [invitation])

  if (!invitation) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resend-invitation-title"
    >
      <form
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          onConfirm(buildResendContact({ currentEmail: invitation.email, email, phone }))
        }}
      >
        <h3 id="resend-invitation-title" className="text-base font-semibold text-zinc-900">
          Renvoyer l&apos;invitation{invitation.name ? ` — ${invitation.name}` : ''}
        </h3>
        <p className="text-xs leading-relaxed text-zinc-500">
          Un nouveau lien (valable 72 h) et un nouveau code SMS seront envoyés. L&apos;ancien lien
          ne fonctionnera plus. Corrigez l&apos;e-mail ou le téléphone si l&apos;invitation
          n&apos;est jamais arrivée.
        </p>
        <label className="block text-xs text-zinc-600">
          E-mail
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs text-zinc-600">
          Téléphone (facultatif)
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Laisser vide pour garder le numéro enregistré"
            className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
          />
        </label>
        {error ? (
          <p className="text-xs text-red-600" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl border border-zinc-200 px-3 py-2 text-sm"
          >
            Fermer
          </button>
          <button
            type="submit"
            disabled={loading || !email.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Renvoyer
          </button>
        </div>
      </form>
    </div>
  )
}
