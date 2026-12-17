'use client'

import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Contact, CreditCard, Fingerprint, Loader2, Pencil, Phone, Plus, Printer, ShieldAlert, Trash2, Upload,
} from 'lucide-react'
import { pickupApi, type PickupAdult, type PickupAdultPayload } from '@/lib/admin/api/pickup.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { triggerBlobDownload } from '@/lib/download-blob'
import { useToast } from '@/providers/toast-provider'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { cn } from '@/lib/utils'
import {
  PROFILE_BTN_DANGER, PROFILE_BTN_PRIMARY, PROFILE_BTN_SECONDARY, PROFILE_INPUT, PROFILE_LABEL,
  ProfileCard, ProfileEmpty, ProfileNotice, ProfilePill,
} from './profile-ui'

const RELATIONS = ['Mère', 'Père', 'Tuteur', 'Tante', 'Oncle', 'Grand-parent', 'Frère / Sœur', 'Neveu / Nièce', 'Chauffeur', 'Autre'] as const
const ID_TYPES = ['CNI', 'Passeport', 'Permis', 'Carte d’électeur', 'Autre'] as const

type FormState = {
  lastName: string
  firstName: string
  postnom: string
  phone: string
  relationship: string
  idDocumentType: string
  idDocumentNumber: string
  studentIds: number[]
}

function emptyForm(currentStudentId: number): FormState {
  return {
    lastName: '',
    firstName: '',
    postnom: '',
    phone: '',
    relationship: 'Mère',
    idDocumentType: 'CNI',
    idDocumentNumber: '',
    studentIds: [currentStudentId],
  }
}

export function PickupAdultsPanel({ studentId }: { studentId: number }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const queryKey = ['admin', 'pickup', studentId] as const
  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => pickupApi.getHousehold(studentId),
    enabled: Number.isInteger(studentId) && studentId > 0,
  })

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<FormState>(() => emptyForm(studentId))
  const [revokeId, setRevokeId] = useState<number | null>(null)
  const [printingId, setPrintingId] = useState<number | 'all' | null>(null)
  const [uploadingId, setUploadingId] = useState<number | null>(null)
  const [editingChildrenId, setEditingChildrenId] = useState<number | null>(null)
  const [editChildIds, setEditChildIds] = useState<number[]>([])

  const adults = data?.adults ?? []
  const printableCount = adults.filter((a) => a.canPrint).length

  const createMutation = useMutation({
    mutationFn: (payload: PickupAdultPayload) => pickupApi.createAdult(studentId, payload),
    onSuccess: () => {
      toast.success('Personne autorisée enregistrée. Ajoutez la photo avant d’imprimer.')
      void queryClient.invalidateQueries({ queryKey })
      setForm(emptyForm(studentId))
      setShowForm(false)
    },
    onError: (err) => toast.error('Enregistrement impossible', getApiErrorMessage(err)),
  })

  const revokeMutation = useMutation({
    mutationFn: (adultId: number) => pickupApi.revokeAdult(adultId),
    onSuccess: () => {
      toast.success('Autorisation révoquée — la carte ne fonctionne plus')
      void queryClient.invalidateQueries({ queryKey })
      setRevokeId(null)
    },
    onError: (err) => toast.error('Révocation impossible', getApiErrorMessage(err)),
  })

  const setChildrenMutation = useMutation({
    mutationFn: ({ adultId, studentIds }: { adultId: number; studentIds: number[] }) =>
      pickupApi.setChildren(adultId, studentIds),
    onSuccess: () => {
      toast.success('Enfants autorisés mis à jour')
      void queryClient.invalidateQueries({ queryKey })
      setEditingChildrenId(null)
    },
    onError: (err) => toast.error('Mise à jour impossible', getApiErrorMessage(err)),
  })

  const childrenToggle = useMemo(
    () => (data?.household?.length ? data.household : (data?.student ? [data.student] : [])),
    [data?.household, data?.student],
  )

  function submitForm(e: React.FormEvent) {
    e.preventDefault()
    if (form.studentIds.length === 0) {
      toast.error('Cochez au moins un enfant')
      return
    }
    createMutation.mutate({
      lastName: form.lastName.trim(),
      firstName: form.firstName.trim(),
      postnom: form.postnom.trim() || undefined,
      phone: form.phone.trim(),
      relationship: form.relationship,
      idDocumentType: form.idDocumentType,
      idDocumentNumber: form.idDocumentNumber.trim(),
      studentIds: form.studentIds,
    })
  }

  async function printAdult(adult: PickupAdult, reissue = false) {
    setPrintingId(adult.id)
    try {
      const { blob, filename } = await pickupApi.downloadAdultCardPdf(adult.id, reissue)
      triggerBlobDownload(blob, filename)
      toast.success(reissue ? 'Nouvelle carte (l’ancienne n’est plus valable)' : 'Carte parent imprimée')
      void queryClient.invalidateQueries({ queryKey })
    } catch (err) {
      toast.error('Impression impossible', getApiErrorMessage(err))
    } finally {
      setPrintingId(null)
    }
  }

  async function printAll() {
    setPrintingId('all')
    try {
      const { blob, filename } = await pickupApi.downloadStudentCardsPdf(studentId)
      triggerBlobDownload(blob, filename)
      toast.success('Feuille de cartes parent imprimée')
      void queryClient.invalidateQueries({ queryKey })
    } catch (err) {
      toast.error('Impression impossible', getApiErrorMessage(err))
    } finally {
      setPrintingId(null)
    }
  }

  async function onPhoto(adultId: number, file: File | undefined) {
    if (!file) return
    setUploadingId(adultId)
    try {
      await pickupApi.uploadPhoto(adultId, file)
      toast.success('Photo enregistrée')
      void queryClient.invalidateQueries({ queryKey })
    } catch (err) {
      toast.error('Photo impossible', getApiErrorMessage(err))
    } finally {
      setUploadingId(null)
    }
  }

  return (
    <ProfileCard
      id="pickup-adults"
      icon={Contact}
      tone="emerald"
      title="Cartes parent — personnes autorisées"
      subtitle="Une carte par adulte (photo + QR) pour récupérer l’enfant"
      action={
        <>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className={PROFILE_BTN_SECONDARY}
          >
            {showForm ? 'Fermer' : <><Plus size={13} /> Déclarer</>}
          </button>
          <button
            type="button"
            onClick={() => void printAll()}
            disabled={printableCount === 0 || printingId === 'all'}
            className={PROFILE_BTN_PRIMARY}
          >
            {printingId === 'all' ? <Loader2 size={13} className="animate-spin" /> : <Printer size={13} />}
            Imprimer tout ({printableCount})
          </button>
        </>
      }
    >
      {showForm && (
        <form onSubmit={submitForm} className="mb-5 rounded-xl border border-emerald-100 bg-emerald-50/30 p-4 space-y-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
            <Plus size={13} /> Nouvelle personne autorisée
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label>
              <span className={PROFILE_LABEL}>Nom *</span>
              <input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={PROFILE_INPUT} />
            </label>
            <label>
              <span className={PROFILE_LABEL}>Postnom</span>
              <input value={form.postnom} onChange={(e) => setForm({ ...form, postnom: e.target.value })} className={PROFILE_INPUT} />
            </label>
            <label>
              <span className={PROFILE_LABEL}>Prénom *</span>
              <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={PROFILE_INPUT} />
            </label>
            <label>
              <span className={PROFILE_LABEL}>Téléphone *</span>
              <input required inputMode="tel" placeholder="+243…" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={PROFILE_INPUT} />
            </label>
            <label>
              <span className={PROFILE_LABEL}>Lien avec l’enfant</span>
              <select value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} className={PROFILE_INPUT}>
                {RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <div>
              <span className={PROFILE_LABEL}>Pièce d’identité *</span>
              <div className="flex gap-2">
                <select
                  aria-label="Type de pièce"
                  value={form.idDocumentType}
                  onChange={(e) => setForm({ ...form, idDocumentType: e.target.value })}
                  className={cn(PROFILE_INPUT, 'w-28 shrink-0 px-2')}
                >
                  {ID_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input
                  required
                  aria-label="Numéro de pièce"
                  placeholder="N°"
                  value={form.idDocumentNumber}
                  onChange={(e) => setForm({ ...form, idDocumentNumber: e.target.value })}
                  className={cn(PROFILE_INPUT, 'min-w-0')}
                />
              </div>
            </div>
          </div>
          <fieldset>
            <legend className={PROFILE_LABEL}>Enfants qu’elle a le droit de prendre</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {childrenToggle.map((child) => {
                const checked = form.studentIds.includes(child.id)
                return (
                  <label
                    key={child.id}
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors',
                      checked ? 'border-emerald-300 bg-white' : 'border-zinc-200 bg-white/60 hover:border-zinc-300',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                      checked={checked}
                      onChange={() => {
                        setForm((prev) => ({
                          ...prev,
                          studentIds: checked
                            ? prev.studentIds.filter((id) => id !== child.id)
                            : [...prev.studentIds, child.id],
                        }))
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-zinc-800">{child.name}</span>
                      <span className="block text-[11px] text-zinc-500">{child.className}</span>
                    </span>
                    {child.id === studentId && <ProfilePill tone="emerald">cette fiche</ProfilePill>}
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className={PROFILE_BTN_SECONDARY}>Annuler</button>
            <button type="submit" disabled={createMutation.isPending} className={PROFILE_BTN_PRIMARY}>
              {createMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : null}
              {createMutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-zinc-100" />)}
        </div>
      ) : adults.length === 0 ? (
        <ProfileEmpty
          icon={Contact}
          message="Aucune personne autorisée"
          hint="Déclarez les adultes qui peuvent récupérer l’enfant. Sinon, utilisez une autorisation de sortie du jour (appel au parent + pièce d’identité)."
          action={
            !showForm && (
              <button type="button" onClick={() => setShowForm(true)} className={PROFILE_BTN_PRIMARY}>
                <Plus size={13} /> Déclarer une personne
              </button>
            )
          }
        />
      ) : (
        <ul className="space-y-3">
          {adults.map((adult) => (
            <li key={adult.id} className="overflow-hidden rounded-xl border border-zinc-200/70">
              <div className="flex gap-4 p-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-100 ring-1 ring-zinc-200 flex items-center justify-center text-sm font-bold text-zinc-500">
                  {adult.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={adult.photoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    adult.name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-zinc-900">{adult.name}</p>
                    <ProfilePill tone="sky">{adult.relationship}</ProfilePill>
                    {adult.canPrint ? (
                      <ProfilePill tone={adult.card ? 'emerald' : 'zinc'}>
                        {adult.card ? 'Carte émise' : 'Prête à imprimer'}
                      </ProfilePill>
                    ) : (
                      <ProfilePill tone="amber">Photo ou enfant manquant</ProfilePill>
                    )}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-600">
                    <a href={`tel:${adult.phone}`} className="inline-flex items-center gap-1 hover:text-emerald-700">
                      <Phone size={11} className="text-zinc-400" /> {adult.phone}
                    </a>
                    {adult.idDocumentNumber && (
                      <span className="inline-flex items-center gap-1">
                        <Fingerprint size={11} className="text-zinc-400" />
                        {adult.idDocumentType ?? 'Pièce'} <span className="font-mono">{adult.idDocumentNumber}</span>
                      </span>
                    )}
                  </p>

                  {editingChildrenId === adult.id ? (
                    <div className="mt-3 space-y-2 rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-100">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">Enfants autorisés</p>
                      {childrenToggle.map((child) => {
                        const checked = editChildIds.includes(child.id)
                        return (
                          <label key={child.id} className="flex items-center gap-2 text-xs text-zinc-700">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                              checked={checked}
                              onChange={() => {
                                setEditChildIds((prev) =>
                                  checked ? prev.filter((id) => id !== child.id) : [...prev, child.id],
                                )
                              }}
                            />
                            <span className="font-medium">{child.name}</span>
                            <span className="text-zinc-400">{child.className}</span>
                          </label>
                        )
                      })}
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          disabled={editChildIds.length === 0 || setChildrenMutation.isPending}
                          onClick={() => setChildrenMutation.mutate({ adultId: adult.id, studentIds: editChildIds })}
                          className={PROFILE_BTN_PRIMARY}
                        >
                          {setChildrenMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : null}
                          Enregistrer
                        </button>
                        <button type="button" onClick={() => setEditingChildrenId(null)} className={PROFILE_BTN_SECONDARY}>
                          Annuler
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {adult.children.map((child) => (
                        <span
                          key={child.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-50 px-2 py-1 text-[11px] text-zinc-700 ring-1 ring-zinc-200/70"
                        >
                          <span className="font-medium">{child.name.split(' ').pop()}</span>
                          <span className="text-zinc-400">{child.className}</span>
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingChildrenId(adult.id)
                          setEditChildIds(adult.children.map((c) => c.id))
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
                      >
                        <Pencil size={11} /> Modifier
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50/60 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className={cn(PROFILE_BTN_SECONDARY, 'cursor-pointer py-1.5')}>
                    {uploadingId === adult.id ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                    {adult.photoUrl ? 'Changer la photo' : 'Ajouter la photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingId === adult.id}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        e.target.value = ''
                        void onPhoto(adult.id, file)
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={!adult.canPrint || printingId === adult.id}
                    onClick={() => void printAdult(adult)}
                    className={cn(PROFILE_BTN_PRIMARY, 'py-1.5')}
                  >
                    {printingId === adult.id ? <Loader2 size={12} className="animate-spin" /> : <CreditCard size={12} />}
                    Imprimer la carte
                  </button>
                  {adult.card && (
                    <button
                      type="button"
                      disabled={printingId === adult.id}
                      onClick={() => void printAdult(adult, true)}
                      className="text-[11px] font-medium text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline"
                    >
                      Carte perdue ? Rééditer
                    </button>
                  )}
                </div>
                <button type="button" onClick={() => setRevokeId(adult.id)} className={cn(PROFILE_BTN_DANGER, 'py-1.5')}>
                  <Trash2 size={12} /> Révoquer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ProfileNotice icon={ShieldAlert} className="mt-4">
        La carte parent ne sert pas au pointage du matin. Pour une personne non déclarée, créez une autorisation de sortie.
      </ProfileNotice>

      <ConfirmDialog
        open={revokeId != null}
        title="Révoquer cette personne ?"
        description="Sa carte ne pourra plus être utilisée pour récupérer les enfants. Vous pourrez en déclarer une autre ensuite."
        confirmLabel="Révoquer"
        variant="danger"
        loading={revokeMutation.isPending}
        onConfirm={() => revokeId != null && revokeMutation.mutate(revokeId)}
        onCancel={() => setRevokeId(null)}
      />
    </ProfileCard>
  )
}
