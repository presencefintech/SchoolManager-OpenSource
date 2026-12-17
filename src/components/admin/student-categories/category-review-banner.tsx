'use client'

import Link from 'next/link'
import { AlertTriangle, ArrowRight, CircleHelp, ShieldAlert } from 'lucide-react'
import { useAuth } from '@/providers/auth-provider'
import { canApproveCategoryChanges } from '@/lib/admin/student-categories/permissions'
import { useCategoryReviewCounts, useUnpricedStudents } from '@/lib/admin/student-categories/hooks'

/**
 * Bandeau actionnable (liste des élèves) : tarifs manquants, catégories à vérifier, demandes à
 * valider. Rien ne s'affiche s'il n'y a rien à faire, si le rôle n'y a pas accès ou si le
 * serveur n'a pas encore la mise à jour.
 */
export function CategoryReviewBanner() {
  const { user } = useAuth()
  const counts = useCategoryReviewCounts()
  const unpriced = useUnpricedStudents(counts.allowed)
  if (!counts.allowed || counts.unavailable) return null

  const pending = canApproveCategoryChanges(user?.role) ? counts.pendingRequests : 0
  const missing = unpriced.available ? unpriced.data?.studentCount ?? 0 : 0
  const lines = [
    missing > 0 && {
      key: 'sans-tarif',
      icon: AlertTriangle,
      cls: 'border-red-200 bg-red-50 text-red-900',
      text: `${missing} élève(s) facturé(s) au tarif « ${unpriced.data?.fallbackCategoryName ?? 'par défaut'} » : leur catégorie n’a pas de prix dans leur classe.`,
      cta: 'Corriger',
    },
    pending > 0 && {
      key: 'demandes',
      icon: ShieldAlert,
      cls: 'border-sky-200 bg-sky-50 text-sky-900',
      text: `${pending} baisse(s) de frais attendent votre validation.`,
      cta: 'Valider',
    },
    counts.needsReview > 0 && {
      key: 'a-verifier',
      icon: CircleHelp,
      cls: 'border-amber-200 bg-amber-50 text-amber-900',
      text: `${counts.needsReview} élève(s) ont une catégorie provisoire (import) à confirmer.`,
      cta: 'Vérifier',
    },
  ].filter(Boolean) as Array<{ key: string; icon: typeof AlertTriangle; cls: string; text: string; cta: string }>

  if (lines.length === 0) return null
  return (
    <div className="space-y-2">
      {lines.map(({ key, icon: Icon, cls, text, cta }) => (
        <Link
          key={key}
          href={`/admin/categories?onglet=${key}`}
          className={`flex items-center gap-3 rounded-2xl border px-4 py-2.5 text-sm transition-shadow hover:shadow-sm ${cls}`}
        >
          <Icon size={16} className="shrink-0" aria-hidden />
          <span className="flex-1">{text}</span>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold">
            {cta} <ArrowRight size={13} aria-hidden />
          </span>
        </Link>
      ))}
    </div>
  )
}
