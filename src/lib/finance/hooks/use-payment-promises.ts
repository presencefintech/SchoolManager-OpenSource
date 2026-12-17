'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { financeRoleApi } from '@/lib/finance/api/finance.api'
import { isPromisesDisabled } from '@/lib/finance/payment-promises'
import type { PaymentPromiseCreateInput } from '@/types/finance'

export const PAYMENT_PROMISES_KEY = ['finance', 'debt-reminders', 'promises'] as const

/**
 * Liste complète (200 dernières) : filtres et indicateurs sont calculés côté client.
 * Pas de nouvel essai sur 404 : l'interrupteur serveur est simplement coupé.
 */
export function usePaymentPromises() {
  return useQuery({
    queryKey: PAYMENT_PROMISES_KEY,
    queryFn: () => financeRoleApi.listPaymentPromises(),
    staleTime: 30_000,
    retry: (count, error) => !isPromisesDisabled(error) && count < 2,
  })
}

function useInvalidatePromises() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: PAYMENT_PROMISES_KEY })
    // Le guichet du jour affiche « promesse active » : on le rafraîchit aussi.
    void queryClient.invalidateQueries({ queryKey: ['finance', 'desk-reminders'] })
    void queryClient.invalidateQueries({ queryKey: ['finance', 'family-file'] })
  }
}

export function useCreatePaymentPromise() {
  const invalidate = useInvalidatePromises()
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: PaymentPromiseCreateInput; idempotencyKey: string }) =>
      financeRoleApi.createPaymentPromise(input, idempotencyKey),
    onSuccess: invalidate,
  })
}

export function useCancelPaymentPromise() {
  const invalidate = useInvalidatePromises()
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => financeRoleApi.cancelPaymentPromise(id, reason),
    onSuccess: invalidate,
  })
}

export function useGrantPromiseWaiver() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: financeRoleApi.grantPaymentPromiseWaiver,
    // Le dossier ouvert affiche la nouvelle dérogation et lève le blocage.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['finance', 'family-file'] }),
  })
}

/** Dossier famille d'un élève ; inactif tant qu'aucun élève n'est choisi. */
export function useFamilyFile(studentId: number | null) {
  return useQuery({
    queryKey: ['finance', 'family-file', studentId],
    queryFn: () => financeRoleApi.getFamilyFile(studentId as number),
    enabled: studentId != null && studentId > 0,
    staleTime: 30_000,
  })
}
