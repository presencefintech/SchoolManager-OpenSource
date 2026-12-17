'use client'

import Link from 'next/link'
import { AlertTriangle, CheckCircle2, ChevronRight, RefreshCw, School } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { DD_CARD, Notice } from '@/components/finance/disbursement/ui'
import { formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import type { AmountByCurrency, PromoterOverviewSchool } from '@/lib/finance/disbursements/types'
import { CURRENCIES } from '@/lib/finance/promoter/currency-split'
import { overviewTodos, schoolAlertCount, type TodoItem } from '@/lib/finance/promoter/promoter-overview.utils'
import { usePromoterOverview } from '@/lib/hooks/use-disbursements'

const TODO_TONES: Record<TodoItem['tone'], string> = {
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200',
}

function time(iso: string, timeZone: string) {
  try {
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(iso))
  } catch {
    return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  }
}

/** Tableau à deux colonnes : $ à gauche, FC à droite. Les deux devises ne sont jamais additionnées. */
function MoneyTable({ rows, compact = false }: { rows: Array<{ label: string; value: AmountByCurrency }>; compact?: boolean }) {
  return (
    <table className="w-full table-fixed text-sm">
      <thead>
        <tr className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          <th className="w-[42%] pb-1.5 text-left font-semibold" />
          <th className="pb-1.5 text-right font-semibold">Dollars</th>
          <th className="pb-1.5 text-right font-semibold">Francs</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-100">
        {rows.map((r) => (
          <tr key={r.label}>
            <td className={cn('pr-2 text-zinc-500', compact ? 'py-1.5 text-xs' : 'py-2 text-[13px]')}>{r.label}</td>
            {CURRENCIES.map((c) => (
              <td
                key={c}
                className={cn(
                  'text-right tabular-nums',
                  compact ? 'py-1.5 text-xs' : 'py-2 text-[13px]',
                  r.value[c].amount === 0 ? 'text-zinc-300' : 'font-semibold text-zinc-900',
                )}
              >
                {formatAmount(r.value[c].amount, c)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function TodoList({ items }: { items: TodoItem[] }) {
  if (items.length === 0) {
    return (
      <Notice tone="emerald" icon={CheckCircle2}>
        Rien n’attend votre décision. Aucune avance ni pièce en retard.
      </Notice>
    )
  }
  return (
    <ul className={cn(DD_CARD, 'divide-y divide-zinc-100 overflow-hidden')}>
      {items.map((item) => {
        const body = (
          <>
            <span className={cn('mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 ring-inset', TODO_TONES[item.tone])}>
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-zinc-900">{item.title}</span>
              {item.detail && <span className="block text-xs text-zinc-500">{item.detail}</span>}
            </span>
            {item.href && <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />}
          </>
        )
        return (
          <li key={item.key}>
            {item.href ? (
              <Link href={item.href} className="flex items-start gap-3 px-4 py-3 transition hover:bg-zinc-50">
                {body}
              </Link>
            ) : (
              <div className="flex items-start gap-3 px-4 py-3">{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function SchoolCard({ s }: { s: PromoterOverviewSchool }) {
  const todos = overviewTodos(s)
  const alerts = schoolAlertCount(s)
  return (
    <article className={cn(DD_CARD, 'p-4')}>
      <header className="mb-2 flex items-start justify-between gap-3">
        <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-zinc-900">
          <School className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
          <span className="truncate">{s.schoolName}</span>
        </h3>
        {alerts > 0 ? (
          <span className="shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
            {alerts} à voir
          </span>
        ) : (
          <span className="shrink-0 text-[11px] font-medium text-emerald-600">En ordre</span>
        )}
      </header>
      <MoneyTable
        compact
        rows={[
          { label: 'Encaissé aujourd’hui', value: s.collectedToday },
          { label: 'Encaissé ce mois', value: s.collectedMonth },
          { label: 'Dépenses du mois', value: s.expensesPaidMonth },
        ]}
      />
      {todos.length > 0 && (
        <ul className="mt-3 space-y-1">
          {todos.map((t) => (
            <li key={t.key} className="flex items-start gap-1.5 text-xs text-zinc-600">
              <span className={cn('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', t.tone === 'rose' ? 'bg-rose-500' : t.tone === 'amber' ? 'bg-amber-500' : 'bg-sky-500')} />
              {t.href ? (
                <Link href={t.href} className="underline-offset-2 hover:underline">
                  {t.title}
                </Link>
              ) : (
                <span>{t.title}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

/** Vue promoteur : l'argent du groupe d'un coup d'œil, école par école, $ et FC séparés. */
export default function VueGroupePage() {
  const q = usePromoterOverview()
  const o = q.data

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-10">
      <div className="flex items-end justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-600">Vue groupe</p>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">L’argent du groupe</h1>
          <p className="text-sm text-zinc-500">
            Dollars et francs toujours séparés{o ? ` · à ${time(o.generatedAt, o.timeZone)}` : ''}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => q.refetch()}
          className="rounded-xl border border-zinc-200 bg-white p-2.5 text-zinc-500 shadow-sm hover:text-zinc-900"
          aria-label="Actualiser"
        >
          <RefreshCw className={cn('h-4 w-4', q.isFetching && 'animate-spin')} />
        </button>
      </div>

      {q.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-white ring-1 ring-zinc-200/70" />
          ))}
        </div>
      ) : q.isError || !o ? (
        <Notice tone="rose">{getApiErrorMessage(q.error)}</Notice>
      ) : (
        <>
          <section className={cn(DD_CARD, 'p-4')} aria-label="Totaux du groupe">
            <p className="mb-1 text-xs font-semibold text-zinc-700">
              {o.schools.length > 1 ? `${o.schools.length} écoles` : o.schools[0]?.schoolName ?? 'Votre école'}
            </p>
            <MoneyTable
              rows={[
                { label: 'Encaissé aujourd’hui', value: o.totals.collectedToday },
                { label: 'Encaissé ce mois', value: o.totals.collectedMonth },
                { label: 'Dépenses du mois', value: o.totals.expensesPaidMonth },
                { label: 'En attente de décision', value: o.totals.pendingRequests },
                { label: 'Avances à récupérer', value: o.totals.openAdvances },
              ]}
            />
          </section>

          <section className="space-y-2" aria-label="À traiter">
            <h2 className="px-0.5 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">À traiter</h2>
            <TodoList items={overviewTodos(o.totals)} />
          </section>

          {o.schools.length > 1 && (
            <section className="space-y-2" aria-label="Par école">
              <h2 className="px-0.5 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">Par école</h2>
              <div className="space-y-3">
                {o.schools.map((s) => (
                  <SchoolCard key={s.schoolId} s={s} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
