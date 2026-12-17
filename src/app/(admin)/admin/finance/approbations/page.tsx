'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, FileWarning, Inbox, RefreshCw, Scale, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { CashCheckList } from '@/components/finance/disbursement/cash-checks'
import { LevelBadge, Notice } from '@/components/finance/disbursement/ui'
import { formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import { useCashChecks, useDisbursementInbox } from '@/lib/hooks/use-disbursements'

function ago(iso: string | null) {
  if (!iso) return ''
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 60) return `il y a ${Math.max(1, min)} min`
  const h = Math.round(min / 60)
  if (h < 24) return `il y a ${h} h`
  return `il y a ${Math.round(h / 24)} j`
}

/** Approbations du promoteur / de l'admin : dépenses soumises et écarts de caisse à trancher. */
export default function ApprobationsPage() {
  const [tab, setTab] = useState<'requests' | 'checks'>('requests')
  // Lien des notifications d'écart de caisse : /admin/finance/approbations?tab=checks.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'checks') setTab('checks')
  }, [])
  const inbox = useDisbursementInbox()
  const checks = useCashChecks({ status: 'OPEN' })
  const rows = inbox.data ?? []

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-10">
      <div className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-600">Approbations</p>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">À décider</h1>
          <p className="text-sm text-zinc-500">Personne n’approuve sa propre demande.</p>
        </div>
        <button
          type="button"
          onClick={() => (inbox.refetch(), checks.refetch())}
          className="rounded-xl border border-zinc-200 bg-white p-2.5 text-zinc-500 shadow-sm hover:text-zinc-900"
          aria-label="Actualiser"
        >
          <RefreshCw className={cn('h-4 w-4', (inbox.isFetching || checks.isFetching) && 'animate-spin')} />
        </button>
      </div>

      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1">
        {(
          [
            { id: 'requests', label: 'Dépenses', count: rows.length, icon: ShieldCheck },
            { id: 'checks', label: 'Écarts de caisse', count: checks.data?.length ?? 0, icon: Scale },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition',
              tab === t.id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500',
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
            {t.count > 0 && <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === 'requests' ? (
        inbox.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white ring-1 ring-zinc-200/70" />
            ))}
          </div>
        ) : inbox.isError ? (
          <Notice tone="rose">{getApiErrorMessage(inbox.error)}</Notice>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl bg-white px-6 py-14 text-center ring-1 ring-zinc-200/70">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
              <Inbox className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-semibold text-zinc-800">Tout est à jour</p>
            <p className="text-sm text-zinc-500">Aucune demande en attente de votre décision.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {rows.map((d) => (
              <li key={d.id}>
                <Link
                  href={`/admin/finance/approbations/${d.id}`}
                  className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 transition active:scale-[0.99] hover:ring-emerald-300"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-2xl font-bold tabular-nums tracking-tight text-zinc-900">{formatAmount(d.amount, d.currency)}</p>
                      <p className="mt-0.5 truncate text-sm font-medium text-zinc-800">{d.label}</p>
                    </div>
                    <ChevronRight className="mt-2 h-5 w-5 shrink-0 text-zinc-300" />
                  </div>
                  <p className="mt-2 truncate text-xs text-zinc-500">
                    Pour <span className="font-medium text-zinc-700">{d.beneficiaryLabel}</span> · demandé par {d.requesterLabel}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] text-zinc-400">{d.number}</span>
                    {d.schoolName && <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-600">{d.schoolName}</span>}
                    <LevelBadge level={d.requiredLevel} />
                    {d.withoutReceipt && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                        <FileWarning className="h-3 w-3" /> sans justificatif
                      </span>
                    )}
                    <span className="ml-auto text-[11px] text-zinc-400">{ago(d.submittedAt)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200/70">
          {checks.isLoading ? (
            <div className="h-28 animate-pulse bg-zinc-50" />
          ) : (
            <CashCheckList rows={checks.data ?? []} />
          )}
        </div>
      )}
    </div>
  )
}
