'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarRange, ExternalLink, Lock, RefreshCw, Unlock } from 'lucide-react'
import { adminGradesApi } from '@/lib/admin/api/grades.api'
import { currentAcademicYear } from '@/components/admin/grades/grades-utils'
import { AcademicTermStatusBadge } from '@/components/admin/grades/academic-term-status-badge'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { cn } from '@/lib/utils'
import { SETTINGS_INPUT, SETTINGS_LABEL, SettingsCard } from './settings-ui'
import {
  TERM_LABELS,
  type AcademicTermStatus,
  type SchoolTerm,
} from '@/types/teacher-grades'

const TERMS = Object.keys(TERM_LABELS) as SchoolTerm[]

/**
 * Bloc paramètres : année scolaire courante + statut des trimestres (API notes).
 */
export function SchoolAcademicSettings() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [academicYear, setAcademicYear] = useState(currentAcademicYear())

  const periodsQuery = useQuery({
    queryKey: ['admin', 'grades', 'periods', academicYear, 'settings'],
    queryFn: () => adminGradesApi.listPeriods(academicYear),
  })

  const periodMap = useMemo(() => {
    const map = new Map<SchoolTerm, { status: AcademicTermStatus; reason?: string | null }>()
    for (const term of TERMS) map.set(term, { status: 'DRAFT' })
    for (const row of periodsQuery.data ?? []) {
      if (row.academicYear !== academicYear) continue
      map.set(row.term, { status: row.status, reason: row.reason })
    }
    return map
  }, [periodsQuery.data, academicYear])

  const mutation = useMutation({
    mutationFn: (input: { term: SchoolTerm; status: AcademicTermStatus }) =>
      adminGradesApi.setPeriodStatus({
        academicYear,
        term: input.term,
        status: input.status,
        reason: `Mise à jour depuis Paramètres école — ${TERM_LABELS[input.term]}`,
      }),
    onSuccess: async () => {
      toast.success('Période mise à jour')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'grades', 'periods'] })
    },
    onError: (err) => toast.error('Échec', getApiErrorMessage(err)),
  })

  return (
    <SettingsCard
      icon={CalendarRange}
      title="Année scolaire & trimestres"
      description="Définit l’année en cours et l’état des périodes (saisie des notes, bulletins)."
      bodyClassName="space-y-4"
      action={
        <Link
          href="/admin/grades/periods"
          className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"
        >
          Vue complète <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      }
    >

      <label className="block max-w-xs">
        <span className={SETTINGS_LABEL}>Année scolaire</span>
        <input
          value={academicYear}
          onChange={(e) => setAcademicYear(e.target.value)}
          placeholder="2025-2026"
          className={cn(SETTINGS_INPUT, 'font-mono tabular-nums')}
        />
      </label>

      <div className="flex items-center justify-between">
        <p className="text-xs text-zinc-400">
          {periodsQuery.isFetching ? 'Actualisation…' : `${TERMS.length} trimestres`}
        </p>
        <button
          type="button"
          onClick={() => void periodsQuery.refetch()}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
        >
          <RefreshCw size={12} className={periodsQuery.isFetching ? 'animate-spin' : ''} />
          Actualiser
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {TERMS.map((term) => {
          const row = periodMap.get(term)!
          const canLock = row.status !== 'LOCKED'
          const canReopen = row.status === 'LOCKED' || row.status === 'SUBMITTED'
          return (
            <div key={term} className="space-y-2 rounded-xl border border-zinc-200/70 bg-white p-3.5 shadow-sm transition-shadow hover:shadow">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-zinc-800">{TERM_LABELS[term]}</p>
                <AcademicTermStatusBadge status={row.status} />
              </div>
              {row.reason && (
                <p className="text-[11px] text-zinc-500 line-clamp-2">{row.reason}</p>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {canLock && (
                  <button
                    type="button"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ term, status: 'LOCKED' })}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Lock className="h-3.5 w-3.5" /> Verrouiller
                  </button>
                )}
                {canReopen && (
                  <button
                    type="button"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ term, status: 'DRAFT' })}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    <Unlock className="h-3.5 w-3.5" /> Rouvrir
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </SettingsCard>
  )
}
