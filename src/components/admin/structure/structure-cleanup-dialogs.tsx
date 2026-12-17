'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowRight, Loader2 } from 'lucide-react'
import {
  useDeleteStructure, useMergeStructure, useStructureMergePreview, useStructureUsage,
} from '@/lib/hooks/use-admin'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { findSimilarLabel } from '@/lib/utils/similar-label.util'
import type { StructureKind, StructureMergePreview, StructureUsageKind } from '@/types/admin'

export interface StructureCleanupTarget {
  kind: StructureKind
  id: number
  name: string
  /** Section de l'option (affichage). */
  sectionName?: string
  /** Cibles possibles d'une fusion : autres sections, ou options de la même section. */
  candidates: { id: number; name: string }[]
}

const word = (kind: StructureKind) => (kind === 'section' ? 'la section' : 'l’option')

const COUNT_LABELS: Partial<Record<StructureUsageKind, [string, string]>> = {
  classes: ['classe', 'classes'],
  students: ['élève', 'élèves'],
  feeRules: ['règle de frais', 'règles de frais'],
  subjectDomains: ['matière', 'matières'],
  evaluationSlots: ['créneau d’évaluation', 'créneaux d’évaluation'],
  directors: ['affectation de directeur', 'affectations de directeur'],
  announcements: ['annonce', 'annonces'],
  parentMeetings: ['réunion de parents', 'réunions de parents'],
}

function countsLine(counts: StructureMergePreview['counts']) {
  const parts = (Object.keys(COUNT_LABELS) as StructureUsageKind[])
    .filter((k) => (counts[k] ?? 0) > 0)
    .map((k) => {
      const n = counts[k] as number
      const [one, many] = COUNT_LABELS[k] as [string, string]
      return `${n} ${n > 1 ? many : one}`
    })
  return parts.length ? parts.join(' · ') : 'Rien à déplacer'
}

function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 mx-4 max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
        {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
        <div className="mt-5 space-y-4">{children}</div>
      </div>
    </div>
  )
}

function Footer({ onClose, children }: { onClose: () => void; children?: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-zinc-50">
        {children ? 'Annuler' : 'Fermer'}
      </button>
      {children}
    </div>
  )
}

const dangerBtn = 'flex-1 px-4 py-2 rounded-xl bg-red-600 text-sm text-white font-medium hover:bg-red-700 disabled:opacity-50'
const primaryBtn = 'flex-1 px-4 py-2 rounded-xl bg-emerald-600 text-sm text-white font-medium hover:bg-emerald-700 disabled:opacity-50'

/** Suppression : uniquement si rien n'est rattaché ; sinon on explique et on propose la fusion. */
export function DeleteStructureDialog({ target, onClose, onMergeInstead }: {
  target: StructureCleanupTarget
  onClose: () => void
  onMergeInstead: () => void
}) {
  const toast = useToast()
  const usage = useStructureUsage(target.kind, target.id)
  const remove = useDeleteStructure()
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    setError(null)
    try {
      await remove.mutateAsync({ kind: target.kind, id: target.id })
      toast.success('Suppression effectuée', `« ${target.name} » a été supprimée.`)
      onClose()
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  return (
    <Shell title={`Supprimer ${word(target.kind)} « ${target.name} »`} subtitle={target.sectionName ? `Section ${target.sectionName}` : undefined}>
      {usage.isLoading && (
        <p className="flex items-center gap-2 text-sm text-zinc-500"><Loader2 size={14} className="animate-spin" /> Vérification…</p>
      )}
      {usage.error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{getApiErrorMessage(usage.error)}</p>}

      {usage.data && !usage.data.deletable && (
        <>
          <div className="rounded-lg bg-amber-50 border border-amber-100 px-3 py-2 text-xs text-amber-900 space-y-1">
            <p className="font-medium">Impossible de supprimer : des données y sont encore rattachées.</p>
            <ul className="list-disc pl-4">
              {usage.data.blockers.map((b) => <li key={b.kind}>{b.label}</li>)}
            </ul>
            <p>Les supprimer ferait perdre leur rattachement (une règle de frais ou une annonce deviendrait valable pour toute l’école).</p>
          </div>
          <Footer onClose={onClose}>
            {target.candidates.length > 0 && (
              <button type="button" onClick={onMergeInstead} className={primaryBtn}>Fusionner avec…</button>
            )}
          </Footer>
        </>
      )}

      {usage.data?.deletable && (
        <>
          <p className="text-sm text-zinc-700">
            Rien n’y est rattaché.
            {target.kind === 'section' && (usage.data.counts.options ?? 0) > 0 &&
              ` Ses ${usage.data.counts.options} option(s), vides elles aussi, seront supprimées.`}
          </p>
          {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <Footer onClose={onClose}>
            <button type="button" onClick={confirm} disabled={remove.isPending} className={dangerBtn}>
              {remove.isPending ? 'Suppression…' : 'Supprimer'}
            </button>
          </Footer>
        </>
      )}

      {usage.error && <Footer onClose={onClose} />}
    </Shell>
  )
}

/** Fusion : la source (target.id) est absorbée par la cible choisie, puis supprimée. */
export function MergeStructureDialog({ target, onClose }: { target: StructureCleanupTarget; onClose: () => void }) {
  const toast = useToast()
  const suggested = useMemo(() => findSimilarLabel(target.name, target.candidates), [target])
  const [targetId, setTargetId] = useState<number | null>(suggested?.id ?? null)
  const [understood, setUnderstood] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const preview = useStructureMergePreview(target.kind, target.id, targetId)
  const merge = useMergeStructure()
  const into = target.candidates.find((c) => c.id === targetId)
  const p = preview.data

  async function confirm() {
    if (!into) return
    setError(null)
    try {
      await merge.mutateAsync({ kind: target.kind, id: target.id, targetId: into.id })
      toast.success('Fusion effectuée', `Tout ce qui était dans « ${target.name} » est maintenant dans « ${into.name} ».`)
      onClose()
    } catch (err) {
      setError(getApiErrorMessage(err))
      void preview.refetch()
    }
  }

  return (
    <Shell
      title={`Fusionner ${word(target.kind)} « ${target.name} »`}
      subtitle={target.kind === 'option'
        ? `Avec une autre option de ${target.sectionName ?? 'la même section'}. Pour une autre section, déplacez d’abord l’option.`
        : 'Avec une autre section du même cycle.'}
    >
      <div>
        <label htmlFor="merge-target" className="block text-xs font-medium text-zinc-500 mb-1">Garder</label>
        <select
          id="merge-target"
          value={targetId ?? ''}
          onChange={(e) => { setTargetId(e.target.value ? Number(e.target.value) : null); setUnderstood(false) }}
          className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
        >
          <option value="">Choisir…</option>
          {target.candidates.map((c) => (
            <option key={c.id} value={c.id}>{c.name}{suggested?.id === c.id ? ' (nom proche)' : ''}</option>
          ))}
        </select>
        {target.candidates.length === 0 && (
          <p className="text-xs text-amber-700 mt-1">
            {target.kind === 'option' ? 'Aucune autre option dans cette section.' : 'Aucune autre section.'}
          </p>
        )}
      </div>

      {into && (
        <p className="flex items-center gap-2 text-sm text-zinc-700">
          <span className="line-through text-zinc-400">{target.name}</span>
          <ArrowRight size={14} className="text-zinc-400" />
          <span className="font-medium">{into.name}</span>
        </p>
      )}

      {preview.isFetching && (
        <p className="flex items-center gap-2 text-sm text-zinc-500"><Loader2 size={14} className="animate-spin" /> Calcul de l’aperçu…</p>
      )}
      {preview.error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{getApiErrorMessage(preview.error)}</p>}

      {p && !preview.isFetching && (
        <div className="rounded-lg bg-zinc-50 border border-zinc-100 px-3 py-2 text-xs text-zinc-600 space-y-1.5">
          <p><span className="font-medium text-zinc-800">Passe dans « {p.target.name} » :</span> {countsLine(p.counts)}.</p>
          {p.options && p.options.merged.length > 0 && (
            <p>Options réunies avec leur homonyme : {p.options.merged.map((m) => `${m.from} → ${m.into}`).join(', ')}.</p>
          )}
          {p.options && p.options.moved.length > 0 && <p>Options déplacées telles quelles : {p.options.moved.join(', ')}.</p>}
          <p>Les montants déjà facturés et les bulletins émis ne changent pas.</p>
        </div>
      )}

      {p && !preview.isFetching && p.conflicts.length > 0 && (
        <div className="rounded-lg bg-amber-50 border border-amber-100 px-3 py-2 text-xs text-amber-900 space-y-1">
          <p className="flex items-center gap-1.5 font-medium"><AlertTriangle size={13} /> À régler avant de fusionner :</p>
          <ul className="list-disc pl-4">{p.conflicts.map((c, i) => <li key={i}>{c.label}</li>)}</ul>
        </div>
      )}

      {p?.canMerge && !preview.isFetching && (
        <label className="flex items-start gap-2 text-xs text-zinc-700">
          <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-0.5" />
          <span>Je comprends que « {target.name} » sera supprimée et que cette fusion ne peut pas être annulée.</span>
        </label>
      )}

      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

      <Footer onClose={onClose}>
        <button
          type="button"
          onClick={confirm}
          disabled={!p?.canMerge || !understood || preview.isFetching || merge.isPending}
          className={dangerBtn}
        >
          {merge.isPending ? 'Fusion…' : 'Fusionner'}
        </button>
      </Footer>
    </Shell>
  )
}
