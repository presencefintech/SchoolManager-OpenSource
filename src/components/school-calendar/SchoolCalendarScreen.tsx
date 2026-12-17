'use client'

import { useCallback, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  Flag,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { AdminModuleHero } from '@/components/admin/shared/admin-module-hero'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  useCancelSchoolCalendarEvent,
  useCreateSchoolCalendarEvent,
  useSchoolCalendar,
  useUpdateSchoolCalendarEvent,
} from '@/lib/hooks/use-admin'
import type { SchoolCalendarEvent, SchoolCalendarPayload } from '@/types/school-calendar'
import {
  civilYearsOf,
  closedWeekdays,
  emptyEventForm,
  eventToForm,
  formatRange,
  nextClosure,
  schoolYearLabel,
  schoolYearMonths,
  schoolYearRange,
  schoolYearStartOf,
  shortDate,
  todayYmd,
  upcomingCount,
  type EventForm,
} from '@/lib/admin/school-calendar/calendar.utils'
import { EventFormModal } from './EventFormModal'
import { RdcHolidaysModal } from './RdcHolidaysModal'
import { CalendarEventList } from './CalendarEventList'
import { CalendarMonthGrid } from './CalendarMonthGrid'

type ViewMode = 'list' | 'month'

type FormState =
  | { mode: 'create'; initial: EventForm }
  | { mode: 'edit'; initial: EventForm; event: SchoolCalendarEvent }

/**
 * Écran du calendrier scolaire, partagé par l'espace administration et l'espace directeur.
 * `canManage` : ajouter, modifier, retirer (le serveur vérifie de son côté).
 */
export function SchoolCalendarScreen({
  canManage,
  eyebrow,
}: {
  canManage: boolean
  eyebrow: string
}) {
  const today = todayYmd()
  const currentStartYear = schoolYearStartOf(today)
  const [startYear, setStartYear] = useState(currentStartYear)
  const [view, setView] = useState<ViewMode>('list')
  const [showCancelled, setShowCancelled] = useState(false)
  const [monthIndex, setMonthIndex] = useState(() =>
    Math.max(0, schoolYearMonths(currentStartYear).findIndex((m) => m.year === Number(today.slice(0, 4)) && m.month === Number(today.slice(5, 7)))),
  )
  const [form, setForm] = useState<FormState | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingCancel, setPendingCancel] = useState<SchoolCalendarEvent | null>(null)
  const [showHolidays, setShowHolidays] = useState(false)
  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  const range = schoolYearRange(startYear)
  const { data, isLoading, isError, error, refetch, isFetching } = useSchoolCalendar({
    ...range,
    includeCancelled: showCancelled,
  })
  const events = useMemo(() => data ?? [], [data])
  const activeEvents = useMemo(() => events.filter((e) => !e.cancelled), [events])

  const createEvent = useCreateSchoolCalendarEvent()
  const updateEvent = useUpdateSchoolCalendarEvent()
  const cancelEvent = useCancelSchoolCalendarEvent()

  const months = schoolYearMonths(startYear)
  const shownMonth = months[Math.min(monthIndex, 11)]

  const stats = useMemo(() => {
    const closure = nextClosure(activeEvents, today)
    return {
      nextClosure: closure,
      closedDays: closedWeekdays(activeEvents, range.from, range.to),
      upcoming: upcomingCount(activeEvents, today),
    }
  }, [activeEvents, today, range.from, range.to])

  const flash = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ tone, text })
    window.setTimeout(() => setToast(null), 3200)
  }, [])

  function openCreate(day?: string) {
    setFormError(null)
    const start = day ?? (startYear === currentStartYear ? today : range.from)
    setForm({ mode: 'create', initial: emptyEventForm(start) })
  }

  function openEdit(event: SchoolCalendarEvent) {
    setFormError(null)
    setForm({ mode: 'edit', initial: eventToForm(event), event })
  }

  const closeForm = useCallback(() => setForm(null), [])

  async function handleSubmit(payload: SchoolCalendarPayload) {
    if (!form) return
    setFormError(null)
    try {
      if (form.mode === 'create') {
        await createEvent.mutateAsync(payload)
        flash(`« ${payload.title} » ajouté au calendrier`)
      } else {
        await updateEvent.mutateAsync({ id: form.event.id, payload })
        flash('Événement mis à jour')
      }
      setForm(null)
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    }
  }

  async function handleCancel() {
    if (!pendingCancel) return
    try {
      await cancelEvent.mutateAsync(pendingCancel.id)
      flash(`« ${pendingCancel.title} » retiré du calendrier`)
    } catch (err) {
      flash(getApiErrorMessage(err), 'error')
    } finally {
      setPendingCancel(null)
    }
  }

  const loading = isLoading
  const years = [currentStartYear - 1, currentStartYear, currentStartYear + 1]

  return (
    <div className="min-h-full bg-[#e8ecf4]">
      <AdminModuleHero
        eyebrow={eyebrow}
        title="Calendrier scolaire"
        subtitle={
          canManage
            ? 'Congés, jours fériés, examens, réunions : les parents sont prévenus la veille dans l’app, dans leur langue.'
            : 'Congés, jours fériés, examens et réunions de l’école (lecture seule).'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15 transition-colors"
            >
              <RefreshCw size={14} className={cn(isFetching && 'animate-spin')} />
              Actualiser
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setShowHolidays(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15 transition-colors"
                >
                  <Flag size={14} />
                  Jours fériés RDC
                </button>
                <button
                  type="button"
                  onClick={() => openCreate()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg bg-white text-emerald-950 hover:bg-emerald-50 transition-colors"
                >
                  <Plus size={14} />
                  Ajouter un événement
                </button>
              </>
            )}
          </>
        }
        metrics={[
          {
            label: 'Prochain congé',
            value: stats.nextClosure ? shortDate(stats.nextClosure.startDate) : '—',
            loading,
            valueClassName: 'text-amber-200 text-xl sm:text-2xl',
            icon: CalendarOff,
          },
          {
            label: 'Jours sans école',
            value: stats.closedDays,
            loading,
            valueClassName: 'text-rose-200',
            icon: CalendarRange,
          },
          {
            label: 'À venir',
            value: stats.upcoming,
            loading,
            valueClassName: 'text-emerald-300',
            icon: CalendarDays,
          },
        ]}
        footer={
          !loading ? (
            <span>
              Année scolaire <strong className="text-white">{schoolYearLabel(startYear)}</strong>
              {stats.nextClosure ? (
                <>
                  {' '}· Prochain : <strong className="text-white">{stats.nextClosure.title}</strong>
                </>
              ) : null}
              {' '}· Jours sans école comptés du lundi au vendredi
            </span>
          ) : undefined
        }
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-3 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label className="sr-only" htmlFor="calendar-year">
              Année scolaire
            </label>
            <select
              id="calendar-year"
              value={startYear}
              onChange={(e) => {
                const y = Number(e.target.value)
                setStartYear(y)
                setMonthIndex(y === currentStartYear ? monthIndex : 0)
              }}
              className="px-3 py-2 rounded-xl border border-zinc-200 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  Année {schoolYearLabel(y)}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 text-sm text-zinc-600">
              <input
                type="checkbox"
                checked={showCancelled}
                onChange={(e) => setShowCancelled(e.target.checked)}
                className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              />
              Afficher les événements retirés
            </label>
          </div>
          <div className="inline-flex rounded-xl bg-zinc-100 p-1 self-start sm:self-auto" role="tablist" aria-label="Affichage">
            {(
              [
                { key: 'list', label: 'Liste', icon: List },
                { key: 'month', label: 'Mois', icon: LayoutGrid },
              ] as const
            ).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                onClick={() => setView(key)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  view === key ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700',
                )}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
        </div>

        {isError ? (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900">
            <AlertTriangle size={18} className="text-rose-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-semibold">Le calendrier n’a pas pu être chargé</p>
              <p className="text-rose-800/90 mt-0.5">{getApiErrorMessage(error)}</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 underline"
              >
                <RotateCcw size={12} /> Réessayer
              </button>
            </div>
          </div>
        ) : loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Chargement du calendrier">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 rounded-2xl bg-white/70 animate-pulse" />
            ))}
          </div>
        ) : view === 'month' ? (
          <CalendarMonthGrid
            year={shownMonth.year}
            month={shownMonth.month}
            events={activeEvents}
            today={today}
            canPrev={monthIndex > 0}
            canNext={monthIndex < 11}
            onPrev={() => setMonthIndex((i) => Math.max(0, i - 1))}
            onNext={() => setMonthIndex((i) => Math.min(11, i + 1))}
            onPickDay={canManage ? (day) => openCreate(day) : undefined}
          />
        ) : events.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-zinc-300 px-6 py-12 text-center">
            <CalendarDays size={32} className="mx-auto text-zinc-300" />
            <p className="mt-3 text-base font-semibold text-zinc-900">
              Aucun événement pour {schoolYearLabel(startYear)}
            </p>
            <p className="mt-1 text-sm text-zinc-500 max-w-md mx-auto">
              {canManage
                ? 'Commencez par les jours fériés nationaux, puis ajoutez vacances, examens et réunions de parents.'
                : 'La direction n’a pas encore publié le calendrier de cette année.'}
            </p>
            {canManage && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHolidays(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <Flag size={14} /> Ajouter les jours fériés RDC
                </button>
                <button
                  type="button"
                  onClick={() => openCreate()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50"
                >
                  <Plus size={14} /> Ajouter un événement
                </button>
              </div>
            )}
          </div>
        ) : (
          <CalendarEventList
            events={events}
            today={today}
            refYear={startYear}
            canManage={canManage}
            onEdit={openEdit}
            onCancel={setPendingCancel}
          />
        )}
      </div>

      {form && (
        <EventFormModal
          key={form.mode === 'edit' ? `edit-${form.event.id}` : `create-${form.initial.startDate}`}
          mode={form.mode}
          initial={form.initial}
          editing={form.mode === 'edit' ? form.event : null}
          events={activeEvents}
          busy={createEvent.isPending || updateEvent.isPending}
          error={formError}
          onClose={closeForm}
          onSubmit={handleSubmit}
        />
      )}

      {showHolidays && (
        <RdcHolidaysModal
          years={civilYearsOf(startYear)}
          onClose={() => setShowHolidays(false)}
          onAdded={(message) => {
            setShowHolidays(false)
            flash(message)
          }}
        />
      )}

      <ConfirmDialog
        open={pendingCancel != null}
        title="Retirer cet événement ?"
        description={
          pendingCancel
            ? `« ${pendingCancel.title} » (${formatRange(pendingCancel.startDate, pendingCancel.endDate)}) ne sera plus montré aux parents.`
            : ''
        }
        impact={
          pendingCancel?.noSchool
            ? [
                'Ces jours redeviennent des jours de classe dans l’app parent.',
                'L’événement reste consultable avec « Afficher les événements retirés ».',
              ]
            : ['L’événement reste consultable avec « Afficher les événements retirés ».']
        }
        confirmLabel="Retirer"
        variant="danger"
        loading={cancelEvent.isPending}
        onConfirm={handleCancel}
        onCancel={() => setPendingCancel(null)}
      />

      {toast && (
        <div
          role="status"
          className={cn(
            'fixed bottom-5 left-1/2 -translate-x-1/2 z-[110] px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium',
            toast.tone === 'ok' ? 'bg-zinc-900 text-white' : 'bg-rose-600 text-white',
          )}
        >
          {toast.text}
        </div>
      )}
    </div>
  )
}
