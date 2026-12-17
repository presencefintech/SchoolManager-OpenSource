'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, ChevronDown, GraduationCap, Laptop, Loader2, Lock, RotateCcw, Save, Shield, UserCog, Briefcase,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  schoolsApi,
  type StaffAccessCatalogItem,
  type StaffAccessPolicy,
  type StaffRoleCapabilities,
} from '@/lib/admin/api/schools.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { cn } from '@/lib/utils'
import { SETTINGS_CARD, SettingsCard, SettingsSwitch } from './settings-ui'

const ROLE_LABELS: Record<keyof StaffAccessPolicy, string> = {
  IT: 'IT / Secrétariat',
  DIRECTOR: 'Directeur',
  TEACHER: 'Enseignant',
}

const ROLE_HINTS: Record<keyof StaffAccessPolicy, string> = {
  IT: 'Guichet inscriptions — souvent sans ledger',
  DIRECTOR: 'Pilotage pédagogique',
  TEACHER: 'Classe uniquement',
}

const ROLE_ICONS: Partial<Record<keyof StaffAccessPolicy, React.ElementType>> = {
  IT: Laptop,
  DIRECTOR: Briefcase,
  TEACHER: GraduationCap,
}

const FALLBACK_KEYS: (keyof StaffRoleCapabilities)[] = [
  'accessFinanceRead',
  'seeFinanceAmounts',
  'seePaymentHistory',
  'attributeFees',
  'seeParentContacts',
  'manageEnrollments',
  'inviteParents',
  'exportLists',
  'importData',
  'composeAnnouncements',
  'publishAnnouncements',
  'manageStructure',
  'viewReports',
]

function capDisabled(key: keyof StaffRoleCapabilities, caps: StaffRoleCapabilities): string | null {
  if (key === 'seePaymentHistory' && !caps.seeFinanceAmounts) return 'Nécessite « Voir les montants »'
  if ((key === 'seeFinanceAmounts' || key === 'attributeFees') && !caps.accessFinanceRead) {
    return 'Nécessite « Lecture finance »'
  }
  if (key === 'publishAnnouncements' && !caps.composeAnnouncements) return 'Nécessite « Rédiger les communiqués »'
  return null
}

export function StaffAccessSettings() {
  const toast = useToast()
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'schools', 'staff-access', 'overview'],
    queryFn: schoolsApi.getStaffAccessOverview,
    staleTime: 30_000,
  })

  const [draft, setDraft] = useState<StaffAccessPolicy | null>(null)
  const [dirty, setDirty] = useState(false)
  const [openMember, setOpenMember] = useState<number | null>(null)

  useEffect(() => {
    if (data?.policy && !dirty) setDraft(data.policy)
  }, [data, dirty])

  const catalog = useMemo(() => {
    const map = new Map<string, StaffAccessCatalogItem>()
    for (const item of data?.catalog ?? []) map.set(item.key, item)
    return map
  }, [data])

  const capGroups = useMemo(() => {
    const items = data?.catalog ?? []
    if (items.length === 0) return [{ group: 'Accès', keys: FALLBACK_KEYS }]
    const order: string[] = []
    const map = new Map<string, Array<keyof StaffRoleCapabilities>>()
    for (const item of items) {
      const group = item.group ?? 'Accès'
      if (!map.has(group)) {
        order.push(group)
        map.set(group, [])
      }
      map.get(group)!.push(item.key)
    }
    return order.map((group) => ({ group, keys: map.get(group)! }))
  }, [data])

  const save = useMutation({
    mutationFn: (policy: StaffAccessPolicy) => schoolsApi.updateStaffAccess(policy),
    onSuccess: (res) => {
      setDraft(res.policy)
      setDirty(false)
      void qc.invalidateQueries({ queryKey: ['admin', 'schools', 'staff-access'] })
      toast.success('Accès staff', 'Capacités enregistrées pour cet établissement.')
    },
    onError: (err) => toast.error('Accès staff', getApiErrorMessage(err)),
  })

  const patchMember = useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: number
      payload: Partial<StaffRoleCapabilities> | { reset: true }
    }) => schoolsApi.updateMemberStaffAccess(userId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'schools', 'staff-access'] })
      toast.success('Accès du membre', 'Cases mises à jour.')
    },
    onError: (err) => toast.error('Accès du membre', getApiErrorMessage(err)),
  })

  if (isLoading || !draft) {
    return (
      <div className={cn(SETTINGS_CARD, 'p-8 text-center')}>
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-zinc-400" />
      </div>
    )
  }

  const roles = (data?.configurableRoles ?? ['IT', 'DIRECTOR', 'TEACHER']) as (keyof StaffAccessPolicy)[]
  const disabledModules = (data?.schoolModules?.items ?? []).filter((i) => i.enabled === false)
  const members = (data?.members ?? []).filter((m) => m.role !== 'ADMIN')

  /** Même règle qu'avant : couper une capacité coupe celles qui en dépendent. */
  function setRoleCap(role: keyof StaffAccessPolicy, key: keyof StaffRoleCapabilities, v: boolean) {
    setDirty(true)
    setDraft((prev) => {
      if (!prev) return prev
      const nextRole = { ...prev[role], [key]: v }
      if (key === 'seeFinanceAmounts' && !v) nextRole.seePaymentHistory = false
      if (key === 'accessFinanceRead' && !v) {
        nextRole.seeFinanceAmounts = false
        nextRole.seePaymentHistory = false
        nextRole.attributeFees = false
      }
      if (key === 'composeAnnouncements' && !v) nextRole.publishAnnouncements = false
      return { ...prev, [role]: nextRole }
    })
  }

  return (
    <div className="space-y-6">
      {disabledModules.length > 0 && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Presence HQ a coupé {disabledModules.length} module
            {disabledModules.length > 1 ? 's' : ''} pour cet établissement :{' '}
            <strong>{disabledModules.map((m) => m.label).join(', ')}</strong>.
          </span>
        </div>
      )}

      <SettingsCard
        icon={Shield}
        title="Capacités par rôle"
        description="Défauts appliqués à tout le personnel de chaque rôle. Admin et Finance restent verrouillés."
        bodyClassName="p-0"
        action={
          dirty ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Non enregistré
            </span>
          ) : undefined
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] table-fixed text-sm">
            <colgroup>
              <col className="w-[46%]" />
              {roles.map((role) => <col key={role} />)}
            </colgroup>
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/70">
                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                  Capacité
                </th>
                {roles.map((role) => {
                  const RoleIcon = ROLE_ICONS[role] ?? UserCog
                  const enabledCount = capGroups.reduce(
                    (n, g) => n + g.keys.filter((k) => Boolean(draft[role][k])).length,
                    0,
                  )
                  const totalCount = capGroups.reduce((n, g) => n + g.keys.length, 0)
                  return (
                    <th key={role} className="px-3 py-3 text-center align-bottom">
                      <span className="mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                        <RoleIcon className="h-4 w-4" />
                      </span>
                      <span className="block text-xs font-semibold text-zinc-900">{ROLE_LABELS[role] ?? role}</span>
                      <span className="block text-[10px] font-normal text-zinc-400">{ROLE_HINTS[role] ?? ''}</span>
                      <span className="mt-1 inline-block rounded-full bg-zinc-100 px-1.5 py-px text-[10px] font-semibold tabular-nums text-zinc-600">
                        {enabledCount}/{totalCount}
                      </span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {capGroups.map(({ group, keys }) => (
                <Fragment key={group}>
                  <tr className="bg-zinc-50/40">
                    <td
                      colSpan={roles.length + 1}
                      className="border-y border-zinc-100 px-5 py-2 text-[11px] font-semibold uppercase tracking-wide text-emerald-700"
                    >
                      {group}
                    </td>
                  </tr>
                  {keys.map((key) => {
                    const meta = catalog.get(key)
                    return (
                      <tr key={key} className="border-b border-zinc-50 transition-colors last:border-0 hover:bg-emerald-50/20">
                        <td className="px-5 py-3 align-middle">
                          <p className="font-medium text-zinc-800">{meta?.label ?? key}</p>
                          {meta?.hint && <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">{meta.hint}</p>}
                        </td>
                        {roles.map((role) => {
                          const blocked = capDisabled(key, draft[role])
                          return (
                            <td key={role} className="px-3 py-3 text-center align-middle" title={blocked ?? undefined}>
                              <span className="inline-flex justify-center">
                                <SettingsSwitch
                                  checked={Boolean(draft[role][key])}
                                  disabled={Boolean(blocked)}
                                  label={`${meta?.label ?? key} — ${ROLE_LABELS[role] ?? role}`}
                                  onChange={(v) => setRoleCap(role, key, v)}
                                />
                              </span>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3">
          <p className="text-[11px] text-zinc-500">
            Une case grisée dépend d’une autre (survolez-la pour savoir laquelle).
          </p>
          <div className="flex gap-2">
            {dirty && (
              <button
                type="button"
                onClick={() => {
                  if (data?.policy) {
                    setDraft(data.policy)
                    setDirty(false)
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <RotateCcw className="h-4 w-4" />
                Annuler
              </button>
            )}
            <button
              type="button"
              disabled={!dirty || save.isPending}
              onClick={() => draft && save.mutate(draft)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {save.isPending ? 'Enregistrement…' : 'Enregistrer les accès'}
            </button>
          </div>
        </div>
      </SettingsCard>

      {members.length > 0 && (
        <SettingsCard
          icon={UserCog}
          tone="violet"
          title="Exceptions par personne"
          description="Accorder ou retirer une capacité à un membre, sans changer le rôle de toute l’école. Enregistré à chaque clic."
          bodyClassName="p-0"
        >
          <ul className="divide-y divide-zinc-100">
            {members.map((member) => {
              const open = openMember === member.id
              const name = `${member.firstName ?? ''} ${member.lastName ?? ''}`.trim()
              const initials = `${member.firstName?.[0] ?? ''}${member.lastName?.[0] ?? ''}`.toUpperCase() || '?'
              return (
                <li key={member.id}>
                  <div className={cn('flex items-center justify-between gap-3 px-5 py-3 transition-colors', open && 'bg-violet-50/40')}>
                    <button
                      type="button"
                      onClick={() => setOpenMember(open ? null : member.id)}
                      aria-expanded={open}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-100 to-indigo-50 text-[11px] font-bold text-violet-800 ring-1 ring-violet-200/70">
                        {initials}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-zinc-900">{name || `Membre #${member.id}`}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-zinc-100 px-1.5 py-px text-[10px] font-semibold text-zinc-600">
                            {ROLE_LABELS[member.role as keyof StaffAccessPolicy] ?? member.role}
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-1.5 py-px text-[10px] font-semibold ring-1',
                              member.access.customized
                                ? 'bg-violet-50 text-violet-700 ring-violet-200'
                                : 'bg-zinc-50 text-zinc-500 ring-zinc-200',
                            )}
                          >
                            {member.access.customized ? 'Personnalisé' : 'Défaut école'}
                          </span>
                          {member.account?.state && member.account.state !== 'active' && (
                            <span className="rounded-full bg-amber-50 px-1.5 py-px text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                              {member.account.state}
                            </span>
                          )}
                        </span>
                      </span>
                      <ChevronDown className={cn('ml-auto h-4 w-4 shrink-0 text-zinc-400 transition-transform', open && 'rotate-180')} />
                    </button>
                    {member.access.customized && (
                      <button
                        type="button"
                        disabled={patchMember.isPending}
                        onClick={() => patchMember.mutate({ userId: member.id, payload: { reset: true } })}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Réinitialiser
                      </button>
                    )}
                  </div>
                  {open && (
                    <div className="grid grid-cols-1 gap-x-8 border-t border-violet-100 bg-violet-50/20 px-5 py-4 sm:grid-cols-2">
                      {member.access.items.map((item) => (
                        <div key={item.key} className="flex items-center justify-between gap-3 py-2">
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 text-sm font-medium text-zinc-800">
                              {item.label}
                              {item.source === 'grant' && (
                                <span className="rounded bg-emerald-50 px-1 text-[10px] font-semibold uppercase text-emerald-700">accordé</span>
                              )}
                              {item.source === 'deny' && (
                                <span className="rounded bg-red-50 px-1 text-[10px] font-semibold uppercase text-red-600">refusé</span>
                              )}
                              {item.source === 'locked' && <Lock className="h-3 w-3 text-zinc-400" />}
                            </span>
                            {item.hint && <span className="block text-[11px] text-zinc-400">{item.hint}</span>}
                          </span>
                          <SettingsSwitch
                            checked={item.enabled}
                            disabled={item.source === 'locked'}
                            label={item.label}
                            onChange={(v) =>
                              patchMember.mutate({
                                userId: member.id,
                                payload: { [item.key]: v },
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </SettingsCard>
      )}
    </div>
  )
}
