'use client'

import { Ban, Flag, Pencil, StickyNote, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SchoolCalendarEvent } from '@/types/school-calendar'
import {
  KIND_META,
  durationLabel,
  formatRange,
  groupByMonth,
} from '@/lib/admin/school-calendar/calendar.utils'

export function CalendarEventList({
  events,
  today,
  refYear,
  canManage,
  onEdit,
  onCancel,
}: {
  events: readonly SchoolCalendarEvent[]
  today: string
  /** Année de rentrée : l'année n'est affichée que pour les dates de l'année suivante. */
  refYear: number
  canManage: boolean
  onEdit: (event: SchoolCalendarEvent) => void
  onCancel: (event: SchoolCalendarEvent) => void
}) {
  const groups = groupByMonth(events)

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`month-${group.key}`}>
          <h3
            id={`month-${group.key}`}
            className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2 px-1"
          >
            {group.label}
          </h3>
          <ul className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm divide-y divide-zinc-100 overflow-hidden">
            {group.events.map((e) => {
              const meta = KIND_META[e.kind]
              const past = e.endDate < today
              const ongoing = e.startDate <= today && today <= e.endDate
              return (
                <li
                  key={e.id}
                  className={cn(
                    'flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5 group',
                    (past || e.cancelled) && 'opacity-60',
                  )}
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <span className={cn('mt-1.5 w-2.5 h-2.5 rounded-full flex-shrink-0', meta.dot)} aria-hidden />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className={cn('text-sm font-semibold text-zinc-900', e.cancelled && 'line-through')}>
                          {e.title}
                        </p>
                        <span className={cn('text-[11px] font-medium px-2 py-0.5 rounded-full ring-1', meta.soft, meta.text)}>
                          {meta.label}
                        </span>
                        {e.noSchool && !e.cancelled && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                            <Ban size={10} /> Pas d’école
                          </span>
                        )}
                        {e.holidayCode && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500" title="Jour férié national, traduit pour les parents">
                            <Flag size={11} /> national
                          </span>
                        )}
                        {ongoing && !e.cancelled && (
                          <span className="text-[11px] font-semibold text-emerald-700">En cours</span>
                        )}
                        {e.cancelled && <span className="text-[11px] font-semibold text-zinc-500">Retiré</span>}
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                        {formatRange(e.startDate, e.endDate, refYear)} · {durationLabel(e.startDate, e.endDate)}
                      </p>
                      {e.note && (
                        <p className="flex items-start gap-1.5 text-xs text-zinc-600 mt-1">
                          <StickyNote size={12} className="mt-0.5 flex-shrink-0 text-zinc-400" />
                          <span className="break-words">{e.note}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  {canManage && !e.cancelled && (
                    <div className="flex items-center gap-1 self-end sm:self-center sm:opacity-60 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onEdit(e)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg text-zinc-600 hover:bg-zinc-100"
                      >
                        <Pencil size={13} /> Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() => onCancel(e)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 size={13} /> Retirer
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
