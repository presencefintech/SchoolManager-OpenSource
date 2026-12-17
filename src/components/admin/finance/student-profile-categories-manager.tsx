'use client'

import { useState } from 'react'
import { Loader2, Pencil, Plus, Trash2, Users } from 'lucide-react'
import Link from 'next/link'
import {
  useCreateStudentProfileCategory,
  useDeleteStudentProfileCategory,
  useStudentProfileCategories,
  useUpdateStudentProfileCategory,
} from '@/lib/hooks/admin/fee-creation'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import type { StudentProfileCategoryItem } from '@/types/finance'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { canEditCategoryReferential } from '@/lib/admin/student-categories/permissions'
import { describeCategoryError } from '@/lib/admin/student-categories/errors'
import { recognizedSpellings } from '@/lib/admin/student-categories/abbreviations'
import { CategorySpellingsEditor, type SpellingsDraft } from '@/components/admin/student-categories/category-spellings-editor'
import { FINANCE_BTN_PRIMARY, FINANCE_CARD, FINANCE_INPUT, FinanceSectionHeader } from './finance-ui'

const INPUT = cn(FINANCE_INPUT, 'w-full')

/**
 * Catégorie principale de l'élève (Ancien, Nouveau…) : une par élève, choisie à l'import et à
 * l'inscription, utilisée par les prix par catégorie de « Créer un frais ».
 * Facultatif : une école à tarif unique n'a que « Standard ».
 */
export function StudentProfileCategoriesManager() {
  const toast = useToast()
  const { user } = useAuth()
  const canEdit = canEditCategoryReferential(user?.role)
  const { data: categories = [], isLoading, isError, error } = useStudentProfileCategories()
  const create = useCreateStudentProfileCategory()
  const update = useUpdateStudentProfileCategory()
  const remove = useDeleteStudentProfileCategory()
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [toDelete, setToDelete] = useState<StudentProfileCategoryItem | null>(null)

  async function add() {
    const trimmed = name.trim()
    if (!trimmed) return
    try {
      const created = await create.mutateAsync({ name: trimmed })
      toast.success('Catégorie créée', created.name)
      setName('')
    } catch (err) {
      toast.error('Échec', getApiErrorMessage(err))
    }
  }

  async function saveSpellings(cat: StudentProfileCategoryItem, draft: SpellingsDraft) {
    if (update.isPending) return
    try {
      await update.mutateAsync({
        id: cat.id,
        ...(draft.name !== cat.name ? { name: draft.name } : {}),
        abbreviation: draft.abbreviation,
        aliases: draft.aliases,
      })
      toast.success('Catégorie enregistrée', draft.name)
      setEditingId(null)
    } catch (err) {
      const view = describeCategoryError(err)
      toast.error(view.title, view.message)
    }
  }

  async function del(cat: StudentProfileCategoryItem) {
    try {
      await remove.mutateAsync(cat.id)
      toast.success('Catégorie supprimée', cat.name)
    } catch (err) {
      toast.error('Suppression impossible', getApiErrorMessage(err))
    } finally {
      setToDelete(null)
    }
  }

  return (
    <section className={cn(FINANCE_CARD, 'overflow-hidden')}>
      <FinanceSectionHeader
        icon={Users}
        tone="emerald"
        title="Catégories d’élèves (prix par catégorie)"
        subtitle={
          <>
            Une catégorie par élève (ex. Ancien, Nouveau), choisie à l’import et à l’inscription. Elle sert aux
            prix par catégorie de « Créer un frais ». Facultatif : sans autre catégorie que Standard, tous les
            élèves paient le tarif de leur classe.
          </>
        }
      />
      <div className="p-5 space-y-4">
      {isError && <p className="text-xs text-red-600">{getApiErrorMessage(error)}</p>}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-11 animate-pulse rounded-lg bg-zinc-100" />)}
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200/70">
          {categories.map((cat) => (
            <li key={cat.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm hover:bg-zinc-50/50">
              {editingId === cat.id ? (
                <CategorySpellingsEditor
                  category={{ ...cat, abbreviation: cat.abbreviation ?? null, aliases: cat.aliases ?? [] }}
                  categories={categories}
                  saving={update.isPending}
                  onSave={(draft) => void saveSpellings(cat, draft)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-zinc-800">
                      {cat.name}
                      {cat.abbreviation && (
                        <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700">{cat.abbreviation}</span>
                      )}
                      {cat.isSystem && (
                        <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500">
                          par défaut · tarif de la classe
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500" title={recognizedSpellings(cat).join(' · ')}>
                      Import : {recognizedSpellings(cat).join(' · ')}
                    </p>
                  </div>
                  <span className="flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 ring-1 ring-emerald-100">
                      {cat.studentCount} élève(s)
                    </span>
                    {(cat.needsReviewCount ?? 0) > 0 && (
                      <Link
                        href="/admin/categories?onglet=a-verifier"
                        className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
                      >
                        {cat.needsReviewCount} à vérifier
                      </Link>
                    )}
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-medium ring-1',
                        !cat.isSystem && cat.gridRuleCount === 0 && cat.discountPolicyCount === 0 && cat.studentCount > 0
                          ? 'bg-red-50 text-red-700 ring-red-200'
                          : 'bg-zinc-50 text-zinc-600 ring-zinc-100',
                      )}
                      title={
                        !cat.isSystem && cat.gridRuleCount === 0 && cat.discountPolicyCount === 0 && cat.studentCount > 0
                          ? 'Aucun prix : ces élèves paient le tarif de la catégorie par défaut'
                          : undefined
                      }
                    >
                      {cat.gridRuleCount} prix
                    </span>
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setEditingId(cat.id)}
                      aria-label={`Modifier ${cat.name} (nom, abréviation, écritures)`}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-50 hover:text-zinc-700"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                  {canEdit && !cat.isSystem && (
                    <button
                      type="button"
                      onClick={() => setToDelete(cat)}
                      aria-label={`Supprimer ${cat.name}`}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void add()}
          placeholder="Nouvelle catégorie (ex. Ancien, Nouveau)"
          aria-label="Nom de la nouvelle catégorie"
          className={INPUT}
        />
        <button
          type="button"
          onClick={() => void add()}
          disabled={!name.trim() || create.isPending}
          className={cn(FINANCE_BTN_PRIMARY, 'shrink-0 px-4')}
        >
          {create.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          Ajouter
        </button>
      </div>}
      </div>
      <ConfirmDialog
        open={toDelete != null}
        title="Supprimer cette catégorie d’élèves ?"
        description="Possible seulement si aucun élève ni aucun prix n’y est rattaché ; sinon la suppression est refusée."
        impact={toDelete ? [`Catégorie : ${toDelete.name}`, `${toDelete.studentCount} élève(s) · ${toDelete.gridRuleCount} prix`] : []}
        confirmLabel="Supprimer"
        variant="danger"
        loading={remove.isPending}
        onConfirm={() => { if (toDelete) void del(toDelete) }}
        onCancel={() => setToDelete(null)}
      />
    </section>
  )
}
