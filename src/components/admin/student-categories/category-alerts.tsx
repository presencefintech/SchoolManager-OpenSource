'use client'

import Link from 'next/link'
import { AlertTriangle, ArrowRight, CircleHelp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { pathAllowedForRole } from '@/types/auth'
import { canEditCategoryReferential, canReviewCategories } from '@/lib/admin/student-categories/permissions'
import { unpricedFixHref, unpricedMessage, type UnpricedEntry } from '@/lib/admin/student-categories/unpriced'

/** Pastille « à vérifier » : catégorie provisoire posée par un import. */
export function NeedsReviewBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200',
        className,
      )}
      title="Catégorie provisoire (import) : à confirmer ou corriger par le secrétariat"
    >
      <CircleHelp className="h-3 w-3" aria-hidden />
      à vérifier
    </span>
  )
}

/** Pastille compacte pour les listes : la catégorie n'a pas de tarif dans la classe. */
export function UnpricedBadge({ entry, className }: { entry: UnpricedEntry; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-inset ring-red-200',
        className,
      )}
      title={unpricedMessage(entry)}
      role="img"
      aria-label={unpricedMessage(entry)}
    >
      <AlertTriangle className="h-3 w-3" aria-hidden />
      sans tarif
    </span>
  )
}

/**
 * Alerte pleine largeur (fiche élève, caisse). Ne bloque rien : les frais existent (tarif par
 * défaut), mais l'erreur de facturation doit être corrigée avant d'encaisser le solde.
 */
export function UnpricedAlert({
  entry,
  context = 'fiche',
  studentId,
  className,
}: {
  entry: UnpricedEntry
  context?: 'fiche' | 'caisse'
  studentId?: number
  className?: string
}) {
  const { user } = useAuth()
  // Liens vers l'espace /admin : seulement pour les rôles qui peuvent l'ouvrir (pas la Comptabilité).
  const reachesAdmin = user?.role != null && pathAllowedForRole(user.role, '/admin/categories')
  const canFixPrice = reachesAdmin && canEditCategoryReferential(user?.role)
  const canFixCategory = reachesAdmin && canReviewCategories(user?.role)
  return (
    <div
      role="alert"
      className={cn('flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center', className)}
    >
      <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold text-red-900">Tarif de catégorie manquant</p>
        <p className="mt-0.5 text-red-800">
          {unpricedMessage(entry)}
          {context === 'caisse' && ' Vérifiez le montant avant d’encaisser le solde.'}
          {!canFixPrice && !canFixCategory && ' Signalez-le à l’administration de l’école pour correction.'}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {canFixPrice && (
          <Link
            href={unpricedFixHref(entry)}
            className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            Saisir le tarif <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
        {canFixCategory && (
          <Link
            href={studentId ? `/admin/categories?eleve=${studentId}` : '/admin/categories?onglet=sans-tarif'}
            className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Corriger la catégorie
          </Link>
        )}
      </div>
    </div>
  )
}
