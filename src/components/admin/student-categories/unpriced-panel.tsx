'use client'

import Link from 'next/link'
import { AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/providers/auth-provider'
import { describeCategoryError } from '@/lib/admin/student-categories/errors'
import { canEditCategoryReferential } from '@/lib/admin/student-categories/permissions'
import { categoryLabel } from '@/lib/admin/student-categories/review-logic'
import { unpricedFixHref } from '@/lib/admin/student-categories/unpriced'
import type { UnpricedStudentsReport } from '@/lib/admin/student-categories/types'

/** Angles morts : catégories sans tarif dans une classe, regroupées pour être corrigées en une fois. */
export function UnpricedPanel({
  report,
  isLoading,
  error,
  onChangeCategory,
}: {
  report: UnpricedStudentsReport | undefined
  isLoading: boolean
  error: unknown
  onChangeCategory: (studentIds: number[]) => void
}) {
  const { user } = useAuth()
  const canFixPrice = canEditCategoryReferential(user?.role)

  if (isLoading) return <div className="h-24 animate-pulse rounded-2xl bg-surface ring-1 ring-line" />
  if (error) return <p className="text-sm text-red-700">{describeCategoryError(error).message}</p>
  if (!report || report.groups.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
        <ShieldCheck className="h-8 w-8 text-emerald-600" />
        <p className="mt-2 text-sm font-semibold text-ink">Chaque catégorie a son tarif</p>
        <p className="mt-1 text-xs text-muted">Aucun élève n’est facturé au tarif d’une autre catégorie par défaut.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <span>
          <strong>{report.studentCount}</strong> élève(s) sont facturés au tarif « {report.fallbackCategoryName} » parce que
          leur catégorie n’a aucun prix dans leur classe. Saisissez le tarif manquant, ou corrigez la catégorie si elle
          est fausse.
        </span>
      </p>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {report.groups.map((g) => (
          <li key={`${g.category.id}:${g.classId}`} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">
                {g.className ?? `Classe #${g.classId}`} · {categoryLabel(g.category)}
              </p>
              <p className="text-xs text-muted">{g.studentIds.length} élève(s) au tarif « {report.fallbackCategoryName} »</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => onChangeCategory(g.studentIds.slice(0, 100))}
                className="rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand/40"
              >
                Corriger la catégorie
              </button>
              {canFixPrice && (
                <Link
                  href={unpricedFixHref(g)}
                  className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Saisir le tarif <ArrowRight size={13} />
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
