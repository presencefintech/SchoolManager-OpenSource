'use client'

import { useParams } from 'next/navigation'
import { FinancePageShell } from '@/components/finance/finance-page-shell'
import { DisbursementDetailView } from '@/components/finance/disbursement/disbursement-detail'

export default function DemandeDetailPage() {
  const params = useParams<{ id: string }>()
  return (
    <FinancePageShell>
      <DisbursementDetailView id={Number(params.id)} backHref="/finances/decaissements" backLabel="Demandes de dépense" />
    </FinancePageShell>
  )
}
