'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Clock3, FileWarning, Plus, RefreshCw, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { FinancePageHeader, FinancePageShell } from '@/components/finance/finance-page-shell'
import { DisbursementList } from '@/components/finance/disbursement/disbursement-list'
import { DD_BTN_PRIMARY, DD_CARD } from '@/components/finance/disbursement/ui'
import { formatAmount, isAuthor, isDecider } from '@/lib/finance/disbursements/disbursement.utils'
import type { DisbursementCurrency, DisbursementDTO, DisbursementStatus } from '@/lib/finance/disbursements/types'
import { useDisbursementInbox, useDisbursements } from '@/lib/hooks/use-disbursements'

const FILTERS: { id: '' | DisbursementStatus; label: string }[] = [
  { id: '', label: 'Toutes' },
  { id: 'DRAFT', label: 'Brouillons' },
  { id: 'SUBMITTED', label: 'En attente' },
  { id: 'APPROVED', label: 'À payer' },
  { id: 'PAID', label: 'Payées' },
  { id: 'REJECTED', label: 'Rejetées' },
  { id: 'CANCELLED', label: 'Annulées' },
]

function totals(rows: DisbursementDTO[], currency: DisbursementCurrency) {
  return rows.filter((r) => r.currency === currency).reduce((s, r) => s + r.amount, 0)
}

export default function DecaissementsPage() {
  const { user } = useAuth()
  const role = user?.role
  const decider = isDecider(role)
  const [tab, setTab] = useState<'all' | 'inbox'>(decider && !isAuthor(role) ? 'inbox' : 'all')
  const [status, setStatus] = useState<'' | DisbursementStatus>('')

  const all = useDisbursements()
  const inbox = useDisbursementInbox(decider)
  const rows = useMemo(() => {
    const base = tab === 'inbox' ? (inbox.data ?? []) : (all.data ?? [])
    return status && tab === 'all' ? base.filter((r) => r.status === status) : base
  }, [tab, status, all.data, inbox.data])

  const list = all.data ?? []
  const month = new Date().toISOString().slice(0, 7)
  const paidThisMonth = list.filter((r) => r.status === 'PAID' && (r.paidAt ?? '').startsWith(month))
  const kpis = [
    { label: 'En attente d’approbation', value: String(list.filter((r) => r.status === 'SUBMITTED').length), icon: Clock3, tone: 'text-amber-600 bg-amber-50 ring-amber-100', onClick: () => (setTab('all'), setStatus('SUBMITTED')) },
    { label: 'Approuvées, à payer', value: String(list.filter((r) => r.status === 'APPROVED').length), icon: Wallet, tone: 'text-sky-600 bg-sky-50 ring-sky-100', onClick: () => (setTab('all'), setStatus('APPROVED')) },
    {
      label: 'Payées ce mois',
      value: [totals(paidThisMonth, 'USD') ? formatAmount(totals(paidThisMonth, 'USD'), 'USD') : null, totals(paidThisMonth, 'CDF') ? formatAmount(totals(paidThisMonth, 'CDF'), 'CDF') : null]
        .filter(Boolean)
        .join(' · ') || '0',
      icon: CheckCircle2,
      tone: 'text-emerald-600 bg-emerald-50 ring-emerald-100',
      onClick: () => (setTab('all'), setStatus('PAID')),
    },
    {
      label: 'Sans justificatif',
      value: String(list.filter((r) => r.withoutReceipt && r.status !== 'CANCELLED' && r.status !== 'REJECTED').length),
      icon: FileWarning,
      tone: 'text-rose-600 bg-rose-50 ring-rose-100',
      onClick: () => (setTab('all'), setStatus('')),
    },
  ]

  const loading = tab === 'inbox' ? inbox.isLoading : all.isLoading
  const fetching = all.isFetching || inbox.isFetching

  return (
    <FinancePageShell>
      <FinancePageHeader
        title="Demandes de dépense"
        subtitle="Aucun argent ne sort sans demande approuvée et justifiée."
        actions={
          <>
            <button
              type="button"
              onClick={() => (all.refetch(), decider && inbox.refetch())}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
            >
              <RefreshCw className={cn('h-4 w-4', fetching && 'animate-spin')} /> Actualiser
            </button>
            {isAuthor(role) && (
              <Link href="/finances/decaissements/nouveau" className={DD_BTN_PRIMARY}>
                <Plus className="h-4 w-4" /> Nouvelle demande
              </Link>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <button key={k.label} type="button" onClick={k.onClick} className={cn(DD_CARD, 'flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md')}>
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1', k.tone)}>
              <k.icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-lg font-bold tabular-nums text-zinc-900">{all.isLoading ? '…' : k.value}</span>
              <span className="block truncate text-xs text-zinc-500">{k.label}</span>
            </span>
          </button>
        ))}
      </div>

      <section className={cn(DD_CARD, 'overflow-hidden')}>
        <div className="flex flex-col gap-3 border-b border-zinc-100 px-4 pt-3 sm:px-5">
          {decider && (
            <nav role="tablist" className="flex gap-5">
              {(
                [
                  { id: 'all', label: 'Toutes les demandes' },
                  { id: 'inbox', label: 'À approuver', count: inbox.data?.length },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    '-mb-px inline-flex items-center gap-2 border-b-2 pb-2.5 text-sm font-medium transition',
                    tab === t.id ? 'border-emerald-600 text-zinc-900' : 'border-transparent text-zinc-400 hover:text-zinc-700',
                  )}
                >
                  {t.label}
                  {'count' in t && !!t.count && (
                    <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{t.count}</span>
                  )}
                </button>
              ))}
            </nav>
          )}
          {tab === 'all' && (
            <div className="-mx-1 flex gap-1.5 overflow-x-auto pb-3">
              {FILTERS.map((f) => (
                <button
                  key={f.id || 'all'}
                  type="button"
                  onClick={() => setStatus(f.id)}
                  className={cn(
                    'shrink-0 rounded-full px-3 py-1 text-xs font-medium transition',
                    status === f.id ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
        {loading ? (
          <div className="space-y-2 p-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-zinc-100" />
            ))}
          </div>
        ) : (
          <DisbursementList
            rows={rows}
            hrefFor={(d) => `/finances/decaissements/${d.id}`}
            empty={tab === 'inbox' ? 'Rien à approuver pour le moment.' : 'Aucune demande pour ce filtre.'}
          />
        )}
      </section>
    </FinancePageShell>
  )
}
