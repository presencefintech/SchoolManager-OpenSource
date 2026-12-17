'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, QrCode } from 'lucide-react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { studentsApi } from '@/lib/admin/api/students.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'

const STATUS_KEY = ['admin', 'students', 'qr-code-status'] as const

/**
 * Rattrapage des élèves actifs sans QR (import en masse).
 * Invisible tant que tout le monde a un QR, ou si l'utilisateur n'a pas le droit (403 silencieux).
 */
export function QrBackfillBanner() {
  const toast = useToast()
  const qc = useQueryClient()
  const [confirming, setConfirming] = useState(false)

  const status = useQuery({
    queryKey: STATUS_KEY,
    queryFn: studentsApi.qrCodeStatus,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const backfill = useMutation({
    mutationFn: studentsApi.qrCodeBackfill,
    onSuccess: (result) => {
      if (result.remaining > 0) {
        toast.error(
          `${result.generated} QR généré(s)`,
          `${result.remaining} élève(s) encore sans QR — réessayez ; si cela persiste, contactez le support.`,
        )
      } else {
        toast.success('QR générés', `${result.generated} élève(s) désormais imprimable(s).`)
      }
    },
    onError: (err) => toast.error('Génération impossible', getApiErrorMessage(err)),
    onSettled: () => {
      setConfirming(false)
      void qc.invalidateQueries({ queryKey: STATUS_KEY })
      void qc.invalidateQueries({ queryKey: ['admin', 'enrollments'] })
    },
  })

  const missing = status.data?.missing ?? 0
  if (!status.isSuccess || missing === 0) return null

  return (
    <>
      <div
        role="status"
        className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <QrCode size={15} />
          </span>
          <div>
            <p className="text-sm font-semibold text-amber-900">
              {missing} élève{missing > 1 ? 's' : ''} actif{missing > 1 ? 's' : ''} sans QR dans l&apos;établissement
            </p>
            <p className="text-xs text-amber-800/80">
              Leur badge ne peut pas être imprimé. Les cartes déjà distribuées et les photos ne sont pas concernées.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={backfill.isPending}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-60"
        >
          {backfill.isPending ? <Loader2 size={13} className="animate-spin" /> : <QrCode size={13} />}
          {backfill.isPending ? 'Génération…' : 'Générer les QR manquants'}
        </button>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Générer les QR manquants ?"
        description={`${missing} élève${missing > 1 ? 's' : ''} sans QR recevr${missing > 1 ? 'ont' : 'a'} un QR.`}
        impact={[
          'Les QR existants ne changent pas : les cartes déjà distribuées restent valides.',
          'Les photos et les matricules ne sont pas modifiés.',
        ]}
        confirmLabel="Générer"
        loading={backfill.isPending}
        onConfirm={() => backfill.mutate()}
        onCancel={() => setConfirming(false)}
      />
    </>
  )
}
