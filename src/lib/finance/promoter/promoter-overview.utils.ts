import { formatAmount } from '@/lib/finance/disbursements/disbursement.utils'
import type { PromoterOverview, PromoterOverviewSchool } from '@/lib/finance/disbursements/types'
import { countOf, currencyInline } from './currency-split'

export const APPROVALS_URL = '/admin/finance/approbations'
export const CASH_CHECKS_APPROVAL_URL = '/admin/finance/approbations?tab=checks'

export type TodoTone = 'amber' | 'rose' | 'sky'

export type TodoItem = {
  key: string
  title: string
  detail: string | null
  /** Page où agir ; null quand le promoteur ne peut que constater (la comptabilité agit). */
  href: string | null
  tone: TodoTone
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

type Counts = PromoterOverview['totals']

/** « À traiter » : ce qui attend une décision ou traîne, les décisions d'abord. Rien à 0. */
export function overviewTodos(t: Counts): TodoItem[] {
  const items: TodoItem[] = []
  const pending = countOf(t.pendingRequests)
  if (pending > 0) {
    items.push({
      key: 'pending',
      title: plural(pending, 'dépense à décider', 'dépenses à décider'),
      detail: currencyInline(t.pendingRequests),
      href: APPROVALS_URL,
      tone: 'amber',
    })
  }
  if (t.openCashVariances.count > 0) {
    const { varianceUsd, varianceCdf } = t.openCashVariances
    const parts = [
      varianceUsd !== 0 ? formatAmount(varianceUsd, 'USD') : null,
      varianceCdf !== 0 ? formatAmount(varianceCdf, 'CDF') : null,
    ].filter(Boolean)
    items.push({
      key: 'variances',
      title: plural(t.openCashVariances.count, 'écart de caisse à trancher', 'écarts de caisse à trancher'),
      detail: parts.length ? `Écart ${parts.join(' et ')}` : null,
      href: CASH_CHECKS_APPROVAL_URL,
      tone: 'rose',
    })
  }
  const stale = countOf(t.openAdvancesOver30Days)
  if (stale > 0) {
    items.push({
      key: 'advances',
      title: plural(stale, 'avance au personnel ouverte depuis plus de 30 jours', 'avances au personnel ouvertes depuis plus de 30 jours'),
      detail: `Reste dû ${currencyInline(t.openAdvancesOver30Days)}`,
      href: null,
      tone: 'amber',
    })
  }
  if (t.paidWithoutReceiptOver48h > 0) {
    items.push({
      key: 'receipts',
      title: plural(t.paidWithoutReceiptOver48h, 'dépense payée sans facture ni reçu', 'dépenses payées sans facture ni reçu'),
      detail: 'Payées depuis plus de 48 h : la comptabilité doit joindre la pièce.',
      href: null,
      tone: 'sky',
    })
  }
  if (t.uncheckedOpenSessions > 0) {
    items.push({
      key: 'unchecked',
      title: plural(t.uncheckedOpenSessions, 'caisse ouverte jamais contrôlée', 'caisses ouvertes jamais contrôlées'),
      detail: 'Aucun contrôle inopiné depuis 30 jours.',
      href: null,
      tone: 'sky',
    })
  }
  return items
}

/** Nombre de points d'attention d'une école (pastille sur sa carte). */
export const schoolAlertCount = (s: PromoterOverviewSchool) => overviewTodos(s).length
