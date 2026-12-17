'use client'

import { useMemo, useState } from 'react'
import { CheckCheck, Loader2, RotateCcw, Search, ShieldCheck, Shuffle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToast } from '@/providers/toast-provider'
import { useClasses } from '@/lib/hooks/admin/classes'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { describeCategoryError } from '@/lib/admin/student-categories/errors'
import { useCategoryReviewList, useConfirmCategories, useMarkForReview } from '@/lib/admin/student-categories/hooks'
import { MAX_BATCH, categoryLabel } from '@/lib/admin/student-categories/review-logic'
import type { UnpricedEntry } from '@/lib/admin/student-categories/unpriced'
import { NeedsReviewBadge, UnpricedBadge } from './category-alerts'
import { ChangeCategoryDialog } from './change-category-dialog'

const PAGE_SIZE = 50

/**
 * File « à vérifier » : élèves dont la catégorie vient d'un import (provisoire). Le secrétariat
 * confirme la catégorie actuelle ou la change, par lots d'au plus 100 élèves (une classe).
 */
export function ReviewQueue({
  canMark,
  unpriced,
}: {
  canMark: boolean
  unpriced: Map<number, UnpricedEntry>
}) {
  const toast = useToast()
  const { data: classes = [] } = useClasses()
  const [classId, setClassId] = useState<number | undefined>()
  const [search, setSearch] = useState('')
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(true)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [changing, setChanging] = useState<number[] | null>(null)
  const [confirmingIds, setConfirmingIds] = useState<number[] | null>(null)
  const [markingClass, setMarkingClass] = useState(false)

  const query = useCategoryReviewList({ classId, search: search.trim() || undefined, onlyNeedsReview, page, pageSize: PAGE_SIZE })
  const confirm = useConfirmCategories()
  const mark = useMarkForReview()
  const items = useMemo(() => query.data?.items ?? [], [query.data])
  const total = query.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const allOnPage = items.length > 0 && items.every((i) => selected.has(i.studentId))

  const resetSelection = () => setSelected(new Set())
  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size < MAX_BATCH) next.add(id)
      else toast.warning('Sélection pleine', `Au plus ${MAX_BATCH} élèves à la fois.`)
      return next
    })
  const togglePage = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (allOnPage) items.forEach((i) => next.delete(i.studentId))
      else for (const i of items) if (next.size < MAX_BATCH) next.add(i.studentId)
      return next
    })

  const doConfirm = () => {
    if (!confirmingIds || confirm.isPending) return
    confirm.mutate(
      { studentIds: confirmingIds },
      {
        onSuccess: ({ confirmed }) => {
          toast.success('Catégories confirmées', `${confirmed} élève(s) ne sont plus « à vérifier ».`)
          setConfirmingIds(null)
          resetSelection()
        },
        onError: (err) => {
          const v = describeCategoryError(err)
          toast.error(v.title, v.message)
          setConfirmingIds(null)
        },
      },
    )
  }

  const doMarkClass = () => {
    if (classId == null || mark.isPending) return
    mark.mutate(
      { classId },
      {
        onSuccess: ({ marked }) => {
          toast.success('Classe remise « à vérifier »', `${marked} élève(s) à revoir. Aucun frais n’a changé.`)
          setMarkingClass(false)
        },
        onError: (err) => {
          const v = describeCategoryError(err)
          toast.error(v.title, v.message)
          setMarkingClass(false)
        },
      },
    )
  }

  const selectedIds = [...selected]
  const className = classes.find((c: { id: number }) => c.id === classId)?.name as string | undefined

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center">
        <select
          value={classId ?? ''}
          onChange={(e) => {
            setClassId(e.target.value ? Number(e.target.value) : undefined)
            setPage(1)
            resetSelection()
          }}
          aria-label="Classe"
          className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
        >
          <option value="">Toutes les classes</option>
          {classes.map((c: { id: number; name: string }) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="relative flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Nom ou matricule"
            aria-label="Rechercher un élève"
            className="w-full rounded-xl border border-line bg-surface py-2 pl-8 pr-3 text-sm text-ink"
          />
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[rgb(var(--pf-accent))]"
            checked={onlyNeedsReview}
            onChange={(e) => {
              setOnlyNeedsReview(e.target.checked)
              setPage(1)
              resetSelection()
            }}
          />
          Seulement « à vérifier »
        </label>
        {canMark && classId != null && (
          <button
            type="button"
            onClick={() => setMarkingClass(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-ink hover:border-brand/40"
          >
            <RotateCcw size={13} /> Revoir toute la classe
          </button>
        )}
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-10 flex flex-col gap-2 rounded-2xl border border-brand/30 bg-[rgb(var(--pf-accent-soft))] px-4 py-2.5 shadow-sm sm:flex-row sm:items-center">
          <p className="flex-1 text-sm font-semibold text-ink">
            {selected.size} élève{selected.size > 1 ? 's' : ''} sélectionné{selected.size > 1 ? 's' : ''}
            <button type="button" onClick={resetSelection} className="ml-3 text-xs font-medium text-muted underline">
              Tout désélectionner
            </button>
          </p>
          <button
            type="button"
            onClick={() => setConfirmingIds(selectedIds)}
            disabled={confirm.isPending}
            className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40"
          >
            <CheckCheck size={13} /> Confirmer la catégorie actuelle
          </button>
          <button
            type="button"
            onClick={() => setChanging(selectedIds)}
            className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            <Shuffle size={13} /> Changer de catégorie…
          </button>
        </div>
      )}

      {query.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-surface ring-1 ring-line" />
          ))}
        </div>
      ) : query.isError ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {describeCategoryError(query.error).message}{' '}
          <button type="button" className="font-semibold underline" onClick={() => void query.refetch()}>
            Réessayer
          </button>
        </p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
          <ShieldCheck className="h-8 w-8 text-emerald-600" />
          <p className="mt-2 text-sm font-semibold text-ink">
            {onlyNeedsReview ? 'Aucun élève à vérifier' : 'Aucun élève trouvé'}
          </p>
          <p className="mt-1 text-xs text-muted">
            {onlyNeedsReview ? 'Toutes les catégories de ce périmètre ont été confirmées.' : 'Modifiez la recherche ou la classe.'}
          </p>
        </div>
      ) : (
        <div className={cn('overflow-x-auto rounded-2xl border border-line bg-surface', query.isFetching && 'opacity-70')}>
          <table className="min-w-full text-sm">
            <thead className="bg-canvas text-left text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="Sélectionner la page"
                    className="h-4 w-4 accent-[rgb(var(--pf-accent))]"
                    checked={allOnPage}
                    onChange={togglePage}
                  />
                </th>
                <th className="px-3 py-2">Élève</th>
                <th className="px-3 py-2">Classe</th>
                <th className="px-3 py-2">Catégorie</th>
                <th className="px-3 py-2">Statut</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((s) => {
                const gap = unpriced.get(s.studentId)
                return (
                  <tr key={s.studentId} className={cn(selected.has(s.studentId) && 'bg-[rgb(var(--pf-accent-soft))]/50')}>
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        aria-label={`Sélectionner ${s.fullName}`}
                        className="h-4 w-4 accent-[rgb(var(--pf-accent))]"
                        checked={selected.has(s.studentId)}
                        onChange={() => toggle(s.studentId)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <p className="font-medium text-ink">{s.fullName}</p>
                      <p className="text-[11px] text-muted">{s.matricule ?? '—'}</p>
                    </td>
                    <td className="px-3 py-2 text-xs text-ink">{s.className ?? '—'}</td>
                    <td className="px-3 py-2 text-xs font-medium text-ink">{categoryLabel(s.category)}</td>
                    <td className="space-x-1 px-3 py-2">
                      {s.needsReview && <NeedsReviewBadge />}
                      {gap && <UnpricedBadge entry={gap} />}
                      {s.pendingRequest && (
                        <span
                          className="inline-flex rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-inset ring-sky-200"
                          title={`Demande en attente : ${categoryLabel(s.pendingRequest.toCategory)}`}
                        >
                          demande → {s.pendingRequest.toCategory.abbreviation ?? s.pendingRequest.toCategory.name}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setChanging([s.studentId])}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        Changer
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            {total} élève(s) · page {page}/{pages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || query.isFetching}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-line bg-surface px-3 py-1 font-semibold text-ink disabled:opacity-40"
            >
              Précédent
            </button>
            <button
              type="button"
              disabled={page >= pages || query.isFetching}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-line bg-surface px-3 py-1 font-semibold text-ink disabled:opacity-40"
            >
              {query.isFetching ? <Loader2 size={12} className="animate-spin" /> : 'Suivant'}
            </button>
          </div>
        </div>
      )}

      {changing && (
        <ChangeCategoryDialog
          studentIds={changing}
          onClose={() => {
            setChanging(null)
            resetSelection()
          }}
        />
      )}

      <ConfirmDialog
        open={confirmingIds != null}
        title="Confirmer la catégorie actuelle ?"
        description="Les élèves sélectionnés gardent leur catégorie et ne sont plus « à vérifier ». Aucun frais ne change."
        impact={confirmingIds ? [`${confirmingIds.length} élève(s)`] : []}
        confirmLabel="Confirmer"
        loading={confirm.isPending}
        onConfirm={doConfirm}
        onCancel={() => !confirm.isPending && setConfirmingIds(null)}
      />
      <ConfirmDialog
        open={markingClass}
        title="Remettre toute la classe « à vérifier » ?"
        description="Chaque élève actif de la classe devra être confirmé ou corrigé. Aucun frais ne change."
        impact={className ? [`Classe : ${className}`] : []}
        confirmLabel="Remettre à vérifier"
        loading={mark.isPending}
        onConfirm={doMarkClass}
        onCancel={() => !mark.isPending && setMarkingClass(false)}
      />
    </div>
  )
}
