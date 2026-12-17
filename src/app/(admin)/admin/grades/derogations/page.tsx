'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ShieldAlert } from 'lucide-react'
import { AdminModuleHero } from '@/components/admin/shared/admin-module-hero'
import { adminGradesApi, type LockedOverrideAccess } from '@/lib/admin/api/grades.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { isOverrideReasonValid, OVERRIDE_REASON_MIN_LENGTH } from '@/lib/grades/locked-override'
import { roleLabel } from '@/lib/grades/history.utils'
import { formatDateTime } from '@/components/admin/grades/grades-utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { cn } from '@/lib/utils'

const KEY = ['admin', 'grades', 'locked-override']

function grantLabel(a: LockedOverrideAccess): string {
  if (a.grant === true) return 'Accordée personnellement'
  if (a.grant === false) return 'Retirée personnellement'
  return a.byRole ? 'Par son rôle' : 'Non (rôle)'
}

/**
 * Qui peut encore modifier une note quand la période est verrouillée. Chaque modification faite en
 * dérogation exige un motif et apparaît au journal des notes.
 */
export default function AdminGradesDerogationsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<{ userId: number; grant: boolean | null } | null>(null)
  const [reason, setReason] = useState('')

  const list = useQuery({ queryKey: KEY, queryFn: () => adminGradesApi.lockedOverride() })
  const save = useMutation({
    mutationFn: (v: { userId: number; grant: boolean | null; reason: string | null }) =>
      adminGradesApi.setLockedOverride(v.userId, { grant: v.grant, reason: v.reason }),
    onSuccess: async (a) => {
      toast.success('Dérogation mise à jour', `${a.name ?? 'Compte'} : ${a.effective ? 'peut' : 'ne peut pas'} modifier une période verrouillée`)
      setEditing(null)
      setReason('')
      await queryClient.invalidateQueries({ queryKey: KEY })
    },
    onError: (err) => toast.error('Échec', getApiErrorMessage(err)),
  })

  function submit(target: LockedOverrideAccess, grant: boolean | null) {
    if (grant === null) return save.mutate({ userId: target.userId, grant: null, reason: null })
    if (!isOverrideReasonValid(reason)) {
      return toast.error('Motif requis', `Indiquez le motif (${OVERRIDE_REASON_MIN_LENGTH} caractères au moins).`)
    }
    save.mutate({ userId: target.userId, grant, reason: reason.trim() })
  }

  const items = list.data ?? []
  return (
    <>
      <AdminModuleHero
        eyebrow="Notes · Périodes verrouillées"
        title="Dérogations"
        subtitle="Qui peut encore corriger une note quand la période est verrouillée. Chaque correction exige un motif et reste au journal des notes."
        metrics={[
          { label: 'Peuvent déroger', value: items.filter((a) => a.effective).length, loading: list.isLoading, icon: ShieldAlert },
        ]}
      />
      <div className="max-w-5xl mx-auto px-6 lg:px-8 py-6 space-y-4">
        <p className="rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-600 shadow-sm">
          Par défaut, l’administration a la dérogation et le préfet ne l’a pas. Vous pouvez l’accorder à une personne
          précise, ou la retirer à un administrateur. Les enseignants ne peuvent pas la recevoir : le verrou d’une période
          sert justement à arrêter leur saisie. Vous ne pouvez pas modifier votre propre dérogation.
        </p>

        {list.isError && <p className="text-sm text-red-600">{getApiErrorMessage(list.error)}</p>}

        <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm overflow-hidden">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Personne</th>
                <th className="px-4 py-3 font-semibold">Dérogation</th>
                <th className="px-4 py-3 font-semibold">Motif du réglage</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {list.isLoading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-zinc-400">Chargement…</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-zinc-400">Aucun compte de direction.</td>
                </tr>
              ) : (
                items.map((a) => {
                  const self = a.userId === user?.id
                  const open = editing?.userId === a.userId
                  return (
                    <tr key={a.userId} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-900">{a.name ?? `Compte #${a.userId}`}</p>
                        <p className="text-xs text-zinc-500">{roleLabel(a.role)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'inline-block rounded-full px-2 py-0.5 text-xs font-semibold',
                            a.effective ? 'bg-amber-100 text-amber-800' : 'bg-zinc-100 text-zinc-600',
                          )}
                        >
                          {a.effective ? 'Oui' : 'Non'}
                        </span>
                        <p className="mt-1 text-xs text-zinc-500">{grantLabel(a)}</p>
                      </td>
                      <td className="px-4 py-3 text-zinc-600 max-w-[220px]">
                        {a.reason ?? '—'}
                        {a.updatedAt && <p className="text-xs text-zinc-400">{formatDateTime(a.updatedAt)}</p>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {self ? (
                          <span className="text-xs text-zinc-400">Votre compte</span>
                        ) : open ? (
                          <div className="ml-auto max-w-xs space-y-2 text-left">
                            <input
                              autoFocus
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              maxLength={500}
                              placeholder="Motif (obligatoire)"
                              className="w-full rounded-lg border border-zinc-300 px-2 py-1.5 text-sm"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="rounded-lg px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-100"
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                disabled={save.isPending}
                                onClick={() => submit(a, editing!.grant)}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                {editing!.grant ? 'Accorder' : 'Retirer'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-2">
                            {!a.effective && (
                              <button
                                type="button"
                                onClick={() => { setReason(''); setEditing({ userId: a.userId, grant: true }) }}
                                className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-50"
                              >
                                Accorder
                              </button>
                            )}
                            {a.effective && (
                              <button
                                type="button"
                                onClick={() => { setReason(''); setEditing({ userId: a.userId, grant: false }) }}
                                className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-50"
                              >
                                Retirer
                              </button>
                            )}
                            {a.grant !== null && (
                              <button
                                type="button"
                                disabled={save.isPending}
                                onClick={() => submit(a, null)}
                                className="rounded-lg px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-100"
                              >
                                Défaut du rôle
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
