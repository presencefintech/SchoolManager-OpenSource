'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HeartPulse, Loader2, Plus } from 'lucide-react'
import {
  infirmaryApi,
  INFIRMARY_OUTCOMES,
  type InfirmaryOutcome,
} from '@/lib/admin/api/infirmary.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { cn } from '@/lib/utils'
import {
  PROFILE_BTN_PRIMARY, PROFILE_BTN_SECONDARY, PROFILE_INPUT, PROFILE_LABEL, ProfileCard, ProfileEmpty,
} from './profile-ui'

const OUTCOME_TONE: Record<InfirmaryOutcome, string> = {
  REST: 'bg-sky-50 text-sky-700',
  OBSERVED: 'bg-amber-50 text-amber-700',
  MEDICATED: 'bg-emerald-50 text-emerald-700',
  SENT_HOME: 'bg-orange-50 text-orange-700',
  REFERRED: 'bg-red-50 text-red-700',
}

function formatArrivedAt(iso: string) {
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function StudentInfirmaryPanel({ studentId }: { studentId: number }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const queryKey = ['admin', 'infirmary', studentId] as const
  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => infirmaryApi.list(studentId),
    enabled: Number.isInteger(studentId) && studentId > 0,
  })

  const [showForm, setShowForm] = useState(false)
  const [complaint, setComplaint] = useState('')
  const [outcome, setOutcome] = useState<InfirmaryOutcome>('REST')
  const [notes, setNotes] = useState('')

  const createMutation = useMutation({
    mutationFn: () =>
      infirmaryApi.create(studentId, {
        complaint: complaint.trim(),
        outcome,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Passage consigné — le parent est prévenu')
      void queryClient.invalidateQueries({ queryKey })
      setComplaint('')
      setNotes('')
      setOutcome('REST')
      setShowForm(false)
    },
    onError: (err) => toast.error('Enregistrement impossible', getApiErrorMessage(err)),
  })

  const visits = data?.items ?? []

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (complaint.trim().length < 2) {
      toast.error('Décrivez le motif du passage')
      return
    }
    createMutation.mutate()
  }

  return (
    <ProfileCard
      icon={HeartPulse}
      tone="red"
      title="Infirmerie"
      subtitle="Chaque passage est notifié au parent"
      action={
        !showForm && (
          <button type="button" onClick={() => setShowForm(true)} className={PROFILE_BTN_PRIMARY}>
            <Plus className="h-3.5 w-3.5" />
            Nouveau passage
          </button>
        )
      }
    >
      {showForm && (
        <form onSubmit={submit} className="mb-5 space-y-4 rounded-xl border border-rose-100 bg-rose-50/40 p-4">
          <label className="block">
            <span className={PROFILE_LABEL}>Motif</span>
            <input
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              maxLength={500}
              placeholder="Ex. maux de tête, chute à la récréation…"
              className={PROFILE_INPUT}
              autoFocus
            />
          </label>
          <div>
            <span className={PROFILE_LABEL}>Suite donnée</span>
            <div className="flex flex-wrap gap-1.5">
              {INFIRMARY_OUTCOMES.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setOutcome(o.value)}
                  aria-pressed={outcome === o.value}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors',
                    outcome === o.value
                      ? 'bg-zinc-900 text-white ring-zinc-900'
                      : 'bg-white text-zinc-600 ring-zinc-200 hover:ring-zinc-300',
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className={PROFILE_LABEL}>Notes (facultatif)</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              rows={2}
              className={PROFILE_INPUT}
            />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className={PROFILE_BTN_SECONDARY}>
              Annuler
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
            >
              {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Consigner et prévenir le parent
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-zinc-100" />)}
        </div>
      ) : visits.length === 0 ? (
        <ProfileEmpty icon={HeartPulse} message="Aucun passage à l’infirmerie" hint="Les passages consignés ici sont envoyés au parent." />
      ) : (
        <ol className="space-y-2">
          {visits.map((v) => (
            <li key={v.id} className="flex items-start gap-3 rounded-xl border border-zinc-200/70 px-4 py-3">
              <div className="w-12 shrink-0 rounded-lg bg-zinc-50 py-1 text-center ring-1 ring-zinc-100">
                <p className="text-[10px] font-semibold uppercase text-zinc-400">
                  {new Date(v.arrivedAt).toLocaleDateString('fr-FR', { month: 'short' })}
                </p>
                <p className="text-base font-bold leading-tight text-zinc-900 tabular-nums">
                  {new Date(v.arrivedAt).toLocaleDateString('fr-FR', { day: '2-digit' })}
                </p>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-zinc-900">{v.complaint}</p>
                  <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ring-black/5', OUTCOME_TONE[v.outcome])}>
                    {v.outcomeLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {formatArrivedAt(v.arrivedAt)}
                  {v.recordedBy ? ` · ${v.recordedBy}` : ''}
                  {v.className ? ` · ${v.className}` : ''}
                </p>
                {v.notes && <p className="mt-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-600">{v.notes}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </ProfileCard>
  )
}
