'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Lock, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { messagingSwitchesApi } from '@/lib/messaging-switches/api'
import { CHANNELS, channelSummary } from '@/lib/messaging-switches/grid-model'
import { CHANNEL_ICONS, SwitchLegend, SwitchMatrix } from '@/components/messaging-switches/SwitchMatrix'
import { SwitchFeedbackToast, useSwitchToggle } from '@/components/messaging-switches/use-switch-toggle'
import { SETTINGS_CARD, SettingsCard } from './settings-ui'

const KEY = ['messaging-switches', 'admin'] as const

/** Paramètres › Envois : l'admin coupe ce que la plateforme laisse allumé pour son école. */
export function SchoolMessagingSwitches() {
  const qc = useQueryClient()
  const { data: grid, isLoading, isError, error, refetch } = useQuery({ queryKey: KEY, queryFn: messagingSwitchesApi.adminGrid })
  const { pending, toggle, feedback, clearFeedback, dialog } = useSwitchToggle(messagingSwitchesApi.setAsAdmin, () =>
    qc.invalidateQueries({ queryKey: KEY }),
  )

  if (isLoading) {
    return (
      <div className={cn(SETTINGS_CARD, 'p-10 text-center')}>
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-zinc-400" />
        <p className="mt-2 text-sm text-zinc-500">Chargement des envois…</p>
      </div>
    )
  }
  if (isError || !grid) {
    return (
      <div className={cn(SETTINGS_CARD, 'p-8 text-center')}>
        <p className="text-sm font-medium text-zinc-900">Impossible de charger les envois</p>
        <p className="mt-1 text-sm text-zinc-500">{getApiErrorMessage(error)}</p>
        <button type="button" onClick={() => refetch()} className="mt-4 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800">
          Réessayer
        </button>
      </div>
    )
  }

  const summary = channelSummary(grid)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CHANNELS.map((ch) => {
          const s = summary.find((x) => x.channel === ch.code)!
          const Icon = CHANNEL_ICONS[ch.code]
          return (
            <div key={ch.code} className={cn(SETTINGS_CARD, 'flex items-center gap-3 p-4')}>
              <span
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1',
                  s.master ? 'bg-emerald-50 text-emerald-600 ring-emerald-100' : 'bg-zinc-100 text-zinc-400 ring-zinc-200',
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900">{ch.label}</p>
                <p className={cn('text-xs', s.master ? 'text-zinc-500' : 'font-medium text-rose-600')}>
                  {s.master ? (
                    <>
                      <span className="font-semibold tabular-nums text-zinc-700">{s.active}</span> / {s.total} types envoyés
                    </>
                  ) : (
                    'Canal coupé'
                  )}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      <SettingsCard
        icon={SlidersHorizontal}
        tone="emerald"
        title="Ce que l’école envoie aux familles et au personnel"
        description="Coupez un type de message sur un canal ; l’effet est immédiat (moins de 30 secondes). Les messages non envoyés pendant une coupure ne sont pas rattrapés."
        bodyClassName="p-0"
      >
        <SwitchMatrix grid={grid} accent="emerald" hideNotAdjustable pendingKeys={pending} onToggle={(cell) => toggle(grid, cell)} />
        <div className="flex flex-col gap-3 border-t border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <SwitchLegend accent="emerald" />
          <p className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
            <Lock className="h-3.5 w-3.5 text-zinc-400" aria-hidden />
            Codes de connexion, accès aux comptes et alertes de sécurité : gérés par la plateforme.
          </p>
        </div>
      </SettingsCard>

      {dialog}
      <SwitchFeedbackToast feedback={feedback} onClose={clearFeedback} />
    </div>
  )
}
