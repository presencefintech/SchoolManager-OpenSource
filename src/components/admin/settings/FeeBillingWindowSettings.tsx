'use client'

import { useEffect, useMemo, useState } from 'react'
import { CalendarRange, Loader2, RotateCcw, Save } from 'lucide-react'
import { useAcademicSessions, useUpdateSessionBillingWindow } from '@/lib/hooks/admin/enrollments'
import {
  billingMonthCount,
  billingMonthOptions,
  billingWindowError,
  formatMonthYear,
} from '@/lib/finance/billing-window'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { cn } from '@/lib/utils'
import { SETTINGS_CARD, SettingsCard } from './settings-ui'

const MONTH_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

/**
 * Calendrier des frais mensuels de l'année en cours : mois de début et de fin.
 * Sert aux barèmes mensuels (caisse, scan, échéancier) et à « Créer un frais » mensuel.
 */
export function FeeBillingWindowSettings() {
  const toast = useToast()
  const { data: sessions = [], isLoading } = useAcademicSessions()
  const update = useUpdateSessionBillingWindow()
  const session = sessions.find((s) => s.isCurrent) ?? null

  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [picking, setPicking] = useState<'start' | 'end'>('start')
  useEffect(() => {
    if (session) {
      setStart(session.billingStartMonth ?? '')
      setEnd(session.billingEndMonth ?? '')
    }
  }, [session])

  const options = useMemo(() => (session ? billingMonthOptions(session.label) : []), [session])
  const error = billingWindowError(start, end)
  const count = billingMonthCount(start, end)
  const dirty = !!session && (start !== session.billingStartMonth || end !== session.billingEndMonth)
  const closed = session?.status !== undefined && session.status !== 'OPEN'

  async function save(reset = false) {
    if (!session) return
    try {
      const res = await update.mutateAsync({
        sessionId: session.id,
        startMonth: reset ? null : start,
        endMonth: reset ? null : end,
      })
      toast.success(
        'Calendrier enregistré',
        `${formatMonthYear(res.billingStartMonth)} → ${formatMonthYear(res.billingEndMonth)} (${res.monthCount} mois)`,
      )
      if (res.obligationsOutsideWindow > 0) {
        toast.warning(
          'Échéances déjà créées',
          `${res.obligationsOutsideWindow} échéance(s) déjà facturée(s) tombent hors de cette période : elles restent inchangées.`,
        )
      }
    } catch (err) {
      toast.error('Échec', getApiErrorMessage(err))
    }
  }

  if (isLoading) {
    return (
      <div className={cn(SETTINGS_CARD, 'p-8 text-center')}>
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-zinc-400" />
      </div>
    )
  }

  // Mois regroupés par année civile, pour une grille compacte (12 pastilles par ligne).
  const years = [...new Set(options.map((o) => o.value.slice(0, 4)))]
  const pick = (value: string) => {
    if (picking === 'start') {
      setStart(value)
      if (end && value > end) setEnd(value)
      setPicking('end')
    } else {
      if (start && value < start) {
        setStart(value)
      } else {
        setEnd(value)
      }
      setPicking('start')
    }
  }

  return (
    <SettingsCard
      icon={CalendarRange}
      tone="sky"
      title="Calendrier des frais mensuels"
      description={
        <>
          Mois facturés pour l&apos;année {session?.label ?? '—'} : une échéance par mois pour les frais mensuels
          (caisse, scan, échéancier des parents et « Créer un frais »).
        </>
      }
      action={
        session && !error ? (
          <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
            {count} mois
          </span>
        ) : undefined
      }
    >
      {!session ? (
        <p className="text-sm text-zinc-500">Aucune année scolaire en cours.</p>
      ) : (
        <div className="space-y-4">
          {/* Choix du bord à régler, puis clic sur un mois */}
          <div className="grid grid-cols-2 gap-2">
            {([
              ['start', 'Premier mois facturé', start],
              ['end', 'Dernier mois facturé', end],
            ] as const).map(([id, label, value]) => (
              <button
                key={id}
                type="button"
                disabled={closed}
                onClick={() => setPicking(id)}
                aria-pressed={picking === id}
                className={cn(
                  'rounded-xl px-3.5 py-2.5 text-left ring-1 transition-colors disabled:opacity-60',
                  picking === id ? 'bg-sky-50 ring-2 ring-sky-400' : 'bg-white ring-zinc-200 hover:ring-zinc-300',
                )}
              >
                <span className="block text-[11px] font-medium uppercase tracking-wide text-zinc-500">{label}</span>
                <span className="mt-0.5 block text-sm font-semibold capitalize text-zinc-900">
                  {value ? formatMonthYear(value) : '—'}
                </span>
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {years.map((year) => (
              <div key={year} className="flex items-center gap-2">
                <span className="w-10 shrink-0 text-xs font-semibold tabular-nums text-zinc-500">{year}</span>
                <div className="grid flex-1 grid-cols-6 gap-1 sm:grid-cols-12">
                  {options
                    .filter((o) => o.value.startsWith(year))
                    .map((o) => {
                      const inRange = !!start && !!end && o.value >= start && o.value <= end
                      const isEdge = o.value === start || o.value === end
                      return (
                        <button
                          key={o.value}
                          type="button"
                          disabled={closed}
                          onClick={() => pick(o.value)}
                          title={o.label}
                          className={cn(
                            'rounded-lg py-1.5 text-[11px] font-semibold capitalize transition-colors disabled:cursor-not-allowed',
                            isEdge
                              ? 'bg-sky-600 text-white shadow-sm'
                              : inRange
                                ? 'bg-sky-100 text-sky-900 hover:bg-sky-200'
                                : 'bg-zinc-50 text-zinc-500 ring-1 ring-inset ring-zinc-200 hover:bg-zinc-100',
                          )}
                        >
                          {MONTH_SHORT[Number(o.value.slice(5, 7)) - 1]}
                        </button>
                      )
                    })}
                </div>
              </div>
            ))}
          </div>

          <p
            className={cn(
              'rounded-xl px-3 py-2 text-xs ring-1',
              error ? 'bg-red-50 text-red-700 ring-red-100' : 'bg-zinc-50 text-zinc-600 ring-zinc-200/70',
            )}
          >
            {error ?? `${count} mois facturés.`}
            {!error && !session.feeBillingStartMonth && (
              <span className="text-zinc-400"> Réglage par défaut : dates de l&apos;année scolaire.</span>
            )}
          </p>
          {closed && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
              Année clôturée : calendrier figé.
            </p>
          )}
          <p className="text-[11px] leading-relaxed text-zinc-400">
            Les frais mensuels déjà créés avec « Créer un frais » gardent leurs échéances. Un mois déjà encaissé ne
            peut pas sortir de la période.
          </p>

          <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-4">
            {session.feeBillingStartMonth && (
              <button
                type="button"
                onClick={() => void save(true)}
                disabled={update.isPending || closed}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                Revenir aux dates de l&apos;année
              </button>
            )}
            <button
              type="button"
              onClick={() => void save(false)}
              disabled={!!error || !dirty || update.isPending || closed}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Enregistrer
            </button>
          </div>
        </div>
      )}
    </SettingsCard>
  )
}
