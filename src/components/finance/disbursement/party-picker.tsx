'use client'

import { useEffect, useState } from 'react'
import { Check, Search, UserRound, UsersRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useStaffDirectory } from '@/lib/hooks/use-disbursements'
import { DD_INPUT } from './ui'

export type PartyValue = { mode: 'STAFF'; staffId: number; label: string } | { mode: 'FREE'; name: string }

/**
 * Choix d'une personne : un membre du personnel (recherche) ou un nom saisi librement.
 * `staffOnly` impose le personnel (avance au personnel).
 */
export function PartyPicker({
  value,
  onChange,
  freeLabel,
  staffOnly,
  placeholder = 'Nom ou fonction',
}: {
  value: PartyValue | null
  onChange: (v: PartyValue | null) => void
  freeLabel: string
  staffOnly?: boolean
  placeholder?: string
}) {
  const [mode, setMode] = useState<'STAFF' | 'FREE'>(value?.mode ?? 'STAFF')
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q.trim()), 250)
    return () => window.clearTimeout(t)
  }, [q])
  useEffect(() => {
    if (staffOnly && mode !== 'STAFF') {
      setMode('STAFF')
      onChange(null)
    }
  }, [staffOnly, mode, onChange])

  const staff = useStaffDirectory(debounced, mode === 'STAFF')
  const selectedId = value?.mode === 'STAFF' ? value.staffId : null

  return (
    <div className="space-y-2.5">
      {!staffOnly && (
        <div role="radiogroup" className="inline-flex rounded-xl bg-zinc-100 p-1 text-sm">
          {(
            [
              { id: 'STAFF', label: 'Membre du personnel', icon: UsersRound },
              { id: 'FREE', label: freeLabel, icon: UserRound },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => {
                setMode(m.id)
                onChange(null)
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition',
                mode === m.id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800',
              )}
            >
              <m.icon className="h-3.5 w-3.5" aria-hidden />
              {m.label}
            </button>
          ))}
        </div>
      )}

      {mode === 'FREE' ? (
        <input
          className={DD_INPUT}
          value={value?.mode === 'FREE' ? value.name : ''}
          onChange={(e) => onChange(e.target.value ? { mode: 'FREE', name: e.target.value } : null)}
          placeholder="Nom complet ou entreprise"
          maxLength={120}
        />
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-white">
          <div className="relative border-b border-zinc-100">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-t-xl bg-transparent py-2.5 pl-9 pr-3 text-sm focus:outline-none"
              aria-label="Rechercher dans le personnel"
            />
          </div>
          <ul className="max-h-56 overflow-auto p-1" role="listbox">
            {staff.isLoading && <li className="px-3 py-3 text-sm text-zinc-400">Recherche…</li>}
            {!staff.isLoading && (staff.data ?? []).length === 0 && (
              <li className="px-3 py-3 text-sm text-zinc-400">Aucun membre du personnel trouvé.</li>
            )}
            {(staff.data ?? []).map((s) => {
              const active = s.id === selectedId
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => onChange({ mode: 'STAFF', staffId: s.id, label: s.label })}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition',
                      active ? 'bg-emerald-50 text-emerald-800' : 'text-zinc-700 hover:bg-zinc-50',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{s.label}</span>
                      {s.jobTitle && <span className="block truncate text-xs text-zinc-400">{s.jobTitle}</span>}
                    </span>
                    {active && <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
