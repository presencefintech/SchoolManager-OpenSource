'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SchoolCalendarEvent } from '@/types/school-calendar'
import {
  KIND_META,
  KIND_ORDER,
  WEEKDAY_HEADERS,
  closureOn,
  eventsOn,
  monthGrid,
  monthLabel,
} from '@/lib/admin/school-calendar/calendar.utils'

/**
 * Mois du lundi au dimanche : les jours sans école sont colorés, chaque événement est une pastille.
 * Sert à vérifier d'un coup d'œil qu'il n'y a ni trou ni erreur de dates.
 */
export function CalendarMonthGrid({
  year,
  month,
  events,
  today,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onPickDay,
}: {
  year: number
  month: number
  events: readonly SchoolCalendarEvent[]
  today: string
  canPrev: boolean
  canNext: boolean
  onPrev: () => void
  onNext: () => void
  /** Clic sur un jour (création préremplie), si l'utilisateur peut modifier. */
  onPickDay?: (ymd: string) => void
}) {
  const weeks = monthGrid(year, month)

  return (
    <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100">
        <button
          type="button"
          onClick={onPrev}
          disabled={!canPrev}
          className="p-2 rounded-lg hover:bg-zinc-100 text-zinc-600 disabled:opacity-30"
          aria-label="Mois précédent"
        >
          <ChevronLeft size={18} />
        </button>
        <h3 className="text-sm font-semibold text-zinc-900" aria-live="polite">
          {monthLabel(year, month)}
        </h3>
        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          className="p-2 rounded-lg hover:bg-zinc-100 text-zinc-600 disabled:opacity-30"
          aria-label="Mois suivant"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-zinc-400 border-b border-zinc-100">
        {WEEKDAY_HEADERS.map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>

      <div role="grid" aria-label={monthLabel(year, month)}>
        {weeks.map((week) => (
          <div key={week[0].ymd} role="row" className="grid grid-cols-7 border-b border-zinc-100 last:border-b-0">
            {week.map((cell) => {
              const dayEvents = cell.inMonth ? eventsOn(events, cell.ymd) : []
              const closure = cell.inMonth && !cell.weekend ? closureOn(events, cell.ymd) : null
              const isToday = cell.ymd === today
              const clickable = Boolean(onPickDay) && cell.inMonth
              const Tag = clickable ? 'button' : 'div'
              return (
                <Tag
                  key={cell.ymd}
                  role="gridcell"
                  {...(clickable ? { type: 'button' as const, onClick: () => onPickDay?.(cell.ymd) } : {})}
                  title={dayEvents.map((e) => e.title).join(' · ') || undefined}
                  className={cn(
                    'min-h-[84px] p-1.5 text-left border-r border-zinc-100 last:border-r-0 flex flex-col gap-1 transition-colors',
                    !cell.inMonth && 'bg-zinc-50/60',
                    cell.inMonth && cell.weekend && 'bg-zinc-50',
                    closure && KIND_META[closure.kind].soft.split(' ')[0],
                    clickable && 'hover:bg-emerald-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-inset',
                  )}
                >
                  <span
                    className={cn(
                      'text-xs tabular-nums w-6 h-6 inline-flex items-center justify-center rounded-full',
                      !cell.inMonth ? 'text-zinc-300' : cell.weekend ? 'text-zinc-400' : 'text-zinc-700',
                      isToday && 'bg-emerald-600 text-white font-semibold',
                    )}
                  >
                    {Number(cell.ymd.slice(8, 10))}
                  </span>
                  {dayEvents.slice(0, 2).map((e) => (
                    <span
                      key={e.id}
                      className={cn(
                        'flex items-center gap-1 text-[10px] leading-tight font-medium truncate',
                        KIND_META[e.kind].text,
                      )}
                    >
                      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', KIND_META[e.kind].dot)} />
                      <span className="truncate">{e.title}</span>
                    </span>
                  ))}
                  {dayEvents.length > 2 && (
                    <span className="text-[10px] text-zinc-400">+{dayEvents.length - 2}</span>
                  )}
                </Tag>
              )
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1.5 px-4 py-3 border-t border-zinc-100 bg-zinc-50/60">
        {KIND_ORDER.filter((k) => k !== 'OTHER').map((kind) => (
          <span key={kind} className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className={cn('w-2 h-2 rounded-full', KIND_META[kind].dot)} />
            {KIND_META[kind].label}
          </span>
        ))}
      </div>
    </div>
  )
}
