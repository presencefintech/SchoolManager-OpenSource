'use client'

import { useQuery } from '@tanstack/react-query'
import { Loader2, Wallet } from 'lucide-react'
import { financeRoleApi } from '@/lib/finance/api/finance.api'
import { cn } from '@/lib/utils'
import { PROFILE_CARD, ProfileCardHeader, ProfileEmpty, ProfileNotice } from './profile-ui'

type ObligationRow = {
  id: number
  categoryCode: string
  categoryName: string
  feeStructureId: number | null
  grossAmount: number
  discountAmount: number
  netAmount: number
  paidAmount: number
  remaining: number
  currency: string
  status: 'OPEN' | 'PARTIAL' | 'PAID' | string
}

const STATUS_META: Record<string, { label: string; pill: string; bar: string }> = {
  PAID: { label: 'Soldée', pill: 'bg-emerald-50 text-emerald-700 ring-emerald-100', bar: 'bg-emerald-500' },
  PARTIAL: { label: 'Partielle', pill: 'bg-amber-50 text-amber-800 ring-amber-100', bar: 'bg-amber-400' },
  OPEN: { label: 'À payer', pill: 'bg-red-50 text-red-700 ring-red-100', bar: 'bg-red-400' },
}

function fmt(n: number, currency = 'USD') {
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
}

export function StudentFeeObligationsPanel({
  studentId,
  sessionId,
  hideAmounts,
}: {
  studentId: number
  sessionId?: number
  hideAmounts?: boolean
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'student-obligations', studentId, sessionId ?? null],
    queryFn: () => financeRoleApi.listStudentObligations(studentId, sessionId),
    enabled: studentId > 0,
    staleTime: 30_000,
  })

  const obligations: ObligationRow[] = data?.obligations ?? []

  return (
    <div className={cn(PROFILE_CARD, 'overflow-hidden')}>
      <ProfileCardHeader
        icon={Wallet}
        tone="emerald"
        title="Obligations de l’année"
        subtitle="Ce que l’élève doit, frais par frais"
        action={isLoading ? <Loader2 size={14} className="animate-spin text-zinc-400" /> : undefined}
      />

      {isError && (
        <div className="p-4">
          <ProfileNotice tone="red">Impossible de charger les obligations.</ProfileNotice>
        </div>
      )}

      {isLoading && obligations.length === 0 && (
        <div className="space-y-2 p-4">
          {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-zinc-100" />)}
        </div>
      )}

      {!isLoading && !isError && obligations.length === 0 && (
        <div className="p-4">
          <ProfileEmpty icon={Wallet} message="Aucune obligation ouverte pour cette session" />
        </div>
      )}

      {obligations.length > 0 && !hideAmounts && data && (
        <div className="grid grid-cols-3 divide-x divide-zinc-100 border-b border-zinc-100 bg-zinc-50/60">
          {[
            { label: 'Net à payer', value: data.totalNet, tone: 'text-zinc-900' },
            { label: 'Payé', value: data.totalPaid, tone: 'text-emerald-700' },
            { label: 'Reste', value: data.totalRemaining, tone: data.totalRemaining > 0 ? 'text-red-700' : 'text-emerald-700' },
          ].map((t) => (
            <div key={t.label} className="px-4 py-3">
              <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">{t.label}</p>
              <p className={cn('text-sm font-bold tabular-nums', t.tone)}>{fmt(t.value)}</p>
            </div>
          ))}
        </div>
      )}

      {obligations.length > 0 && (
        <ul className="divide-y divide-zinc-100">
          {obligations.map((row) => {
            const meta = STATUS_META[row.status] ?? STATUS_META.OPEN
            const ratio = row.netAmount > 0 ? Math.min(100, Math.max(0, (row.paidAmount / row.netAmount) * 100)) : 0
            return (
              <li key={row.id} className="px-5 py-3 hover:bg-zinc-50/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900">{row.categoryName}</p>
                    <p className="font-mono text-[11px] text-zinc-400">{row.categoryCode}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium ring-1', meta.pill)}>{meta.label}</span>
                    {!hideAmounts && (
                      <p className="text-sm font-semibold tabular-nums text-zinc-900">{fmt(row.netAmount, row.currency)}</p>
                    )}
                  </div>
                </div>
                {!hideAmounts && (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                      <div className={cn('h-full rounded-full', meta.bar)} style={{ width: `${row.status === 'PAID' ? 100 : ratio}%` }} />
                    </div>
                    <p className="shrink-0 text-[11px] tabular-nums text-zinc-500">
                      {row.status === 'PAID'
                        ? 'Soldé'
                        : row.status === 'PARTIAL'
                          ? `${fmt(row.paidAmount, row.currency)} payés`
                          : `Reste ${fmt(row.remaining, row.currency)}`}
                    </p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
