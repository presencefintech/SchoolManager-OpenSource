'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { FinancePageHeader, FinancePageShell } from '@/components/finance/finance-page-shell'
import { CashCheckList, CashCheckRecorder } from '@/components/finance/disbursement/cash-checks'
import { DD_CARD } from '@/components/finance/disbursement/ui'
import type { CashCheckStatus } from '@/lib/finance/disbursements/types'
import { useCashChecks } from '@/lib/hooks/use-disbursements'

export default function ControlesCaissePage() {
  const [status, setStatus] = useState<'' | CashCheckStatus>('')
  const checks = useCashChecks(status ? { status } : undefined)

  return (
    <FinancePageShell>
      <FinancePageHeader
        title="Contrôles de caisse"
        subtitle="Comptage inopiné d’une caisse ouverte. L’écart reste visible jusqu’à une décision autorisée."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CashCheckRecorder />
        <section className={cn(DD_CARD, 'overflow-hidden')}>
          <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3 sm:px-5">
            <h2 className="text-[15px] font-semibold text-zinc-900">Historique</h2>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as '' | CashCheckStatus)}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700"
              aria-label="Filtrer"
            >
              <option value="">Tous</option>
              <option value="OPEN">Écarts à décider</option>
              <option value="RESOLVED">Écarts traités</option>
              <option value="NO_VARIANCE">Conformes</option>
            </select>
          </div>
          {checks.isLoading ? (
            <div className="space-y-2 p-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-zinc-100" />
              ))}
            </div>
          ) : (
            <CashCheckList rows={checks.data ?? []} />
          )}
        </section>
      </div>
    </FinancePageShell>
  )
}
