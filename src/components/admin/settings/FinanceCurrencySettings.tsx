'use client'

import { useEffect, useState } from 'react'
import { ArrowLeftRight, CheckCircle2, Coins, Loader2, Save } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SETTINGS_CARD, SETTINGS_INPUT, SETTINGS_LABEL, SettingsCard, SettingsField } from './settings-ui'
import { useFinanceCurrencyConfig, useUpdateCurrencyConfig } from '@/lib/hooks/use-admin'

export function FinanceCurrencySettings() {
  const { data, isLoading } = useFinanceCurrencyConfig()
  const update = useUpdateCurrencyConfig()
  const [displayCurrency, setDisplayCurrency] = useState<'USD' | 'CDF'>('USD')
  const [toleranceBps, setToleranceBps] = useState('50')

  useEffect(() => {
    if (data) {
      setDisplayCurrency((data.displayCurrency as 'USD' | 'CDF') || 'USD')
      setToleranceBps(String(data.exchangeToleranceBps ?? 50))
    }
  }, [data])

  if (isLoading) {
    return (
      <div className={cn(SETTINGS_CARD, 'p-8 text-center')}>
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-zinc-400" />
      </div>
    )
  }

  const currencies = [
    { value: 'USD' as const, code: '$', label: 'Dollar américain', hint: 'USD — base comptable' },
    { value: 'CDF' as const, code: 'FC', label: 'Franc congolais', hint: 'CDF — avec taux de change' },
  ]

  return (
    <SettingsCard
      icon={Coins}
      tone="amber"
      title="Devise & change (rapports)"
      description={
        <>
          Base comptable interne : USD. Tous les écrans (caisse, réseau, live, rapports) utilisent cette devise
          d&apos;affichage. Le franc n&apos;apparaît que si vous le choisissez ici, avec le taux de change.
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <span className={SETTINGS_LABEL}>Devise d&apos;affichage</span>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Devise d'affichage">
            {currencies.map((c) => {
              const selected = displayCurrency === c.value
              return (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDisplayCurrency(c.value)}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all',
                    selected
                      ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-200'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold',
                      selected ? 'bg-emerald-600 text-white' : 'bg-zinc-100 text-zinc-600',
                    )}
                  >
                    {c.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-zinc-900">{c.label}</span>
                    <span className="block text-xs text-zinc-500">{c.hint}</span>
                  </span>
                  {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <SettingsField label="Tolérance d’écart (points de base)" hint="50 = 0,50 % — audit des conversions de paiement">
            <input
              type="number"
              min={0}
              max={5000}
              value={toleranceBps}
              onChange={(e) => setToleranceBps(e.target.value)}
              className={cn(SETTINGS_INPUT, 'font-mono tabular-nums')}
            />
          </SettingsField>
          {data ? (
            <div className="rounded-xl bg-zinc-50 px-4 py-3 ring-1 ring-zinc-200/70">
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                <ArrowLeftRight className="h-3.5 w-3.5" /> Taux courant
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-zinc-900">
                {data.legacyRate.toLocaleString('fr-FR')} <span className="text-sm font-semibold text-zinc-500">{data.displayCurrency}</span>
              </p>
              <p className="text-[11px] text-zinc-400">Modifiable dans Finance → Rapports</p>
            </div>
          ) : null}
        </div>

        <div className="flex justify-end border-t border-zinc-100 pt-4">
          <button
            type="button"
            disabled={update.isPending}
            onClick={() =>
              update.mutate({
                displayCurrency,
                exchangeToleranceBps: Number(toleranceBps),
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Enregistrer la devise
          </button>
        </div>
      </div>
    </SettingsCard>
  )
}
