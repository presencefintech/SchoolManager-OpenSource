'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Pencil, Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { cleanLabel } from '@/lib/education-levels/education-levels.utils'
import {
  useCreateEducationCycle,
  useCreateEducationLevel,
  useUpdateEducationCycle,
  useUpdateEducationLevel,
} from '@/lib/hooks/admin/education-levels'
import type { EducationCycle, EducationLabelPayload, EducationScope } from '@/types/education-levels'

const CARD =
  'rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.08)]'
const ICON_BTN =
  'inline-flex items-center justify-center w-7 h-7 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors'

type Notify = (text: string, tone?: 'ok' | 'error') => void

/** Libellé modifiable sur place (Entrée = valider, Échap = annuler). */
function EditableLabel({
  value,
  canEdit,
  onSave,
  className,
}: {
  value: string
  canEdit: boolean
  onSave: (label: string) => Promise<void>
  className?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)

  async function submit() {
    const label = cleanLabel(draft)
    if (!label || label === value) {
      setEditing(false)
      return
    }
    setSaving(true)
    try {
      await onSave(label)
      setEditing(false)
    } catch {
      // Message déjà affiché ; on garde la saisie pour la corriger.
    } finally {
      setSaving(false)
    }
  }

  if (!editing) {
    return (
      <span className={cn('inline-flex items-center gap-1.5 min-w-0', className)}>
        <span className="truncate">{value}</span>
        {canEdit && (
          <button
            type="button"
            aria-label={`Renommer « ${value} »`}
            className={ICON_BTN}
            onClick={() => {
              setDraft(value)
              setEditing(true)
            }}
          >
            <Pencil size={13} />
          </button>
        )}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 min-w-0">
      <input
        autoFocus
        value={draft}
        maxLength={120}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void submit()
          if (e.key === 'Escape') setEditing(false)
        }}
        className="h-8 w-56 max-w-full rounded-md border border-zinc-300 px-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
      />
      <button type="button" aria-label="Valider" className={ICON_BTN} disabled={saving} onClick={() => void submit()}>
        <Check size={14} />
      </button>
      <button type="button" aria-label="Annuler" className={ICON_BTN} onClick={() => setEditing(false)}>
        <X size={14} />
      </button>
    </span>
  )
}

/** Champ « ajouter » : un libellé, Entrée ou bouton. */
function AddInline({ placeholder, onAdd }: { placeholder: string; onAdd: (label: string) => Promise<void> }) {
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit() {
    const label = cleanLabel(draft)
    if (!label) return
    setSaving(true)
    try {
      await onAdd(label)
      setDraft('')
    } catch {
      // Message déjà affiché ; on garde la saisie pour la corriger.
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <input
        value={draft}
        maxLength={120}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void submit()
        }}
        className="h-9 flex-1 min-w-0 rounded-lg border border-zinc-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
      />
      <button
        type="button"
        disabled={saving || !cleanLabel(draft)}
        onClick={() => void submit()}
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-40"
      >
        <Plus size={14} />
        Ajouter
      </button>
    </div>
  )
}

/** Nouvel ordre 10, 20, 30… après avoir déplacé l'élément `index` de `delta` (−1 ou +1). */
function reorder<T extends { id: number; sortOrder: number }>(items: T[], index: number, delta: -1 | 1) {
  const list = [...items]
  const target = index + delta
  if (target < 0 || target >= list.length) return []
  ;[list[index], list[target]] = [list[target], list[index]]
  return list
    .map((item, i) => ({ id: item.id, sortOrder: (i + 1) * 10, before: item.sortOrder }))
    .filter((item) => item.sortOrder !== item.before)
}

/**
 * Cycles et niveaux : ajouter, renommer, ordonner, désactiver.
 * Même écran pour le référentiel de l'école et pour le modèle national (super-admin).
 * Le serveur refuse de désactiver un cycle ou un niveau encore utilisé par des classes.
 */
export function EducationReferentialEditor({
  scope,
  cycles,
  canManage,
  notify,
}: {
  scope: EducationScope
  cycles: EducationCycle[]
  canManage: boolean
  notify: Notify
}) {
  const createCycle = useCreateEducationCycle(scope)
  const updateCycle = useUpdateEducationCycle(scope)
  const createLevel = useCreateEducationLevel(scope)
  const updateLevel = useUpdateEducationLevel(scope)

  const sortedCycles = [...cycles].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)

  async function run(action: () => Promise<unknown>, ok?: string) {
    try {
      await action()
      if (ok) notify(ok)
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
      throw err
    }
  }

  async function patchCycle(id: number, payload: EducationLabelPayload, ok?: string) {
    await run(() => updateCycle.mutateAsync({ id, payload }), ok)
  }

  async function patchLevel(id: number, payload: EducationLabelPayload, ok?: string) {
    await run(() => updateLevel.mutateAsync({ id, payload }), ok)
  }

  async function moveCycle(index: number, delta: -1 | 1) {
    for (const change of reorder(sortedCycles, index, delta)) {
      await patchCycle(change.id, { sortOrder: change.sortOrder }).catch(() => undefined)
    }
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <div className={cn(CARD, 'p-4')}>
          <p className="text-sm font-medium text-zinc-800 mb-2">Nouveau cycle</p>
          <AddInline
            placeholder="Ex. Humanités"
            onAdd={(label) => run(() => createCycle.mutateAsync({ label }), `Cycle « ${label} » ajouté`)}
          />
        </div>
      )}

      {sortedCycles.length === 0 && (
        <div className={cn(CARD, 'p-6 text-sm text-zinc-500 text-center')}>
          Aucun cycle pour le moment.
        </div>
      )}

      {sortedCycles.map((cycle, cycleIndex) => {
        const levels = [...cycle.levels].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
        const classCount = levels.reduce((sum, level) => sum + level.classCount, 0)
        return (
          <section key={cycle.id} className={cn(CARD, 'p-4', !cycle.isActive && 'opacity-70')}>
            <header className="flex flex-wrap items-center gap-2 justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <EditableLabel
                  value={cycle.label}
                  canEdit={canManage}
                  className="text-base font-semibold text-zinc-900"
                  onSave={(label) => patchCycle(cycle.id, { label }, 'Cycle renommé')}
                />
                {!cycle.isActive && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">
                    Désactivé
                  </span>
                )}
                {scope === 'school' && (
                  <span className="text-xs text-zinc-500">
                    {classCount} classe{classCount > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              {canManage && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Monter"
                    className={ICON_BTN}
                    disabled={cycleIndex === 0}
                    onClick={() => void moveCycle(cycleIndex, -1)}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label="Descendre"
                    className={ICON_BTN}
                    disabled={cycleIndex === sortedCycles.length - 1}
                    onClick={() => void moveCycle(cycleIndex, 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 h-7 px-2 rounded-md text-xs font-medium text-zinc-600 hover:bg-zinc-100"
                    onClick={() =>
                      void patchCycle(
                        cycle.id,
                        { isActive: !cycle.isActive },
                        cycle.isActive ? 'Cycle désactivé' : 'Cycle réactivé',
                      ).catch(() => undefined)
                    }
                  >
                    {cycle.isActive ? <EyeOff size={13} /> : <Eye size={13} />}
                    {cycle.isActive ? 'Désactiver' : 'Réactiver'}
                  </button>
                </div>
              )}
            </header>

            <ul className="mt-3 divide-y divide-zinc-100 rounded-xl border border-zinc-100">
              {levels.length === 0 && <li className="px-3 py-2.5 text-sm text-zinc-500">Aucun niveau.</li>}
              {levels.map((level, levelIndex) => (
                <li
                  key={level.id}
                  className={cn('flex flex-wrap items-center gap-2 justify-between px-3 py-2', !level.isActive && 'opacity-60')}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <EditableLabel
                      value={level.label}
                      canEdit={canManage}
                      className="text-sm text-zinc-800"
                      onSave={(label) => patchLevel(level.id, { label }, 'Niveau renommé')}
                    />
                    {!level.isActive && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">Désactivé</span>
                    )}
                    {scope === 'school' && level.classCount > 0 && (
                      <span className="text-xs text-zinc-500">
                        {level.classCount} classe{level.classCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Monter"
                        className={ICON_BTN}
                        disabled={levelIndex === 0}
                        onClick={() =>
                          void (async () => {
                            for (const change of reorder(levels, levelIndex, -1)) {
                              await patchLevel(change.id, { sortOrder: change.sortOrder }).catch(() => undefined)
                            }
                          })()
                        }
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label="Descendre"
                        className={ICON_BTN}
                        disabled={levelIndex === levels.length - 1}
                        onClick={() =>
                          void (async () => {
                            for (const change of reorder(levels, levelIndex, 1)) {
                              await patchLevel(change.id, { sortOrder: change.sortOrder }).catch(() => undefined)
                            }
                          })()
                        }
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={level.isActive ? 'Désactiver' : 'Réactiver'}
                        className={ICON_BTN}
                        onClick={() =>
                          void patchLevel(
                            level.id,
                            { isActive: !level.isActive },
                            level.isActive ? 'Niveau désactivé' : 'Niveau réactivé',
                          ).catch(() => undefined)
                        }
                      >
                        {level.isActive ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>

            {canManage && cycle.isActive && (
              <div className="mt-3">
                <AddInline
                  placeholder="Nouveau niveau, ex. 4e année"
                  onAdd={(label) =>
                    run(() => createLevel.mutateAsync({ cycleId: cycle.id, label }), `Niveau « ${label} » ajouté`)
                  }
                />
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
