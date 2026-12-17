'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Banknote, HandCoins, Loader2, Receipt, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { FinancePageHeader, FinancePageShell } from '@/components/finance/finance-page-shell'
import { Sheet } from '@/components/finance/disbursement/disbursement-actions'
import { DD_BTN_PRIMARY, DD_CARD, DD_INPUT, DD_LABEL, Notice, fmtDate } from '@/components/finance/disbursement/ui'
import { EXPENSE_CATEGORIES, formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import type { PaymentSource, StaffAdvanceDTO } from '@/lib/finance/disbursements/types'
import { useCashReturnAdvance, useJustifyAdvance, useStaffAdvances } from '@/lib/hooks/use-disbursements'

/** Au-delà, l'avance est signalée comme ancienne. */
const OLD_DAYS = 30

export default function AvancesPage() {
  const [status, setStatus] = useState<'OPEN' | 'SETTLED'>('OPEN')
  const { data, isLoading, isFetching, refetch } = useStaffAdvances({ status })
  const [action, setAction] = useState<{ kind: 'justify' | 'return'; advance: StaffAdvanceDTO } | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const rows = data ?? []
  const outstanding = (c: 'USD' | 'CDF') => rows.filter((r) => r.currency === c).reduce((s, r) => s + r.outstanding, 0)

  return (
    <FinancePageShell>
      <FinancePageHeader
        title="Avances au personnel"
        subtitle="Argent remis à un agent : il le justifie par des factures, le rend en espèces, ou il est retenu sur son salaire."
        actions={
          <button type="button" onClick={() => refetch()} className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-50">
            <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} /> Actualiser
          </button>
        }
      />

      {status === 'OPEN' && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: 'Reste dû en dollars', value: formatAmount(outstanding('USD'), 'USD') },
            { label: 'Reste dû en francs', value: formatAmount(outstanding('CDF'), 'CDF') },
            { label: `Avances de plus de ${OLD_DAYS} jours`, value: String(rows.filter((r) => r.ageDays > OLD_DAYS).length), warn: rows.some((r) => r.ageDays > OLD_DAYS) },
          ].map((k) => (
            <div key={k.label} className={cn(DD_CARD, 'p-4')}>
              <p className={cn('text-xl font-bold tabular-nums', k.warn ? 'text-amber-600' : 'text-zinc-900')}>{isLoading ? '…' : k.value}</p>
              <p className="text-xs text-zinc-500">{k.label}</p>
            </div>
          ))}
        </div>
      )}

      {flash && <Notice tone="emerald">{flash}</Notice>}

      <section className={cn(DD_CARD, 'overflow-hidden')}>
        <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3 sm:px-5">
          <div role="tablist" className="inline-flex rounded-xl bg-zinc-100 p-1 text-sm">
            {(
              [
                { id: 'OPEN', label: 'À régulariser' },
                { id: 'SETTLED', label: 'Soldées' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={status === t.id}
                onClick={() => setStatus(t.id)}
                className={cn('rounded-lg px-3 py-1.5 font-medium transition', status === t.id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800')}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Link href="/finances/decaissements/nouveau" className="text-sm font-medium text-emerald-700 hover:underline">
            + Nouvelle avance
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-2 p-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-zinc-100" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 ring-1 ring-zinc-200">
              <HandCoins className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-semibold text-zinc-800">{status === 'OPEN' ? 'Aucune avance en cours.' : 'Aucune avance soldée.'}</p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {rows.map((a) => {
              const paidPart = a.amount - a.outstanding
              const pct = a.amount > 0 ? Math.round((paidPart / a.amount) * 100) : 100
              const old = a.status === 'OPEN' && a.ageDays > OLD_DAYS
              return (
                <li key={a.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-zinc-900">{a.staffLabel}</p>
                      {old && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                          <AlertTriangle className="h-3 w-3" /> {a.ageDays} jours
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500">
                      Versée le {fmtDate(a.paidAt, false)} ·{' '}
                      <Link href={`/finances/decaissements/${a.requestId}`} className="hover:text-emerald-700 hover:underline">
                        voir la demande
                      </Link>
                    </p>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-zinc-100">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-zinc-500">{pct} % régularisé</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-right">
                      <p className="text-base font-bold tabular-nums text-zinc-900">{formatAmount(a.outstanding, a.currency)}</p>
                      <p className="text-xs text-zinc-400">sur {formatAmount(a.amount, a.currency)}</p>
                    </div>
                    {a.status === 'OPEN' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setAction({ kind: 'justify', advance: a })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                        >
                          <Receipt className="h-3.5 w-3.5" /> Justifier
                        </button>
                        <button
                          type="button"
                          onClick={() => setAction({ kind: 'return', advance: a })}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                        >
                          <Banknote className="h-3.5 w-3.5" /> Rendu en espèces
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <p className="text-xs text-zinc-500">
        Retenue sur salaire : créez la demande de dépense « Personnel » pour cet agent, la retenue vous sera proposée automatiquement.
      </p>

      {action && (
        <AdvanceSheet
          action={action}
          onClose={() => setAction(null)}
          onDone={(m) => {
            setAction(null)
            setFlash(m)
          }}
        />
      )}
    </FinancePageShell>
  )
}

function AdvanceSheet({
  action,
  onClose,
  onDone,
}: {
  action: { kind: 'justify' | 'return'; advance: StaffAdvanceDTO }
  onClose: () => void
  onDone: (msg: string) => void
}) {
  const a = action.advance
  const justify = useJustifyAdvance()
  const cashReturn = useCashReturnAdvance()
  const [amount, setAmount] = useState(String(a.outstanding))
  const [category, setCategory] = useState('')
  const [label, setLabel] = useState('')
  const [source, setSource] = useState<PaymentSource>('CASH_SESSION')
  const [error, setError] = useState<string | null>(null)
  const busy = justify.isPending || cashReturn.isPending
  const n = Number(amount.replace(',', '.'))

  async function confirm() {
    setError(null)
    if (!Number.isFinite(n) || n <= 0) return setError('Montant invalide.')
    if (n > a.outstanding) return setError(`Au plus ${formatAmount(a.outstanding, a.currency)} (reste dû).`)
    try {
      if (action.kind === 'justify') {
        if (!category || !label.trim()) return setError('Catégorie et objet obligatoires.')
        const cat = EXPENSE_CATEGORIES.find((c) => c.label === category)
        await justify.mutateAsync({ id: a.id, amount: n, category, label: label.trim(), expenseKind: cat?.expenseKind ?? 'OPERATING' })
        onDone(`Justificatif enregistré pour ${a.staffLabel} : ${formatAmount(n, a.currency)}.`)
      } else {
        await cashReturn.mutateAsync({ id: a.id, amount: n, source })
        onDone(`Remboursement enregistré pour ${a.staffLabel} : ${formatAmount(n, a.currency)}.`)
      }
    } catch (e) {
      setError(getApiErrorMessage(e))
    }
  }

  return (
    <Sheet open title={action.kind === 'justify' ? 'Justifier l’avance par des factures' : 'Argent rendu en espèces'} onClose={() => !busy && onClose()}>
      <div className="space-y-3">
        <div className="rounded-xl bg-zinc-50 px-4 py-3 text-sm">
          <p className="font-semibold text-zinc-900">{a.staffLabel}</p>
          <p className="text-zinc-500">Reste dû : {formatAmount(a.outstanding, a.currency)}</p>
        </div>
        <div>
          <label className={DD_LABEL}>Montant</label>
          <input inputMode="decimal" className={cn(DD_INPUT, 'tabular-nums')} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} />
        </div>
        {action.kind === 'justify' ? (
          <>
            <div>
              <label className={DD_LABEL}>Catégorie de la dépense</label>
              <select className={DD_INPUT} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Choisir…</option>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label} — {c.examples}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={DD_LABEL}>Objet</label>
              <input className={DD_INPUT} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. achat de craies et cahiers" maxLength={200} />
            </div>
            <p className="text-xs text-zinc-500">La dépense est constatée sans nouvelle sortie d’argent.</p>
          </>
        ) : (
          <div>
            <label className={DD_LABEL}>L’argent rentre dans</label>
            <select className={DD_INPUT} value={source} onChange={(e) => setSource(e.target.value as PaymentSource)}>
              <option value="CASH_SESSION">Ma caisse ouverte</option>
              <option value="TREASURY">La trésorerie (coffre)</option>
            </select>
          </div>
        )}
        {error && <Notice tone="rose">{error}</Notice>}
        <button type="button" onClick={confirm} disabled={busy} className={cn(DD_BTN_PRIMARY, 'w-full py-3')}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer
        </button>
      </div>
    </Sheet>
  )
}
