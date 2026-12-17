'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { Contact, Mail, Phone, PhoneCall, Plus, RefreshCw, UserMinus, Users } from 'lucide-react'
import {
  studentsApi,
  type GuardianConflictResolution,
  type StudentGuardian,
} from '@/lib/admin/api/students.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { formatPhone } from '@/lib/admin/families/family-anomalies'
import {
  apiErrorCode,
  canCorrectGuardians,
  isNotDeployed,
  readPhoneConflict,
  type PhoneConflict,
} from '@/lib/admin/guardians/guardian-errors'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { cn } from '@/lib/utils'
import { PROFILE_BTN_ICON, ProfileCard, ProfileEmpty } from './profile-ui'
import { ChangePhoneDialog } from './guardians/ChangePhoneDialog'
import { GuardianConflictDialog } from './guardians/GuardianConflictDialog'
import { LinkSiblingDialog } from './guardians/LinkSiblingDialog'
import {
  ACCENT_SOFT,
  GUARDIAN_BTN_DANGER,
  GUARDIAN_BTN_OUTLINE,
  GUARDIAN_BTN_PRIMARY,
  GUARDIAN_BTN_SECONDARY,
  GUARDIAN_INPUT,
  GUARDIAN_LABEL,
  initials,
} from './guardians/guardian-ui'

type Props = { studentId: number }

const CHANNEL_LABEL: Record<string, string> = { SMS: 'SMS', WHATSAPP: 'WhatsApp', APP: 'Application' }
const NOT_DEPLOYED = 'Fonction disponible après la mise à jour du serveur.'
const EMPTY_FORM = { firstName: '', lastName: '', phone: '', relationship: 'PARENT', isPrimary: false }

/** Après une correction : parents de tous les élèves (frères / sœurs compris) et « Familles à vérifier ». */
async function refreshFamilies(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({
      predicate: (q) => q.queryKey[0] === 'admin' && q.queryKey[1] === 'students' && q.queryKey[3] === 'guardians',
    }),
    queryClient.invalidateQueries({ queryKey: ['admin', 'families'] }),
  ])
}

type PendingConflict = {
  conflict: PhoneConflict
  typedName: string
  retry: (resolution: GuardianConflictResolution) => void
}

export function StudentGuardiansPanel({ studentId }: Props) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const canCorrect = canCorrectGuardians(user?.role)

  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [conflict, setConflict] = useState<PendingConflict | null>(null)
  const [resolving, setResolving] = useState<GuardianConflictResolution | null>(null)
  const [changing, setChanging] = useState<StudentGuardian | null>(null)
  const [removing, setRemoving] = useState<{ guardian: StudentGuardian; lastOne: boolean } | null>(null)
  const [removeReason, setRemoveReason] = useState('')
  const [linkingSibling, setLinkingSibling] = useState(false)

  const query = useQuery({
    queryKey: ['admin', 'students', studentId, 'guardians'],
    queryFn: () => studentsApi.listGuardians(studentId),
    enabled: studentId > 0,
    staleTime: 30_000,
  })
  const guardians = (query.data ?? []) as StudentGuardian[]

  /** Erreur commune : conflit de numéro → boîte dédiée ; route absente → message clair ; sinon message serveur. */
  function handleError(err: unknown, typedName: string, retry: (r: GuardianConflictResolution) => void) {
    setResolving(null)
    const c = readPhoneConflict(err)
    if (c) {
      setConflict({ conflict: c, typedName, retry })
      return
    }
    setConflict(null)
    toast.error('Échec', isNotDeployed(err) ? NOT_DEPLOYED : getApiErrorMessage(err))
  }

  const upsert = useMutation({
    mutationFn: (resolution?: GuardianConflictResolution) =>
      studentsApi.upsertGuardian(studentId, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        relationship: form.relationship,
        isPrimary: form.isPrimary,
        ...(resolution ? { conflictResolution: resolution } : {}),
      }),
    onSuccess: async () => {
      toast.success('Parent enregistré')
      setConflict(null)
      setResolving(null)
      setFormOpen(false)
      setForm(EMPTY_FORM)
      await refreshFamilies(queryClient)
    },
    onError: (err) =>
      handleError(err, `${form.firstName} ${form.lastName}`.trim(), (r) => {
        setResolving(r)
        upsert.mutate(r)
      }),
  })

  const detach = useMutation({
    mutationFn: (args: {
      guardian: StudentGuardian
      phone: string
      firstName: string
      lastName: string
      resolution?: GuardianConflictResolution
    }) =>
      studentsApi.detachGuardian(studentId, args.guardian.parentId!, {
        phone: args.phone,
        firstName: args.firstName || undefined,
        lastName: args.lastName || undefined,
        ...(args.resolution ? { conflictResolution: args.resolution } : {}),
      }),
    onSuccess: async () => {
      toast.success('Numéro changé pour cet élève', 'Les autres enfants du parent ne sont pas modifiés.')
      setConflict(null)
      setResolving(null)
      setChanging(null)
      await refreshFamilies(queryClient)
    },
    onError: (err, args) =>
      handleError(err, `${args.firstName} ${args.lastName}`.trim(), (r) => {
        setResolving(r)
        detach.mutate({ ...args, resolution: r })
      }),
  })

  const unlink = useMutation({
    mutationFn: (args: { guardian: StudentGuardian; lastOne: boolean; reason: string }) =>
      studentsApi.unlinkGuardian(
        studentId,
        args.guardian.parentId!,
        args.lastOne
          ? { confirmNoParentLeft: true, reason: args.reason.trim() }
          : { reason: args.reason.trim() || undefined },
      ),
    onSuccess: async () => {
      toast.success('Parent retiré de cet élève')
      setRemoving(null)
      setRemoveReason('')
      await refreshFamilies(queryClient)
    },
    onError: (err, args) => {
      if (apiErrorCode(err) === 'LAST_GUARDIAN') {
        setRemoving({ guardian: args.guardian, lastOne: true })
        return
      }
      setRemoving(null)
      toast.error('Échec', isNotDeployed(err) ? NOT_DEPLOYED : getApiErrorMessage(err))
    },
  })

  const linkSibling = useMutation({
    mutationFn: (siblingStudentId: number) => studentsApi.linkSiblingGuardians(studentId, siblingStudentId),
    onSuccess: async (res) => {
      const linked = res.linkedParentIds.length
      const already = res.alreadyLinked.length
      toast.success(
        linked > 0 ? `${linked} parent${linked > 1 ? 's' : ''} relié${linked > 1 ? 's' : ''}` : 'Aucun nouveau parent',
        already > 0 ? `${already} déjà présent${already > 1 ? 's' : ''}.` : undefined,
      )
      setLinkingSibling(false)
      await refreshFamilies(queryClient)
    },
    onError: (err) => {
      const code = apiErrorCode(err)
      toast.error(
        'Échec',
        code === 'SIBLING_HAS_NO_GUARDIAN'
          ? 'Ce frère ou cette sœur n’a aucun parent enregistré.'
          : isNotDeployed(err)
            ? NOT_DEPLOYED
            : getApiErrorMessage(err),
      )
    },
  })

  return (
    <ProfileCard
      icon={Contact}
      tone="sky"
      title="Parents"
      subtitle="Personnes à joindre pour cet élève"
      action={
        <>
          <button type="button" onClick={() => void query.refetch()} aria-label="Actualiser" className={PROFILE_BTN_ICON}>
            <RefreshCw size={14} className={query.isFetching ? 'animate-spin' : ''} />
          </button>
          {canCorrect && (
            <button type="button" onClick={() => setLinkingSibling(true)} className={GUARDIAN_BTN_OUTLINE}>
              <Users size={13} />
              <span className="hidden sm:inline">Relier à un frère / une sœur</span>
              <span className="sm:hidden">Fratrie</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className={formOpen ? GUARDIAN_BTN_SECONDARY : GUARDIAN_BTN_PRIMARY}
          >
            {formOpen ? 'Fermer' : <><Plus size={13} /> Ajouter</>}
          </button>
        </>
      }
    >
      {query.isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-zinc-100" />)}
        </div>
      ) : guardians.length === 0 ? (
        <ProfileEmpty
          icon={Contact}
          message="Aucun parent enregistré"
          hint="Ajoutez au moins un parent joignable par téléphone, ou reliez cet élève à un frère / une sœur."
        />
      ) : (
        <ul className="space-y-2">
          {guardians.map((g, idx) => {
            const others = g.otherChildren ?? []
            const actionable = canCorrect && g.parentId != null
            return (
              <li
                key={g.parentId ?? `${g.phone}-${idx}`}
                className={cn(
                  'flex flex-col gap-3 rounded-xl border px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between',
                  g.isPrimary ? 'border-brand/30 bg-brand/[0.03]' : 'border-zinc-200/70 bg-white',
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold', ACCENT_SOFT)}>
                    {initials(g.firstName, g.lastName)}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-zinc-900">
                      <span className="truncate">{g.firstName} {g.lastName}</span>
                      {g.isPrimary && (
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', ACCENT_SOFT)}>
                          Principal
                        </span>
                      )}
                      {g.relationship && (
                        <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">{g.relationship}</span>
                      )}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-600">
                      {g.phone && (
                        <a href={`tel:${g.phone}`} className="inline-flex items-center gap-1 hover:text-brand">
                          <Phone size={11} className="text-zinc-400" /> {formatPhone(g.phone)}
                        </a>
                      )}
                      {g.preferredChannel && (
                        <span className="text-zinc-400">· {CHANNEL_LABEL[g.preferredChannel] ?? g.preferredChannel}</span>
                      )}
                      {g.email && (
                        <a href={`mailto:${g.email}`} className="inline-flex min-w-0 items-center gap-1 truncate hover:text-brand">
                          <Mail size={11} className="text-zinc-400" /> {g.email}
                        </a>
                      )}
                    </p>
                    {others.length > 0 && (
                      <p className="mt-1 text-xs text-zinc-500">
                        Aussi parent de :{' '}
                        {others.map((c, i) => (
                          <span key={c.id}>
                            {i > 0 && ', '}
                            <Link href={`/admin/students/${c.id}`} className="font-medium text-brand hover:underline">
                              {c.name}
                            </Link>
                            {c.className && <span className="text-zinc-400"> ({c.className})</span>}
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                </div>
                {actionable && (
                  <div className="flex shrink-0 gap-2 sm:pl-3">
                    <button type="button" className={GUARDIAN_BTN_SECONDARY} onClick={() => setChanging(g)}>
                      <PhoneCall size={13} /> Changer de numéro
                    </button>
                    <button
                      type="button"
                      className={GUARDIAN_BTN_DANGER}
                      onClick={() => {
                        setRemoveReason('')
                        setRemoving({ guardian: g, lastOne: guardians.length <= 1 })
                      }}
                    >
                      <UserMinus size={13} /> Retirer
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {formOpen && (
        <div className="mt-4 rounded-xl border border-zinc-200/70 bg-zinc-50/60 p-4">
          <p className="mb-3 text-xs font-semibold text-zinc-700">Nouveau parent</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className={GUARDIAN_LABEL}>Prénom</span>
              <input className={GUARDIAN_INPUT} value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} />
            </label>
            <label>
              <span className={GUARDIAN_LABEL}>Nom</span>
              <input className={GUARDIAN_INPUT} value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} />
            </label>
            <label>
              <span className={GUARDIAN_LABEL}>Téléphone</span>
              <input
                className={GUARDIAN_INPUT}
                inputMode="tel"
                placeholder="099 512 0980"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </label>
            <label>
              <span className={GUARDIAN_LABEL}>Lien</span>
              <input
                className={GUARDIAN_INPUT}
                placeholder="PARENT, TUTEUR…"
                value={form.relationship}
                onChange={(e) => setForm((f) => ({ ...f, relationship: e.target.value }))}
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 sm:col-span-2">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-zinc-300 accent-[rgb(var(--pf-accent))]"
                checked={form.isPrimary}
                onChange={(e) => setForm((f) => ({ ...f, isPrimary: e.target.checked }))}
              />
              Parent principal
            </label>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={upsert.isPending || !form.firstName || !form.lastName || !form.phone}
              onClick={() => upsert.mutate(undefined)}
              className={GUARDIAN_BTN_PRIMARY}
            >
              Enregistrer le parent
            </button>
          </div>
        </div>
      )}

      {changing && !conflict && (
        <ChangePhoneDialog
          guardian={changing}
          pending={detach.isPending}
          onCancel={() => setChanging(null)}
          onSubmit={(v) => detach.mutate({ guardian: changing, ...v })}
        />
      )}

      {conflict && (
        <GuardianConflictDialog
          conflict={conflict.conflict}
          typedName={conflict.typedName}
          pending={resolving}
          onResolve={conflict.retry}
          onCancel={() => {
            setConflict(null)
            setResolving(null)
          }}
        />
      )}

      {linkingSibling && (
        <LinkSiblingDialog
          studentId={studentId}
          pending={linkSibling.isPending}
          onCancel={() => setLinkingSibling(false)}
          onConfirm={(id) => linkSibling.mutate(id)}
        />
      )}

      <ConfirmDialog
        open={removing != null}
        variant="danger"
        title={removing?.lastOne ? 'Retirer le dernier parent ?' : 'Retirer ce parent de cet élève ?'}
        description={
          removing
            ? `${removing.guardian.firstName} ${removing.guardian.lastName} ne sera plus relié à cet élève. Sa fiche et ses autres enfants ne changent pas.`
            : ''
        }
        impact={removing?.lastOne ? ['Plus aucun parent ne recevra les SMS de cet élève (présences, paiements).'] : undefined}
        confirmLabel="Retirer"
        loading={unlink.isPending}
        reasonLabel={removing?.lastOne ? 'Motif (obligatoire)' : 'Motif (facultatif)'}
        reasonPlaceholder="Ex. : numéro d’une autre famille, saisi par erreur"
        reason={removeReason}
        onReasonChange={setRemoveReason}
        confirmDisabled={removing?.lastOne === true && removeReason.trim() === ''}
        onConfirm={() => removing && unlink.mutate({ ...removing, reason: removeReason })}
        onCancel={() => {
          setRemoving(null)
          setRemoveReason('')
        }}
      />
    </ProfileCard>
  )
}
