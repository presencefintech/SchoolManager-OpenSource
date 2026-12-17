'use client'

import Link from 'next/link'
import { ChevronRight, FileWarning, Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import type { DisbursementDTO } from '@/lib/finance/disbursements/types'
import { LevelBadge, StatusBadge, fmtDate } from './ui'

/** Liste des demandes : tableau sur ordinateur, cartes sur téléphone. */
export function DisbursementList({ rows, hrefFor, empty }: { rows: DisbursementDTO[]; hrefFor: (d: DisbursementDTO) => string; empty: string }) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center px-6 py-14 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 ring-1 ring-zinc-200">
          <Inbox className="h-6 w-6" aria-hidden />
        </span>
        <p className="mt-3 text-sm font-semibold text-zinc-800">{empty}</p>
      </div>
    )
  }

  return (
    <>
      <table className="hidden w-full text-sm md:table">
        <thead>
          <tr className="border-b border-zinc-100 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <th className="px-5 py-3">Demande</th>
            <th className="px-3 py-3">Bénéficiaire</th>
            <th className="px-3 py-3 text-right">Montant</th>
            <th className="px-3 py-3">Statut</th>
            <th className="px-3 py-3">Date</th>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((d) => (
            <tr key={d.id} className="group transition hover:bg-zinc-50/70">
              <td className="px-5 py-3.5">
                <Link href={hrefFor(d)} className="block">
                  <span className="block font-medium text-zinc-900 group-hover:text-emerald-700">{d.label}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                    <span className="font-mono">{d.number}</span>·<span>{d.kind === 'STAFF_ADVANCE' ? 'Avance' : d.category ?? 'Dépense'}</span>
                    {d.schoolName && <>· {d.schoolName}</>}
                    {d.withoutReceipt && d.status !== 'CANCELLED' && (
                      <span className="inline-flex items-center gap-0.5 font-medium text-amber-600">
                        <FileWarning className="h-3 w-3" /> sans justificatif
                      </span>
                    )}
                  </span>
                </Link>
              </td>
              <td className="px-3 py-3.5 text-zinc-700">{d.beneficiaryLabel}</td>
              <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-zinc-900">{formatAmount(d.amount, d.currency)}</td>
              <td className="px-3 py-3.5">
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge status={d.status} />
                  {d.status === 'SUBMITTED' && <LevelBadge level={d.requiredLevel} />}
                </div>
              </td>
              <td className="px-3 py-3.5 text-xs text-zinc-500">{fmtDate(d.submittedAt ?? d.createdAt, false)}</td>
              <td className="pr-4">
                <Link href={hrefFor(d)} aria-label={`Ouvrir ${d.number}`}>
                  <ChevronRight className="h-4 w-4 text-zinc-300 group-hover:text-zinc-500" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-zinc-100 md:hidden">
        {rows.map((d) => (
          <li key={d.id}>
            <Link href={hrefFor(d)} className="flex items-center gap-3 px-4 py-3.5 active:bg-zinc-50">
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-zinc-900">{d.label}</span>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-zinc-900">{formatAmount(d.amount, d.currency)}</span>
                </div>
                <p className="mt-0.5 truncate text-xs text-zinc-500">
                  {d.beneficiaryLabel} · <span className="font-mono">{d.number}</span>
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={d.status} />
                  {d.withoutReceipt && d.status !== 'CANCELLED' && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-600">
                      <FileWarning className="h-3 w-3" /> sans justificatif
                    </span>
                  )}
                </div>
              </div>
              <ChevronRight className={cn('h-4 w-4 shrink-0 text-zinc-300')} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
