'use client'

import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, ArrowRightLeft, Loader2 } from 'lucide-react'
import { studentsApi } from '@/lib/admin/api/students.api'
import { useClasses } from '@/lib/hooks/admin/classes'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { useAuth } from '@/providers/auth-provider'
import { hasWebRole, type UserRole } from '@/types/auth'
import { cn } from '@/lib/utils'
import { PROFILE_INPUT, PROFILE_LABEL, ProfileCard } from './profile-ui'

type Props = {
  studentId: number
  currentClassId?: number | null
  currentClassName?: string | null
}

function canTransfer(role?: UserRole | null): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN' || hasWebRole(role, 'DIRECTOR')
}

export function StudentClassTransferPanel({
  studentId,
  currentClassId,
  currentClassName,
}: Props) {
  const toast = useToast()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const canWrite = canTransfer(user?.role)
  const { data: classesData } = useClasses({ isActive: true })
  const classes = useMemo(
    () => (classesData ?? []).filter((c) => c.id !== currentClassId),
    [classesData, currentClassId],
  )

  const [targetClassId, setTargetClassId] = useState<number | ''>('')
  const [mode, setMode] = useState<'TRANSFER' | 'CORRECTION'>('TRANSFER')
  const [reason, setReason] = useState('')

  const mutation = useMutation({
    mutationFn: () =>
      studentsApi.transferClass(studentId, {
        newClassId: Number(targetClassId),
        mode,
        reason: reason.trim() || undefined,
      }),
    onSuccess: async (res) => {
      toast.success(
        mode === 'CORRECTION' ? 'Classe corrigée' : 'Transfert effectué',
        res.message ?? 'Affectation mise à jour',
      )
      setTargetClassId('')
      setReason('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'students', studentId] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'enrollments', studentId] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] }),
      ])
    },
    onError: (err) => toast.error('Transfert impossible', getApiErrorMessage(err)),
  })

  const currentLabel = currentClassName?.trim() || (currentClassId ? `#${currentClassId}` : 'Non affecté')
  const targetLabel = classes.find((c) => c.id === targetClassId)
  return (
    <ProfileCard
      icon={ArrowRightLeft}
      tone="indigo"
      title="Changer de classe"
      subtitle="Transfert tracé ou correction d’une erreur d’inscription"
    >
      <div className="space-y-4">
        <div className="flex items-stretch gap-2">
          <div className="min-w-0 flex-1 rounded-xl bg-zinc-50 px-3.5 py-2.5 ring-1 ring-zinc-200/70">
            <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">Classe actuelle</p>
            <p className="truncate text-sm font-semibold text-zinc-900">{currentLabel}</p>
          </div>
          <span className="flex items-center text-zinc-300" aria-hidden>
            <ArrowRight size={18} />
          </span>
          <div
            className={cn(
              'min-w-0 flex-1 rounded-xl px-3.5 py-2.5',
              targetLabel ? 'bg-indigo-50 ring-1 ring-indigo-100' : 'border border-dashed border-zinc-300 bg-white',
            )}
          >
            <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">Nouvelle classe</p>
            <p className={cn('truncate text-sm font-semibold', targetLabel ? 'text-indigo-900' : 'italic font-normal text-zinc-400')}>
              {targetLabel ? (targetLabel.displayLabel ?? targetLabel.name) : 'À choisir'}
            </p>
          </div>
        </div>

        <div>
          <span className={PROFILE_LABEL}>Type d&apos;opération</span>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1" role="group">
            {([
              ['TRANSFER', 'Transfert', 'mouvement tracé'],
              ['CORRECTION', 'Correction', 'erreur d’inscription'],
            ] as const).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                disabled={!canWrite || mutation.isPending}
                onClick={() => setMode(value)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-left transition-colors disabled:opacity-60',
                  mode === value ? 'bg-white shadow-sm' : 'hover:bg-white/60',
                )}
              >
                <span className={cn('block text-xs font-semibold', mode === value ? 'text-zinc-900' : 'text-zinc-600')}>{label}</span>
                <span className="block text-[11px] text-zinc-500">{hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className={PROFILE_LABEL}>Classe cible</span>
            <select
              value={targetClassId === '' ? '' : String(targetClassId)}
              onChange={(e) =>
                setTargetClassId(e.target.value ? Number(e.target.value) : '')
              }
              disabled={!canWrite || mutation.isPending}
              className={PROFILE_INPUT}
            >
              <option value="">Choisir une classe…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayLabel ?? c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={PROFILE_LABEL}>Motif (facultatif)</span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                mode === 'CORRECTION'
                  ? 'Ex. erreur de saisie à l’inscription'
                  : 'Ex. réorientation en cours d’année'
              }
              disabled={!canWrite || mutation.isPending}
              className={PROFILE_INPUT}
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={!canWrite || !targetClassId || mutation.isPending}
            onClick={() => void mutation.mutateAsync()}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm',
              canWrite
                ? 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50'
                : 'bg-zinc-100 text-zinc-400 cursor-not-allowed shadow-none',
            )}
          >
            {mutation.isPending ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <ArrowRightLeft size={13} />
            )}
            {mode === 'CORRECTION' ? 'Corriger la classe' : 'Transférer'}
          </button>
        </div>
      </div>
    </ProfileCard>
  )
}
