'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { FinancePageHeader, FinancePageShell } from '@/components/finance/finance-page-shell'
import { DisbursementForm } from '@/components/finance/disbursement/disbursement-form'
import { useCreateDisbursement } from '@/lib/hooks/use-disbursements'

export default function NouvelleDemandePage() {
  const router = useRouter()
  const create = useCreateDisbursement()
  return (
    <FinancePageShell>
      <Link href="/finances/decaissements" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 transition hover:text-zinc-900">
        <ArrowLeft className="h-4 w-4" /> Demandes de dépense
      </Link>
      <FinancePageHeader title="Nouvelle demande de dépense" subtitle="Trois étapes : quoi, combien, pour qui. Vous joindrez ensuite la facture ou le reçu." />
      <DisbursementForm
        submitting={create.isPending}
        onCancel={() => router.push('/finances/decaissements')}
        onSubmit={async (body) => {
          const row = await create.mutateAsync(body)
          router.push(`/finances/decaissements/${row.id}`)
        }}
      />
    </FinancePageShell>
  )
}
