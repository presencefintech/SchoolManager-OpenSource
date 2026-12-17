'use client'

import { AlertTriangle, Loader2, UserRoundSearch } from 'lucide-react'
import type { PhoneConflict } from '@/lib/admin/guardians/guardian-errors'
import type { GuardianConflictResolution } from '@/lib/admin/api/students.api'
import { formatPhone } from '@/lib/admin/families/family-anomalies'
import { ProfileModal } from '../profile-ui'
import { GUARDIAN_BTN_PRIMARY, GUARDIAN_BTN_SECONDARY } from './guardian-ui'

type Props = {
  conflict: PhoneConflict
  /** Nom saisi par l'utilisateur. */
  typedName: string
  pending?: GuardianConflictResolution | null
  onResolve: (resolution: GuardianConflictResolution) => void
  onCancel: () => void
}

/** « Ce numéro appartient déjà à un parent » : relier au parent existant ou créer un parent séparé. */
export function GuardianConflictDialog({ conflict, typedName, pending, onResolve, onCancel }: Props) {
  const owner = `${conflict.existingParent.firstName} ${conflict.existingParent.lastName}`.trim()
  return (
    <ProfileModal
      icon={UserRoundSearch}
      tone="amber"
      title="Ce numéro appartient déjà à un parent"
      subtitle="Vérifiez avant de continuer : un même numéro reçoit les mêmes SMS."
      onClose={onCancel}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className={GUARDIAN_BTN_SECONDARY}
            disabled={pending != null}
            onClick={() => onResolve('create_separate_parent')}
          >
            {pending === 'create_separate_parent' && <Loader2 size={13} className="animate-spin" />}
            Non, c’est un autre parent
          </button>
          <button
            type="button"
            className={GUARDIAN_BTN_PRIMARY}
            disabled={pending != null}
            onClick={() => onResolve('link_existing')}
          >
            {pending === 'link_existing' && <Loader2 size={13} className="animate-spin" />}
            Oui, relier à {owner}
          </button>
        </div>
      }
    >
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <p className="flex items-start gap-2">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
          <span>
            <b>{owner}</b> utilise déjà le <b>{formatPhone(conflict.existingParent.phone)}</b>.
            {conflict.linkedStudents.length > 0 && ' Il est parent de :'}
          </span>
        </p>
        {conflict.linkedStudents.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5 pl-6">
            {conflict.linkedStudents.map((s) => (
              <li key={s.id} className="rounded-lg bg-white/80 px-2 py-1 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
                {s.name}
                {s.className && <span className="ml-1 font-normal text-amber-700">· {s.className}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-4 text-sm text-zinc-700">
        Vous avez saisi <b>{typedName || '—'}</b>. Est-ce la même personne ?
      </p>
      <p className="mt-1 text-xs text-zinc-500">
        « Oui » relie cet élève à {owner} sans modifier sa fiche. « Non » crée un parent distinct avec ce numéro.
      </p>
    </ProfileModal>
  )
}
