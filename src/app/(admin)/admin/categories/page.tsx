'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, CircleHelp, History, Info, RefreshCw, ShieldAlert, ShieldCheck, Tags } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import {
  canApproveCategoryChanges,
  canMarkForReview,
  canReviewCategories,
} from '@/lib/admin/student-categories/permissions'
import { categoryKeys, useCategoryReviewCounts, useUnpricedStudents } from '@/lib/admin/student-categories/hooks'
import { ReviewQueue } from '@/components/admin/student-categories/review-queue'
import { RequestsHistory, RequestsPanel } from '@/components/admin/student-categories/requests-panel'
import { UnpricedPanel } from '@/components/admin/student-categories/unpriced-panel'
import { ChangeCategoryDialog } from '@/components/admin/student-categories/change-category-dialog'

type Tab = 'a-verifier' | 'demandes' | 'sans-tarif' | 'historique'
const TABS: Tab[] = ['a-verifier', 'demandes', 'sans-tarif', 'historique']

export default function StudentCategoriesReviewPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const allowed = canReviewCategories(user?.role)
  const canDecide = canApproveCategoryChanges(user?.role)
  const counts = useCategoryReviewCounts()
  const unpriced = useUnpricedStudents(allowed)
  const [tab, setTab] = useState<Tab>('a-verifier')
  const [changing, setChanging] = useState<number[] | null>(null)

  // Liens profonds : ?onglet=demandes, ?eleve=123 (alerte de la fiche élève ou de la caisse).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const fromUrl = params.get('onglet') as Tab | null
    if (fromUrl && TABS.includes(fromUrl)) setTab(fromUrl)
    else if (canDecide && counts.pendingRequests > 0 && counts.needsReview === 0) setTab('demandes')
    const studentId = Number(params.get('eleve'))
    if (Number.isInteger(studentId) && studentId > 0) setChanging([studentId])
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lecture unique à l'arrivée sur la page
  }, [])

  const selectTab = (t: Tab) => {
    setTab(t)
    window.history.replaceState(null, '', `?onglet=${t}`)
  }

  if (!allowed) {
    return (
      <Empty
        icon={ShieldCheck}
        title="Accès réservé"
        text="Cette page est réservée au secrétariat, à la comptabilité et aux administrateurs."
      />
    )
  }
  if (counts.unavailable) {
    return <Empty icon={Info} title="Bientôt disponible" text="Cette page sera disponible après la mise à jour du serveur." />
  }

  const unpricedCount = unpriced.data?.studentCount ?? 0
  const tabsMeta: Record<Tab, { label: string; count?: number; icon: typeof Tags; tone?: string }> = {
    'a-verifier': { label: 'À vérifier', count: counts.needsReview, icon: CircleHelp, tone: 'bg-amber-500' },
    demandes: { label: 'Demandes à valider', count: counts.pendingRequests, icon: ShieldAlert, tone: 'bg-sky-600' },
    'sans-tarif': { label: 'Sans tarif propre', count: unpricedCount, icon: AlertTriangle, tone: 'bg-red-500' },
    historique: { label: 'Historique', icon: History },
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgb(var(--pf-accent-soft))] text-brand">
            <Tags size={19} />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-ink">Catégories à vérifier</h1>
            <p className="text-xs text-muted">
              Ancien, Nouveau, A.E.E… : confirmer après import, corriger, valider les baisses de frais
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void queryClient.invalidateQueries({ queryKey: categoryKeys.all })}
          aria-label="Actualiser"
          className="self-start rounded-xl border border-line bg-surface p-2 text-muted transition-colors hover:text-ink sm:self-auto"
        >
          <RefreshCw size={15} />
        </button>
      </header>

      <nav className="flex flex-wrap gap-2" role="tablist" aria-label="Sections">
        {TABS.filter((t) => t !== 'sans-tarif' || unpriced.available).map((t) => {
          const meta = tabsMeta[t]
          const on = t === tab
          const Icon = meta.icon
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => selectTab(t)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                on ? 'border-brand bg-[rgb(var(--pf-accent-soft))] font-semibold text-brand' : 'border-line bg-surface text-ink hover:border-brand/40',
              )}
            >
              <Icon size={13} />
              {meta.label}
              {meta.count != null && meta.count > 0 && (
                <span className={cn('rounded-full px-1.5 text-[11px] font-bold text-white', meta.tone)}>
                  {meta.count > 999 ? '999+' : meta.count}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {tab === 'a-verifier' && <ReviewQueue canMark={canMarkForReview(user?.role)} unpriced={unpriced.index} />}
      {tab === 'demandes' && <RequestsPanel canDecide={canDecide} />}
      {tab === 'sans-tarif' && unpriced.available && (
        <UnpricedPanel
          report={unpriced.data}
          isLoading={unpriced.isLoading}
          error={unpriced.isError ? unpriced.error : null}
          onChangeCategory={setChanging}
        />
      )}
      {tab === 'historique' && <RequestsHistory />}

      {changing && <ChangeCategoryDialog studentIds={changing} onClose={() => setChanging(null)} />}
    </div>
  )
}

function Empty({ icon: Icon, title, text }: { icon: typeof Info; title: string; text: string }) {
  return (
    <div className="mx-auto mt-10 flex max-w-lg flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgb(var(--pf-accent-soft))] text-brand">
        <Icon size={20} />
      </span>
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 text-xs text-muted">{text}</p>
    </div>
  )
}
