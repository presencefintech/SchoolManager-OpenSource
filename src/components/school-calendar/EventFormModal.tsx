'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Loader2, MessageSquareQuote, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SchoolCalendarEvent, SchoolCalendarPayload } from '@/types/school-calendar'
import {
  KIND_META,
  KIND_ORDER,
  durationLabel,
  formToPayload,
  formatRange,
  overlappingClosures,
  parentPreview,
  shortDate,
  validateEventForm,
  withKind,
  type EventForm,
} from '@/lib/admin/school-calendar/calendar.utils'

const inputCls =
  'w-full px-3 py-2.5 rounded-xl border border-zinc-200 bg-white text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition-shadow disabled:bg-zinc-50 disabled:text-zinc-400'
const labelCls = 'block text-xs font-semibold text-zinc-600 mb-1.5'

export function EventFormModal({
  mode,
  initial,
  editing,
  events,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  mode: 'create' | 'edit'
  initial: EventForm
  /** Événement modifié (pour l'exclure des chevauchements). */
  editing?: SchoolCalendarEvent | null
  events: readonly SchoolCalendarEvent[]
  busy: boolean
  error: string | null
  onClose: () => void
  onSubmit: (payload: SchoolCalendarPayload) => Promise<void>
}) {
  const [form, setForm] = useState<EventForm>(initial)
  const [submitted, setSubmitted] = useState(false)

  // Échap ferme la fenêtre (sauf pendant l'envoi).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const validation = validateEventForm(form)
  const payload = validation ? null : formToPayload(form)
  const overlaps = useMemo(
    () =>
      payload && payload.noSchool
        ? overlappingClosures(events, payload.startDate, payload.endDate, editing?.id)
        : [],
    [events, payload, editing?.id],
  )
  const preview = useMemo(() => parentPreview(form, events, editing?.id), [form, events, editing?.id])
  const nationalHoliday = editing?.holidayCode != null

  function set<K extends keyof EventForm>(key: K, value: EventForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (validation || !payload || busy) return
    await onSubmit(payload)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-event-title"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] overflow-hidden flex flex-col ring-1 ring-zinc-200/80"
      >
        <div className="flex items-start justify-between gap-3 px-6 py-5 border-b border-zinc-100 bg-gradient-to-r from-zinc-50 to-white">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700/80">
              Calendrier scolaire
            </p>
            <h2 id="calendar-event-title" className="text-lg font-semibold text-zinc-900 mt-0.5">
              {mode === 'create' ? 'Ajouter un événement' : 'Modifier l’événement'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-2 rounded-xl hover:bg-zinc-100 text-zinc-400 transition-colors disabled:opacity-40"
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 overflow-y-auto flex-1 space-y-5" noValidate>
          <fieldset>
            <legend className={labelCls}>Type *</legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {KIND_ORDER.map((kind) => {
                const meta = KIND_META[kind]
                const selected = form.kind === kind
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setForm((prev) => withKind(prev, kind))}
                    aria-pressed={selected}
                    className={cn(
                      'flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-left ring-1 transition-all',
                      selected
                        ? cn(meta.soft, meta.text, 'ring-2 shadow-sm')
                        : 'bg-white text-zinc-600 ring-zinc-200 hover:ring-zinc-300',
                    )}
                  >
                    <span className={cn('w-2.5 h-2.5 rounded-full flex-shrink-0', meta.dot)} />
                    <span className="leading-tight">{meta.label}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="cal-title" className={labelCls}>
              Titre vu par les parents *
            </label>
            <input
              id="cal-title"
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              maxLength={120}
              placeholder={form.kind === 'PUBLIC_HOLIDAY' ? 'Ex. Fête de l’indépendance' : 'Ex. Vacances de Noël'}
              className={inputCls}
              autoFocus
            />
            {nationalHoliday && (
              <p className="text-[11px] text-zinc-500 mt-1.5">
                Jour férié national : les parents le lisent dans leur langue. Si vous changez le titre
                ou la date, il devient un événement propre à l’école (en français).
              </p>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cal-start" className={labelCls}>
                {form.singleDay ? 'Date *' : 'Du *'}
              </label>
              <input
                id="cal-start"
                type="date"
                value={form.startDate}
                onChange={(e) => set('startDate', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="cal-end" className={labelCls}>
                Au (inclus)
              </label>
              <input
                id="cal-end"
                type="date"
                value={form.singleDay ? form.startDate : form.endDate}
                min={form.startDate}
                disabled={form.singleDay}
                onChange={(e) => set('endDate', e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-zinc-700 -mt-2">
            <input
              type="checkbox"
              checked={form.singleDay}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  singleDay: e.target.checked,
                  endDate: e.target.checked ? prev.startDate : prev.endDate < prev.startDate ? prev.startDate : prev.endDate,
                }))
              }
              className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
            />
            Un seul jour
            {payload && !form.singleDay && (
              <span className="text-xs text-zinc-400">
                · {formatRange(payload.startDate, payload.endDate)} · {durationLabel(payload.startDate, payload.endDate)}
              </span>
            )}
          </label>

          <label
            className={cn(
              'flex items-start gap-3 rounded-xl px-3.5 py-3 ring-1 cursor-pointer transition-colors',
              form.noSchool ? 'bg-rose-50/70 ring-rose-200' : 'bg-zinc-50 ring-zinc-200',
            )}
          >
            <input
              type="checkbox"
              checked={form.noSchool}
              onChange={(e) => setForm((prev) => ({ ...prev, noSchool: e.target.checked, noSchoolTouched: true }))}
              className="mt-0.5 rounded border-zinc-300 text-rose-600 focus:ring-rose-500"
            />
            <span>
              <span className="block text-sm font-semibold text-zinc-900">Pas d’école ces jours-là</span>
              <span className="block text-xs text-zinc-500 mt-0.5 leading-relaxed">
                Les parents sont prévenus la veille, l’accueil n’affiche pas « préparer le sac » et
                l’app refuse les avis d’absence ou de retard ces jours-là.
              </span>
            </span>
          </label>

          <div>
            <label htmlFor="cal-note" className={labelCls}>
              Note pour les parents <span className="font-normal text-zinc-400">(facultatif)</span>
            </label>
            <textarea
              id="cal-note"
              value={form.note}
              onChange={(e) => set('note', e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Ex. Réunion dans la salle polyvalente à 10h."
              className={cn(inputCls, 'resize-none')}
            />
          </div>

          {preview && (
            <div className="rounded-xl bg-emerald-50/70 ring-1 ring-emerald-200 px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                <MessageSquareQuote size={13} />
                Ce que liront les parents · {shortDate(preview.eve)}
              </p>
              <p className="text-sm text-emerald-950 mt-1 font-medium">« {preview.sentence} »</p>
              <p className="text-[11px] text-emerald-800/70 mt-1">
                En lingala, swahili ou anglais, le motif est remplacé par le type traduit.
              </p>
            </div>
          )}

          {overlaps.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 ring-1 ring-amber-200 px-3.5 py-3 text-xs text-amber-950">
              <AlertTriangle size={15} className="text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold">Déjà des jours sans école sur cette période</p>
                <ul className="mt-1 space-y-0.5 text-amber-900/90">
                  {overlaps.slice(0, 3).map((e) => (
                    <li key={e.id}>
                      · {e.title} ({formatRange(e.startDate, e.endDate)})
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-amber-800/80">Vous pouvez enregistrer quand même : le plus court s’affiche aux parents.</p>
              </div>
            </div>
          )}

          {submitted && validation && (
            <p role="alert" className="text-sm text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3.5 py-2.5">
              {validation}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="px-4 py-2.5 text-sm font-medium rounded-xl text-zinc-600 hover:bg-zinc-100 transition-colors disabled:opacity-40"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-colors disabled:opacity-60"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              {mode === 'create' ? 'Ajouter au calendrier' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
