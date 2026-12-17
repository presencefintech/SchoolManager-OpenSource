'use client'

import { useState } from 'react'
import { Loader2, PhoneCall } from 'lucide-react'
import type { StudentGuardian } from '@/lib/admin/api/students.api'
import { formatPhone } from '@/lib/admin/families/family-anomalies'
import { ProfileModal } from '../profile-ui'
import { GUARDIAN_BTN_PRIMARY, GUARDIAN_BTN_SECONDARY, GUARDIAN_INPUT, GUARDIAN_LABEL } from './guardian-ui'

type Props = {
  guardian: StudentGuardian
  pending: boolean
  onSubmit: (values: { phone: string; firstName: string; lastName: string }) => void
  onCancel: () => void
}

/** Nouveau numéro pour cet élève seulement : le parent actuel et ses autres enfants ne changent pas. */
export function ChangePhoneDialog({ guardian, pending, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState({ phone: '', firstName: guardian.firstName, lastName: guardian.lastName })
  const others = guardian.otherChildren ?? []

  return (
    <ProfileModal
      icon={PhoneCall}
      title="Changer de numéro pour cet élève"
      subtitle={`Parent actuel : ${guardian.firstName} ${guardian.lastName} · ${formatPhone(guardian.phone)}`}
      onClose={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={GUARDIAN_BTN_SECONDARY} onClick={onCancel}>Annuler</button>
          <button
            type="button"
            className={GUARDIAN_BTN_PRIMARY}
            disabled={pending || values.phone.trim().length < 9}
            onClick={() => onSubmit({ phone: values.phone.trim(), firstName: values.firstName.trim(), lastName: values.lastName.trim() })}
          >
            {pending && <Loader2 size={13} className="animate-spin" />}
            Enregistrer le nouveau numéro
          </button>
        </div>
      }
    >
      {others.length > 0 && (
        <p className="mb-4 rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-600 ring-1 ring-zinc-100">
          Les autres enfants de ce parent ({others.map((c) => c.name).join(', ')}) gardent l’ancien numéro.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={GUARDIAN_LABEL}>Nouveau téléphone</span>
          <input
            autoFocus
            className={GUARDIAN_INPUT}
            inputMode="tel"
            placeholder="099 512 0980"
            value={values.phone}
            onChange={(e) => setValues((v) => ({ ...v, phone: e.target.value }))}
          />
        </label>
        <label>
          <span className={GUARDIAN_LABEL}>Prénom</span>
          <input className={GUARDIAN_INPUT} value={values.firstName} onChange={(e) => setValues((v) => ({ ...v, firstName: e.target.value }))} />
        </label>
        <label>
          <span className={GUARDIAN_LABEL}>Nom</span>
          <input className={GUARDIAN_INPUT} value={values.lastName} onChange={(e) => setValues((v) => ({ ...v, lastName: e.target.value }))} />
        </label>
      </div>
    </ProfileModal>
  )
}
