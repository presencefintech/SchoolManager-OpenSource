'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Loader2, Search, Users } from 'lucide-react'
import { studentsApi } from '@/lib/admin/api/students.api'
import { formatPhone } from '@/lib/admin/families/family-anomalies'
import { cn } from '@/lib/utils'
import { ProfileModal } from '../profile-ui'
import { ACCENT_SOFT, GUARDIAN_BTN_PRIMARY, GUARDIAN_BTN_SECONDARY, GUARDIAN_INPUT, initials } from './guardian-ui'

type Props = {
  studentId: number
  pending: boolean
  onConfirm: (siblingStudentId: number) => void
  onCancel: () => void
}

/** Recherche d'un élève de l'école, aperçu de ses parents, puis rattachement. */
export function LinkSiblingDialog({ studentId, pending, onConfirm, onCancel }: Props) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<{ id: number; name: string; className?: string | null } | null>(null)
  const term = search.trim()

  const results = useQuery({
    queryKey: ['admin', 'students', 'sibling-search', term],
    queryFn: () => studentsApi.list({ search: term, limit: 8 }),
    enabled: term.length >= 2,
    staleTime: 30_000,
  })

  const preview = useQuery({
    queryKey: ['admin', 'students', selected?.id, 'guardians'],
    queryFn: () => studentsApi.listGuardians(selected!.id),
    enabled: selected != null,
  })

  const candidates = (results.data?.data ?? []).filter((s) => s.id !== studentId)

  return (
    <ProfileModal
      icon={Users}
      title="Relier à un frère / une sœur"
      subtitle="Les parents de l’élève choisi seront aussi reliés à cet élève."
      onClose={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={GUARDIAN_BTN_SECONDARY} onClick={onCancel}>Annuler</button>
          <button
            type="button"
            className={GUARDIAN_BTN_PRIMARY}
            disabled={!selected || pending || (preview.data?.length ?? 0) === 0}
            onClick={() => selected && onConfirm(selected.id)}
          >
            {pending && <Loader2 size={13} className="animate-spin" />}
            Relier les parents
          </button>
        </div>
      }
    >
      <label className="relative block">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          autoFocus
          className={cn(GUARDIAN_INPUT, 'pl-9')}
          placeholder="Nom de l’élève (au moins 2 lettres)"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setSelected(null)
          }}
        />
      </label>

      {term.length >= 2 && !selected && (
        <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
          {results.isLoading && <li className="h-12 animate-pulse rounded-xl bg-zinc-100" />}
          {!results.isLoading && candidates.length === 0 && (
            <li className="rounded-xl border border-dashed border-zinc-200 px-3 py-4 text-center text-xs text-zinc-500">
              Aucun élève trouvé dans l’école.
            </li>
          )}
          {candidates.map((s) => {
            const name = `${s.lastName} ${s.firstName}`.trim()
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setSelected({ id: s.id, name, className: s.className })}
                  className="flex w-full items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-left transition-colors hover:border-brand/50 hover:bg-brand/5"
                >
                  <span className={cn('flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold', ACCENT_SOFT)}>
                    {initials(s.firstName, s.lastName)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-zinc-900">{name}</span>
                    {s.className && <span className="text-xs text-zinc-500">{s.className}</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {selected && (
        <div className="mt-4 rounded-xl border border-brand/30 bg-brand/5 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <Check size={15} className="text-brand" /> {selected.name}
            {selected.className && <span className="font-normal text-zinc-500">· {selected.className}</span>}
          </p>
          <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-zinc-500">Parents qui seront reliés</p>
          {preview.isLoading ? (
            <div className="mt-2 h-10 animate-pulse rounded-lg bg-white" />
          ) : (preview.data?.length ?? 0) === 0 ? (
            <p className="mt-2 text-xs text-red-600">Cet élève n’a aucun parent enregistré : rien à relier.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {preview.data!.map((g) => (
                <li key={g.parentId ?? g.phone} className="text-sm text-zinc-700">
                  {g.firstName} {g.lastName} <span className="text-zinc-400">· {formatPhone(g.phone)}</span>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="mt-3 text-xs font-medium text-brand hover:underline" onClick={() => setSelected(null)}>
            Choisir un autre élève
          </button>
        </div>
      )}
    </ProfileModal>
  )
}
