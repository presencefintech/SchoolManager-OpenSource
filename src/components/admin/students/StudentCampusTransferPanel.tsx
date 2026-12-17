'use client'

import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Building2, Loader2 } from 'lucide-react'
import { networkApi } from '@/lib/network/network.api'
import { adminNetworkApi } from '@/lib/admin/network.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { useAuth } from '@/providers/auth-provider'
import type { UserRole } from '@/types/auth'
import { cn } from '@/lib/utils'
import { PROFILE_BTN_SECONDARY, PROFILE_INPUT, PROFILE_LABEL, ProfileCard, ProfileNotice } from './profile-ui'

type Props = {
  studentId: number
  currentSchoolId?: number | null
  currentSchoolName?: string | null
}

function canTransferCampus(role?: UserRole | null): boolean {
  return (
    role === 'ADMIN' ||
    role === 'SUPER_ADMIN' ||
    role === 'PROMOTER' ||
    role === 'SUPER_ADMIN_NETWORK'
  )
}

export function StudentCampusTransferPanel({
  studentId,
  currentSchoolId,
  currentSchoolName,
}: Props) {
  const toast = useToast()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const canWrite = canTransferCampus(user?.role)

  const { data: mySchools } = useQuery({
    queryKey: ['admin', 'network', 'my-schools'],
    queryFn: () => adminNetworkApi.getMySchools(),
    enabled: canWrite,
    staleTime: 60_000,
  })

  const campuses = useMemo(
    () =>
      (mySchools?.schools ?? []).filter(
        (s) => s.active && s.id !== currentSchoolId,
      ),
    [mySchools?.schools, currentSchoolId],
  )

  const [targetSchoolId, setTargetSchoolId] = useState<number | ''>('')
  const [targetClassId, setTargetClassId] = useState<number | ''>('')
  const [reason, setReason] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const { data: campusClasses, isFetching: loadingClasses } = useQuery({
    queryKey: ['network', 'campus-classes', targetSchoolId, mySchools?.networkId],
    queryFn: () =>
      networkApi.listCampusClasses(Number(targetSchoolId), mySchools?.networkId ?? undefined),
    enabled: canWrite && targetSchoolId !== '',
    staleTime: 30_000,
  })

  useEffect(() => {
    setTargetClassId('')
  }, [targetSchoolId])

  const mutation = useMutation({
    mutationFn: () => {
      const idempotencyKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? `transfer-${crypto.randomUUID()}`
          : `transfer-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      return networkApi.transferStudent(studentId, {
        targetSchoolId: Number(targetSchoolId),
        targetClassId: Number(targetClassId),
        reason: reason.trim() || undefined,
        idempotencyKey,
      })
    },
    onSuccess: async (res) => {
      const feeNote = res.data.feeRemap
        ? ` · Barème : solde ${res.data.feeRemap.previous.feesBalance} → ${res.data.feeRemap.next.feesBalance}`
        : ''
      toast.success(
        res.data.replayed
          ? 'Transfert déjà enregistré'
          : 'Transfert inter-établissements effectué',
        `${res.data.sourceSchoolName} → ${res.data.targetSchoolName} · ${res.data.targetClassName}${feeNote}`,
      )
      setConfirmOpen(false)
      setTargetSchoolId('')
      setTargetClassId('')
      setReason('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'students', studentId] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'enrollments', studentId] }),
      ])
    },
    onError: (err) => toast.error('Transfert impossible', getApiErrorMessage(err)),
  })

  if (!canWrite) return null
  if (!mySchools?.isNetworkPromoter && (mySchools?.schools.length ?? 0) < 2) {
    return null
  }
  if (campuses.length === 0) return null

  const targetSchool = campuses.find((c) => c.id === targetSchoolId)
  return (
    <ProfileCard
      icon={Building2}
      tone="sky"
      title="Transférer vers un autre établissement"
      subtitle={
        <>
          Établissement actuel :{' '}
          <span className="font-medium text-zinc-700">
            {currentSchoolName?.trim() || (currentSchoolId ? `#${currentSchoolId}` : '—')}
          </span>
          {mySchools?.networkName ? <span className="text-zinc-400"> · {mySchools.networkName}</span> : null}
        </>
      }
    >
      <div className="space-y-4">
        <ProfileNotice tone="amber" icon={AlertTriangle}>
          Transfert définitif : inscription d’origine archivée, dossier déplacé. Les reçus historiques restent
          inchangés. L’ajustement du barème d’études est appliqué automatiquement à l’établissement d’accueil.
        </ProfileNotice>

        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className={PROFILE_LABEL}>Établissement d’accueil</span>
            <select
              value={targetSchoolId === '' ? '' : String(targetSchoolId)}
              onChange={(e) =>
                setTargetSchoolId(e.target.value ? Number(e.target.value) : '')
              }
              className={PROFILE_INPUT}
            >
              <option value="">Sélectionner…</option>
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={PROFILE_LABEL}>Classe d’accueil</span>
            <select
              value={targetClassId === '' ? '' : String(targetClassId)}
              onChange={(e) =>
                setTargetClassId(e.target.value ? Number(e.target.value) : '')
              }
              disabled={targetSchoolId === '' || loadingClasses}
              className={PROFILE_INPUT}
            >
              <option value="">
                {loadingClasses ? 'Chargement…' : 'Sélectionner…'}
              </option>
              {(campusClasses?.classes ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2">
            <span className={PROFILE_LABEL}>Motif (facultatif)</span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex. déménagement de la famille"
              className={PROFILE_INPUT}
            />
          </label>
        </div>

        {!confirmOpen ? (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={targetSchoolId === '' || targetClassId === '' || mutation.isPending}
              onClick={() => setConfirmOpen(true)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm',
                'bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50',
              )}
            >
              <Building2 size={13} />
              Transférer vers un autre établissement
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-3">
            <p className="text-sm text-rose-900">
              Confirmer le transfert définitif vers{' '}
              <strong>{targetSchool?.name ?? 'l’établissement'}</strong> ?
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={mutation.isPending}
                onClick={() => setConfirmOpen(false)}
                className={PROFILE_BTN_SECONDARY}
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
              >
                {mutation.isPending ? <Loader2 size={12} className="animate-spin" /> : null}
                Confirmer le transfert
              </button>
            </div>
          </div>
        )}
      </div>
    </ProfileCard>
  )
}
