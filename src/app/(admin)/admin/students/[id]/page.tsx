'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft, User, CheckCircle2, XCircle, Clock, ShieldAlert,
  FileCheck, Loader2, FileEdit, Camera, Upload, Trash2, FileImage, CreditCard,
  FileDown, Printer, Wallet, FileMinus, Mail, DoorOpen, Contact, Briefcase,
  Info, ScanFace, ShieldOff, Phone, Cake, GraduationCap, HeartPulse, Hash,
  Ban, Lock, Unlock, UserCheck, Receipt, Scale, Fingerprint,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  useStudentDetail, useStudentActivity, useDossierStatus, useSecurityAction,
  useEnrollmentDetail, useSyncBalance, useToggleLock, useLogPiiAccess,
  useUploadStudentPhoto, useUploadStudentDocument, useDeleteCloudinaryFile, useUpdateBiometrics,
  useSchoolBranding,
} from '@/lib/hooks/use-admin'
import type { StudentSecurityAction } from '@/types/admin'
import { SessionEnrollmentsTable } from '@/components/admin/enrollments/session-enrollments-table'
import { StudentFinanceBadges } from '@/components/admin/students/student-finance-badges'
import { StudentCardPhoto } from '@/components/student-card/student-card-photo'
import { LazyStudentCard } from '@/components/student-card/lazy-student-card'
import {
  buildStudentCardData,
  buildStudentQrPayload,
} from '@/lib/student-card/utils'
import {
  downloadStudentCardPdf,
  printStudentCard,
} from '@/lib/student-card/export-actions'
import { AdminProfileModal } from '@/components/admin/students/admin-profile-modal'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/providers/toast-provider'
import { useAuth } from '@/providers/auth-provider'
import { isItDesk } from '@/types/auth'
import { enrollmentsApi } from '@/lib/admin/api/enrollments.api'
import { triggerBlobDownload } from '@/lib/download-blob'
import { labelBiometricStatus } from '@/lib/business-labels'
import { getApiErrorMessage } from '@/lib/api/client'
import { formatStudentDisplayName } from '@/lib/admin/normalizers'
import { formatRdcFullName } from '@/lib/utils/student-name.util'
import { useSchoolMoney } from '@/lib/finance/use-school-money'
import { StudentFinanceDashboard } from '@/components/finance/student-dashboard/StudentFinanceDashboard'
import { StudentFeeAssignmentPanel } from '@/components/admin/students/StudentFeeAssignmentPanel'
import { StudentFeeObligationsPanel } from '@/components/admin/students/StudentFeeObligationsPanel'
import { StudentCategoryCard } from '@/components/admin/students/student-category-card'
import { NeedsReviewBadge, UnpricedAlert } from '@/components/admin/student-categories/category-alerts'
import { useUnpricedStudents } from '@/lib/admin/student-categories/hooks'
import { StudentCategoryBadge, useStudentCategoryDisplay } from '@/components/admin/students/student-category-badge'
import { PickupAdultsPanel } from '@/components/admin/students/PickupAdultsPanel'
import { StudentInfirmaryPanel } from '@/components/admin/students/StudentInfirmaryPanel'
import { StudentGuardiansPanel } from '@/components/admin/students/StudentGuardiansPanel'
import { StudentAdministrativeCareerPanel } from '@/components/admin/students/StudentAdministrativeCareerPanel'
import { StudentClassTransferPanel } from '@/components/admin/students/StudentClassTransferPanel'
import { StudentCampusTransferPanel } from '@/components/admin/students/StudentCampusTransferPanel'
import { StudentPhotoCapture } from '@/components/students/StudentPhotoCapture'
import { NumeroCourtBadge } from '@/components/students/NumeroCourtBadge'
import {
  PROFILE_BTN_PRIMARY, PROFILE_BTN_SECONDARY, PROFILE_CARD, PROFILE_INPUT, PROFILE_LABEL,
  ProfileCard, ProfileCardHeader, ProfileModal, ProfileNotice,
} from '@/components/admin/students/profile-ui'

function RevokeIssuedDocumentPanel() {
  const toast = useToast()
  const [documentRef, setDocumentRef] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const onRevoke = async () => {
    if (!documentRef.trim()) {
      toast.error('Référence requise', 'Indiquez le numéro du document.')
      return
    }
    setBusy(true)
    try {
      const result = await enrollmentsApi.revokeIssuedDocument({
        documentRef: documentRef.trim(),
        reason: reason.trim() || undefined,
      })
      toast.success('Document révoqué', 'Le document n’est plus valable à la vérification.')
      setDocumentRef('')
      setReason('')
    } catch (err) {
      toast.error('Révocation impossible', getApiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ProfileCard
      icon={ShieldOff}
      tone="red"
      title="Révoquer un document émis"
      subtitle="Invalide immédiatement le QR / code de vérification (fiche, attestation…)"
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <label>
          <span className={PROFILE_LABEL}>N° du document</span>
          <input
            value={documentRef}
            onChange={(e) => setDocumentRef(e.target.value)}
            placeholder="Ex. INS-2026-00042"
            className={cn(PROFILE_INPUT, 'font-mono')}
          />
        </label>
        <label>
          <span className={PROFILE_LABEL}>Motif (facultatif)</span>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={PROFILE_INPUT}
          />
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onRevoke()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldOff size={16} />}
          {busy ? 'Révocation…' : 'Révoquer'}
        </button>
      </div>
    </ProfileCard>
  )
}

function Sk({ className }: { className?: string }) {
  return <div className={cn('rounded-xl bg-zinc-100 animate-pulse', className)} />
}

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  ACTIVE:    { label: 'Actif',    cls: 'bg-emerald-50 text-emerald-700' },
  INACTIVE:  { label: 'Inactif', cls: 'bg-zinc-100 text-zinc-500' },
  SUSPENDED: { label: 'Suspendu', cls: 'bg-red-50 text-red-700' },
}

function ageLabel(dateOfBirth?: string): string | null {
  if (!dateOfBirth) return null
  const born = new Date(dateOfBirth)
  if (Number.isNaN(born.getTime())) return null
  const now = new Date()
  let years = now.getFullYear() - born.getFullYear()
  const monthDelta = now.getMonth() - born.getMonth()
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < born.getDate())) years -= 1
  if (years < 0 || years > 30) return null
  return `${years} ans`
}

function isSameLocalDay(iso?: string): boolean {
  if (!iso) return false
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return false
  const now = new Date()
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

function todayPresenceLabel(lastPresence?: string, status?: string): { label: string; tone: 'ok' | 'warn' | 'bad' | 'neutral' } {
  if (!isSameLocalDay(lastPresence)) return { label: 'Non pointé', tone: 'neutral' }
  if (status === 'PRESENT') return { label: 'Présent aujourd’hui', tone: 'ok' }
  if (status === 'LATE') return { label: 'En retard', tone: 'warn' }
  if (status === 'ABSENT') return { label: 'Absent aujourd’hui', tone: 'bad' }
  return { label: 'Pointé aujourd’hui', tone: 'ok' }
}

function activitySentence(evt: Record<string, unknown>, index: number): { key: string; text: string } {
  const type = String(evt.type ?? '')
  const title = typeof evt.title === 'string' ? evt.title : ''
  const description = typeof evt.description === 'string' ? evt.description : ''
  const rawDate = (evt.date ?? evt.createdAt) as string | undefined
  const parsed = rawDate ? new Date(rawDate) : null
  const day = parsed && !Number.isNaN(parsed.getTime())
    ? parsed.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
    : ''

  let text = title || description || 'Activité'
  if (/^Présence\s*:/i.test(title)) {
    const status = title.split(':').pop()?.trim()
    text = status === 'LATE' ? `En retard le ${day}` : status === 'ABSENT' ? `Absent le ${day}` : `Présent le ${day}`
  } else if (/^Paiement\s*:/i.test(title)) {
    text = `Paiement ${title.replace(/^Paiement\s*:\s*/i, '')}`.trim()
  } else if (type === 'PRESENCE' && !title && day) {
    text = `Présent le ${day}`
  }

  return { key: String(evt.id ?? `${type}-${rawDate ?? index}`), text }
}

function GlancePill({
  label, tone, icon: Icon,
}: {
  label: string
  tone: 'ok' | 'warn' | 'bad' | 'neutral'
  icon?: React.ElementType
}) {
  // Tons doux : fond -50, bordure -200, texte -800 (contraste AA).
  const toneClass =
    tone === 'ok'
      ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
      : tone === 'warn'
        ? 'bg-amber-50 text-amber-800 ring-amber-200'
        : tone === 'bad'
          ? 'bg-red-50 text-red-800 ring-red-200'
          : 'bg-zinc-100 text-zinc-700 ring-zinc-200'
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset', toneClass)}>
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />}
      {label}
    </span>
  )
}

const CARD = PROFILE_CARD

type ProfileTab = 'dossier' | 'finance' | 'badge' | 'sortie' | 'parcours' | 'activite'

const PROFILE_TABS: { id: ProfileTab; label: string; icon: React.ElementType }[] = [
  { id: 'dossier', label: 'Dossier', icon: User },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'badge', label: 'Badge & pièces', icon: CreditCard },
  { id: 'sortie', label: 'Récupération & sortie', icon: Contact },
  { id: 'parcours', label: 'Parcours & transferts', icon: Briefcase },
  { id: 'activite', label: 'Activité', icon: Clock },
]

const CardHeader = ProfileCardHeader

/** Une donnée du dossier : libellé au-dessus, valeur dessous — alignée dans une grille. */
function Field({
  label,
  value,
  action,
  skipEmpty,
  mono,
  wide,
}: {
  label: string
  value?: string | null
  action?: React.ReactNode
  skipEmpty?: boolean
  mono?: boolean
  wide?: boolean
}) {
  const text = value?.trim() ?? ''
  if (!text && skipEmpty) return null
  return (
    <div className={cn('min-w-0', wide && 'sm:col-span-2 lg:col-span-3')}>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">{label}</dt>
      <dd className="mt-1 flex items-center gap-2 min-w-0">
        <span
          className={cn(
            'text-sm break-words min-w-0',
            text ? 'font-medium text-zinc-900' : 'italic text-zinc-400',
            mono && text && 'font-mono',
          )}
        >
          {text || 'À compléter'}
        </span>
        {action}
      </dd>
    </div>
  )
}

function FieldGroup({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <section className="px-5 py-5">
      <h3 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
        <Icon size={16} className="text-zinc-400" />
        {title}
      </h3>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>
    </section>
  )
}

/** Fait clé de l'en-tête (classe, année, matricule…). */
function HeaderFact({ label, icon: Icon, children }: { label: string; icon?: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
        {Icon && <Icon size={16} />}
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-semibold text-zinc-900">{children}</dd>
    </div>
  )
}

const EXIT_REASONS = [
  { value: 'TRANSFER', label: 'Transfert vers un autre établissement' },
  { value: 'END_CYCLE', label: 'Fin de cycle' },
  { value: 'FAMILY', label: 'Demande de la famille' },
  { value: 'RELOCATION', label: 'Changement de résidence' },
  { value: 'HEALTH', label: 'Raisons de santé' },
  { value: 'ABANDON', label: 'Abandon de scolarité' },
  { value: 'OTHER', label: 'Motif administratif' },
] as const

const SUMMONS_REASONS = [
  { value: 'MEETING', label: 'Entretien avec la direction' },
  { value: 'ABSENCE', label: 'Absences répétées' },
  { value: 'DISCIPLINE', label: 'Entretien disciplinaire' },
  { value: 'DOSSIER', label: 'Dossier administratif incomplet' },
  { value: 'OTHER', label: 'Motif administratif' },
] as const

const EXIT_PASS_REASONS = [
  { value: 'FAMILY', label: 'Convenance familiale' },
  { value: 'MEDICAL', label: 'Raison médicale' },
  { value: 'ADMIN', label: 'Démarche administrative' },
  { value: 'SPORT', label: 'Activité scolaire / sportive' },
  { value: 'OTHER', label: 'Autre motif autorisé' },
] as const

function todayIsoDate() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isYoungPickupStudent(dateOfBirth?: string, className?: string) {
  if (/maternel|prescol|préscol|garderie|creche|crèche|jardin/i.test(className ?? '')) return true
  if (!dateOfBirth) return false
  const years = (Date.now() - new Date(dateOfBirth).getTime()) / (365.25 * 86_400_000)
  return years >= 0 && years < 7
}

const MODAL_LABEL = 'block text-xs font-medium text-zinc-600 mb-1.5'

/** Option à cocher présentée comme une carte (radio / case). */
const CHOICE =
  'flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 py-3 text-sm text-zinc-700 transition-colors hover:border-zinc-300 has-[:checked]:border-emerald-300 has-[:checked]:bg-emerald-50/50'
const RADIO = 'mt-0.5 h-4 w-4 shrink-0 border-zinc-300 text-emerald-600 focus:ring-emerald-500'
const CHECK = 'mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500'

function modalFooter(formId: string, onClose: () => void, loading: boolean) {
  return (
    <>
      <button type="button" onClick={onClose} className={PROFILE_BTN_SECONDARY}>
        Annuler
      </button>
      <button type="submit" form={formId} disabled={loading} className={PROFILE_BTN_PRIMARY}>
        {loading ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
        {loading ? 'Génération…' : 'Télécharger le PDF'}
      </button>
    </>
  )
}

function deskDocButtonClass(disabled?: boolean) {
  return cn(
    'h-9 w-full flex items-center gap-2 px-3 rounded-xl text-xs font-medium border border-zinc-200 bg-white text-zinc-700 hover:border-emerald-200 hover:bg-emerald-50/50 hover:text-emerald-800 disabled:opacity-50 disabled:hover:bg-white disabled:hover:border-zinc-200 disabled:hover:text-zinc-700 transition-colors',
    disabled && 'opacity-50',
  )
}

function ExitCertificateModal({ studentId, onClose }: { studentId: number; onClose: () => void }) {
  const toast = useToast()
  const [reason, setReason] = useState<string>('TRANSFER')
  const [destination, setDestination] = useState('')
  const [destinationCity, setDestinationCity] = useState('')
  const [exitDate, setExitDate] = useState(todayIsoDate)
  const [observations, setObservations] = useState('')
  const [nothingToReport, setNothingToReport] = useState(true)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const { blob, filename } = await enrollmentsApi.downloadExitCertificatePdf(studentId, {
        reason: reason || undefined,
        destination: destination.trim() || undefined,
        destinationCity: destinationCity.trim() || undefined,
        exitDate: exitDate || undefined,
        observations: observations.trim() || undefined,
        nothingToReport: nothingToReport ? '1' : '0',
      })
      triggerBlobDownload(blob, filename)
      toast.success('Certificat de radiation', filename)
      onClose()
    } catch (err) {
      toast.error('Radiation impossible', getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <ProfileModal
      icon={FileMinus}
      tone="red"
      title="Certificat de radiation"
      subtitle="Impression seule — n’inactive pas le dossier"
      onClose={onClose}
      footer={modalFooter('exit-certificate-form', onClose, loading)}
    >
        <ProfileNotice icon={Info} className="mb-5">
          Document officiel de guichet (identité RDC, scolarité, n° de pièce). Un admin clôture le statut si besoin.
        </ProfileNotice>
        <form id="exit-certificate-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={MODAL_LABEL}>Motif</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={PROFILE_INPUT}
            >
              {EXIT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={MODAL_LABEL}>Date de radiation</label>
            <input
              type="date"
              required
              value={exitDate}
              onChange={(e) => setExitDate(e.target.value)}
              className={PROFILE_INPUT}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className={MODAL_LABEL}>
                Établissement d&apos;accueil
              </label>
              <input
                type="text"
                maxLength={120}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Ex. Collège Saint-Joseph"
                className={PROFILE_INPUT}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className={MODAL_LABEL}>Ville d&apos;accueil</label>
              <input
                type="text"
                maxLength={80}
                value={destinationCity}
                onChange={(e) => setDestinationCity(e.target.value)}
                placeholder="Ex. Lubumbashi"
                className={PROFILE_INPUT}
              />
            </div>
          </div>
          <div>
            <label className={MODAL_LABEL}>
              Observations <span className="text-zinc-400">(optionnel)</span>
            </label>
            <textarea
              maxLength={280}
              rows={3}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Mention libre pour l’établissement d’accueil (pas de montants)."
              className={PROFILE_INPUT}
            />
          </div>
          <label className={CHOICE}>
            <input
              type="checkbox"
              checked={nothingToReport}
              onChange={(e) => setNothingToReport(e.target.checked)}
              className={CHECK}
            />
            <span>
              Mention « rien à signaler » sur le plan disciplinaire
              <span className="block text-xs text-zinc-400">Décochez si le document ne doit pas porter cette phrase.</span>
            </span>
          </label>
        </form>
    </ProfileModal>
  )
}

function ParentSummonsModal({ studentId, onClose }: { studentId: number; onClose: () => void }) {
  const toast = useToast()
  const [reason, setReason] = useState('MEETING')
  const [meetingDate, setMeetingDate] = useState(todayIsoDate)
  const [meetingTime, setMeetingTime] = useState('09:00')
  const [location, setLocation] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const { blob, filename } = await enrollmentsApi.downloadParentSummonsPdf(studentId, {
        reason: reason || undefined,
        meetingDate: meetingDate || undefined,
        meetingTime: meetingTime || undefined,
        location: location.trim() || undefined,
        note: note.trim() || undefined,
      })
      triggerBlobDownload(blob, filename)
      toast.success('Convocation parent', filename)
      onClose()
    } catch (err) {
      toast.error('Convocation impossible', getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <ProfileModal
      icon={Mail}
      tone="sky"
      title="Convocation parent"
      subtitle="Impression seule — aucun SMS ni notification n’est envoyé"
      onClose={onClose}
      footer={modalFooter('parent-summons-form', onClose, loading)}
    >
        <form id="parent-summons-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={MODAL_LABEL}>Objet</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={PROFILE_INPUT}
            >
              {SUMMONS_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={MODAL_LABEL}>Date</label>
              <input
                type="date"
                required
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className={PROFILE_INPUT}
              />
            </div>
            <div>
              <label className={MODAL_LABEL}>Heure</label>
              <input
                type="time"
                value={meetingTime}
                onChange={(e) => setMeetingTime(e.target.value)}
                className={PROFILE_INPUT}
              />
            </div>
          </div>
          <div>
            <label className={MODAL_LABEL}>
              Lieu <span className="text-zinc-400">(défaut : secrétariat)</span>
            </label>
            <input
              type="text"
              maxLength={120}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Secrétariat de l'établissement"
              className={PROFILE_INPUT}
            />
          </div>
          <div>
            <label className={MODAL_LABEL}>
              Mention <span className="text-zinc-400">(optionnel)</span>
            </label>
            <textarea
              maxLength={280}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex. Merci d'apporter le carnet de correspondance."
              className={PROFILE_INPUT}
            />
          </div>
        </form>
    </ProfileModal>
  )
}

function ExitPassModal({
  studentId,
  youngChild,
  dossierParentName,
  dossierParentPhone,
  onClose,
}: {
  studentId: number
  youngChild: boolean
  dossierParentName?: string | null
  dossierParentPhone?: string | null
  onClose: () => void
}) {
  const toast = useToast()
  const [reason, setReason] = useState('FAMILY')
  const [exitDate, setExitDate] = useState(todayIsoDate)
  const [timeFrom, setTimeFrom] = useState('10:00')
  const [timeTo, setTimeTo] = useState('12:00')
  const [destination, setDestination] = useState('')
  const [companion, setCompanion] = useState('')
  const [unaccompanied, setUnaccompanied] = useState(false)
  const [parentVisa, setParentVisa] = useState<'PRESENT' | 'PHONE' | 'NONE'>(youngChild ? 'PRESENT' : 'PHONE')
  const [pickerKind, setPickerKind] = useState<'LINKED' | 'MANDATED'>('LINKED')
  const [pickerPhone, setPickerPhone] = useState('')
  const [pickerIdNumber, setPickerIdNumber] = useState('')
  const [pickerRelation, setPickerRelation] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (youngChild && pickerKind === 'MANDATED' && !pickerIdNumber.trim()) {
      toast.error('Pièce obligatoire', 'Pour un enfant en bas âge, notez la pièce d’identité de la personne.')
      return
    }
    if (youngChild && pickerKind === 'MANDATED' && parentVisa === 'NONE') {
      toast.error('Appel parent', 'Confirmez par téléphone que le parent a envoyé cette personne.')
      return
    }
    setLoading(true)
    try {
      const { blob, filename } = await enrollmentsApi.downloadExitPassPdf(studentId, {
        reason: reason || undefined,
        exitDate: exitDate || undefined,
        timeFrom: timeFrom || undefined,
        timeTo: timeTo || undefined,
        destination: destination.trim() || undefined,
        companion: unaccompanied ? undefined : companion.trim() || undefined,
        unaccompanied: !youngChild && unaccompanied ? '1' : undefined,
        parentVisa: youngChild && parentVisa === 'NONE' ? 'PHONE' : parentVisa,
        pickerKind,
        pickerName: companion.trim() || undefined,
        pickerPhone: pickerPhone.trim() || undefined,
        pickerIdNumber: pickerIdNumber.trim() || undefined,
        pickerRelation: pickerRelation.trim() || undefined,
        note: note.trim() || undefined,
      })
      triggerBlobDownload(blob, filename)
      toast.success('Autorisation de sortie', filename)
      onClose()
    } catch (err) {
      toast.error('Autorisation impossible', getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <ProfileModal
      icon={DoorOpen}
      tone="amber"
      title="Autorisation de sortie"
      subtitle={youngChild ? 'Enfant en bas âge — pas de sortie seule' : 'Pour une personne sans carte parent'}
      onClose={onClose}
      size="lg"
      footer={modalFooter('exit-pass-form', onClose, loading)}
    >
        <form id="exit-pass-form" onSubmit={handleSubmit} className="space-y-5">
          <ProfileNotice tone={youngChild ? 'amber' : 'zinc'} icon={Info}>
            {youngChild
              ? 'Comparez la personne au dossier, ou notez un mandat (pièce + appel au parent).'
              : 'Autorisation du jour. Demandez une signature ou appelez le parent.'}
            {youngChild && (
              <span className="mt-1 block font-medium">
                Dossier parent : {dossierParentName || 'non lié'} {dossierParentPhone ? `· ${dossierParentPhone}` : ''} — vérifiez la pièce avant de remettre l’enfant.
              </span>
            )}
          </ProfileNotice>
          <fieldset className="space-y-2">
            <legend className={MODAL_LABEL}>Qui récupère l’enfant ?</legend>
            {([
              { value: 'LINKED' as const, label: 'Parent / tuteur du dossier', hint: 'Comparer nom et téléphone avec la fiche.' },
              { value: 'MANDATED' as const, label: 'Personne non déclarée à l’inscription', hint: 'Sans carte parent : pièce d’identité et appel au parent.' },
            ]).map((opt) => (
              <label key={opt.value} className={CHOICE}>
                <input
                  type="radio"
                  name="pickerKind"
                  checked={pickerKind === opt.value}
                  onChange={() => {
                    setPickerKind(opt.value)
                    if (opt.value === 'MANDATED') setParentVisa('PHONE')
                    if (opt.value === 'LINKED') setParentVisa('PRESENT')
                  }}
                  className={RADIO}
                />
                <span>
                  <span className="block font-medium text-zinc-900">{opt.label}</span>
                  <span className="block text-xs text-zinc-500">{opt.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className={MODAL_LABEL}>Accord parent</legend>
            {([
              { value: 'PHONE' as const, label: 'Parent prévenu par téléphone', hint: 'Le n° du dossier est imprimé. Pas de signature sur place.' },
              { value: 'PRESENT' as const, label: 'Parent ou accompagnateur présent', hint: 'Il signe le papier au guichet.' },
              ...(!youngChild
                ? [{ value: 'NONE' as const, label: 'Autorisation du secrétariat seulement', hint: 'Activité scolaire, parent injoignable, etc.' }]
                : []),
            ]).map((opt) => (
              <label key={opt.value} className={CHOICE}>
                <input
                  type="radio"
                  name="parentVisa"
                  checked={parentVisa === opt.value}
                  onChange={() => setParentVisa(opt.value)}
                  className={RADIO}
                />
                <span>
                  <span className="block font-medium text-zinc-900">{opt.label}</span>
                  <span className="block text-xs text-zinc-500">{opt.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1">
            <label className={MODAL_LABEL}>Motif</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={PROFILE_INPUT}
            >
              {EXIT_PASS_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className={MODAL_LABEL}>Date</label>
            <input
              type="date"
              required
              value={exitDate}
              onChange={(e) => setExitDate(e.target.value)}
              className={PROFILE_INPUT}
            />
          </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={MODAL_LABEL}>Sortie à</label>
              <input
                type="time"
                value={timeFrom}
                onChange={(e) => setTimeFrom(e.target.value)}
                className={PROFILE_INPUT}
              />
            </div>
            <div>
              <label className={MODAL_LABEL}>Retour prévu</label>
              <input
                type="time"
                value={timeTo}
                onChange={(e) => setTimeTo(e.target.value)}
                className={PROFILE_INPUT}
              />
            </div>
          </div>
          <div>
            <label className={MODAL_LABEL}>
              Destination <span className="text-zinc-400">(optionnel)</span>
            </label>
            <input
              type="text"
              maxLength={120}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Ex. Centre de santé, domicile"
              className={PROFILE_INPUT}
            />
          </div>
          {!youngChild && (
            <label className={CHOICE}>
              <input
                type="checkbox"
                checked={unaccompanied}
                onChange={(e) => setUnaccompanied(e.target.checked)}
                className={CHECK}
              />
              <span className="font-medium text-zinc-900">Sortie seule / seul (sans accompagnateur)</span>
            </label>
          )}
          {!unaccompanied && (
            <div>
              <label className={MODAL_LABEL}>
                {pickerKind === 'MANDATED' ? 'Nom de la personne envoyée' : 'Nom de la personne présente'}
                {pickerKind === 'LINKED' ? <span className="text-zinc-400"> (défaut : parent du dossier)</span> : null}
              </label>
              <input
                type="text"
                maxLength={120}
                required={pickerKind === 'MANDATED'}
                value={companion}
                onChange={(e) => setCompanion(e.target.value)}
                placeholder={pickerKind === 'MANDATED' ? 'Ex. KABANGE Paul' : dossierParentName || "Nom de l'accompagnateur"}
                className={PROFILE_INPUT}
              />
            </div>
          )}
          {pickerKind === 'MANDATED' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={MODAL_LABEL}>Lien avec l’enfant</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={pickerRelation}
                    onChange={(e) => setPickerRelation(e.target.value)}
                    placeholder="Tante, oncle, chauffeur…"
                    className={PROFILE_INPUT}
                  />
                </div>
                <div>
                  <label className={MODAL_LABEL}>Tél. de cette personne</label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={pickerPhone}
                    onChange={(e) => setPickerPhone(e.target.value)}
                    placeholder="+243…"
                    className={PROFILE_INPUT}
                  />
                </div>
              </div>
              <div>
                <label className={MODAL_LABEL}>
                  Pièce d’identité {youngChild ? '*' : <span className="text-zinc-400">(recommandé)</span>}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  required={youngChild}
                  value={pickerIdNumber}
                  onChange={(e) => setPickerIdNumber(e.target.value)}
                  placeholder="N° carte d’électeur, permis…"
                  className={PROFILE_INPUT}
                />
              </div>
            </>
          )}
          <div>
            <label className={MODAL_LABEL}>
              Mention <span className="text-zinc-400">(optionnel)</span>
            </label>
            <textarea
              maxLength={280}
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex. Reprise des cours l'après-midi."
              className={PROFILE_INPUT}
            />
          </div>
        </form>
    </ProfileModal>
  )
}

function BiometricsUpdateModal({ studentId, onClose }: { studentId: number; onClose: () => void }) {
  const toast = useToast()
  const { mutate, isPending } = useUpdateBiometrics()
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!file) { setError('Sélectionnez une photo'); return }
    mutate({ studentId, photo: file }, {
      onSuccess: () => { toast.success('Biométrie mise à jour'); onClose() },
      onError: (err) => setError(getApiErrorMessage(err)),
    })
  }

  return (
    <ProfileModal
      icon={ScanFace}
      title="Mettre à jour la biométrie"
      subtitle="Photo du visage utilisée pour la reconnaissance"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={PROFILE_BTN_SECONDARY}>Annuler</button>
          <button type="submit" form="biometrics-form" disabled={isPending} className={PROFILE_BTN_PRIMARY}>
            {isPending ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            {isPending ? 'Envoi…' : 'Mettre à jour'}
          </button>
        </>
      }
    >
        <form id="biometrics-form" onSubmit={handleSubmit} className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-8 text-center hover:border-emerald-300 hover:bg-emerald-50/30">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white ring-1 ring-zinc-200">
              <Camera size={20} className="text-zinc-400" />
            </span>
            <span className="text-sm font-medium text-zinc-700">{file ? file.name : 'Choisir une photo du visage'}</span>
            <span className="text-xs text-zinc-400">Visage de face, bien éclairé</span>
            <input
              type="file" accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
          {error && <ProfileNotice tone="red">{error}</ProfileNotice>}
        </form>
    </ProfileModal>
  )
}

function extractCloudinaryPublicId(url?: string): string | undefined {
  if (!url) return undefined
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.\w+$/)
  return match?.[1]
}

function PhotoDocumentsCard({ studentId, firstName, lastName, photoUrl, birthCertificateUrl, enrollmentFormUrl }: {
  studentId: number
  firstName: string
  lastName: string
  photoUrl?: string
  birthCertificateUrl?: string
  enrollmentFormUrl?: string
}) {
  const toast = useToast()
  const { mutate: uploadPhoto, isPending: uploadingPhoto } = useUploadStudentPhoto()
  const { mutate: uploadDocument, isPending: uploadingDocument } = useUploadStudentDocument()
  const { mutateAsync: deleteFile, isPending: deleting } = useDeleteCloudinaryFile()
  const [deleteTarget, setDeleteTarget] = useState<{ publicId: string; label: string } | null>(null)
  const [webcamOpen, setWebcamOpen] = useState(false)

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    uploadPhoto({ studentId, file }, {
      onSuccess: () => toast.success('Photo mise à jour'),
      onError: (err) => toast.error('Upload impossible', getApiErrorMessage(err)),
    })
  }

  function handleWebcamCapture(file: File) {
    uploadPhoto({ studentId, file }, {
      onSuccess: () => toast.success('Photo mise à jour'),
      onError: (err) => toast.error('Upload impossible', getApiErrorMessage(err)),
    })
  }

  function handleDocumentChange(documentType: 'certificates' | 'reports') {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      uploadDocument({ studentId, documentType, file }, {
        onSuccess: () => toast.success('Document téléversé'),
        onError: (err) => toast.error('Upload impossible', getApiErrorMessage(err)),
      })
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      await deleteFile({ studentId, publicId: deleteTarget.publicId })
      toast.success('Fichier supprimé')
    } catch (err) {
      toast.error('Suppression impossible', getApiErrorMessage(err))
    } finally {
      setDeleteTarget(null)
    }
  }

  const documents: { type: 'certificates' | 'reports'; label: string; url?: string }[] = [
    { type: 'certificates', label: 'Certificat de naissance', url: birthCertificateUrl },
    { type: 'reports', label: "Fiche d'inscription", url: enrollmentFormUrl },
  ]

  return (
    <div className={CARD}>
      <CardHeader icon={Camera} title="Photo et documents" subtitle="Photo du badge, acte de naissance, fiche d’inscription" />
      <div className="p-5">
      <div className="flex items-start gap-4">
        <div className="w-20 h-20 rounded-2xl overflow-hidden flex-shrink-0 ring-1 ring-zinc-200">
          <StudentCardPhoto photoUrl={photoUrl ?? null} firstName={firstName} lastName={lastName} />
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-600 hover:bg-zinc-50 cursor-pointer">
              <Upload size={16} />
              {uploadingPhoto ? 'Envoi...' : 'Changer la photo'}
              <input type="file" accept="image/*" className="hidden" disabled={uploadingPhoto} onChange={handlePhotoChange} />
            </label>
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => setWebcamOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
            >
              <Camera size={16} />
              Webcam
            </button>
          </div>
          {photoUrl && (() => {
            const publicId = extractCloudinaryPublicId(photoUrl)
            return publicId ? (
              <button
                type="button"
                onClick={() => setDeleteTarget({ publicId, label: 'Photo élève' })}
                className="flex items-center gap-1 text-xs text-red-600 hover:text-red-700"
              >
                <Trash2 size={16} /> Supprimer
              </button>
            ) : null
          })()}
        </div>
      </div>

      <StudentPhotoCapture
        open={webcamOpen}
        onClose={() => setWebcamOpen(false)}
        title="Photo élève"
        onCapture={handleWebcamCapture}
      />

      <div className="mt-5 divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200/70">
        {documents.map((doc) => {
          const publicId = extractCloudinaryPublicId(doc.url)
          return (
            <div key={doc.type} className="flex items-center justify-between gap-2 px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <FileImage size={16} className="text-zinc-400 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-700 truncate">{doc.label}</p>
                  {doc.url ? (
                    <a href={doc.url} target="_blank" rel="noreferrer" className="text-[11px] text-emerald-600 hover:underline">
                      Voir le fichier
                    </a>
                  ) : (
                    <p className="text-[11px] text-zinc-400">Aucun fichier</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-200 text-[11px] text-zinc-600 hover:bg-zinc-50 cursor-pointer">
                  <Upload size={16} />
                  {uploadingDocument ? '...' : 'Téléverser'}
                  <input type="file" className="hidden" disabled={uploadingDocument} onChange={handleDocumentChange(doc.type)} />
                </label>
                {publicId && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ publicId, label: doc.label })}
                    className="p-1 rounded-lg border border-red-100 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
      </div>

      <ConfirmDialog
        open={deleteTarget != null}
        title="Supprimer ce fichier ?"
        description="Cette action est irréversible."
        impact={deleteTarget ? [deleteTarget.label] : []}
        confirmLabel="Supprimer"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

function DossierCheck({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-xl px-3 py-2.5 ring-1',
        ok ? 'bg-emerald-50/70 ring-emerald-100' : 'bg-zinc-50 ring-zinc-100',
      )}
    >
      {ok ? <CheckCircle2 size={16} className="shrink-0 text-emerald-600" /> : <XCircle size={16} className="shrink-0 text-zinc-300" />}
      <span className={cn('text-xs font-medium leading-tight', ok ? 'text-emerald-800' : 'text-zinc-500')}>{label}</span>
    </div>
  )
}

function PresenceStat({ label, value, tone }: { label: string; value: number; tone: 'emerald' | 'amber' | 'red' }) {
  const tones = {
    emerald: { text: 'text-emerald-700', box: 'bg-emerald-50 ring-emerald-200', icon: CheckCircle2 },
    amber: { text: 'text-amber-700', box: 'bg-amber-50 ring-amber-200', icon: Clock },
    red: { text: 'text-red-700', box: 'bg-red-50 ring-red-200', icon: XCircle },
  }
  const { text, box, icon: Icon } = tones[tone]
  return (
    <div className={cn('rounded-xl px-3 py-2.5 text-center ring-1 ring-inset', box)}>
      <Icon className={cn('mx-auto h-4 w-4', text)} aria-hidden />
      <p className={cn('mt-1 text-lg font-bold leading-none tabular-nums', text)}>{value}</p>
      <p className="mt-1 text-[11px] font-medium text-zinc-600">{label}</p>
    </div>
  )
}

export default function StudentDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-50 p-4 sm:p-8 space-y-4 max-w-6xl mx-auto">
          <div className="h-8 w-48 rounded-xl bg-zinc-200 animate-pulse" />
          <div className="h-48 rounded-xl bg-zinc-200 animate-pulse" />
          <div className="h-64 rounded-xl bg-zinc-200 animate-pulse" />
        </div>
      }
    >
      <StudentDetailPageContent />
    </Suspense>
  )
}

function StudentDetailPageContent() {
  const { format: fmtMoney } = useSchoolMoney()
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const toast = useToast()
  const { user } = useAuth()
  const deskOnly = isItDesk(user?.role)
  const studentId = Number(id)
  // Catégorie d'élève (Ancien, Nouveau…) : badge seulement si l'école en utilise.
  const categoryDisplay = useStudentCategoryDisplay()
  // Catégorie sans tarif dans la classe : l'élève paie le tarif par défaut (alerte, sans blocage).
  const { index: unpricedIndex } = useUnpricedStudents(categoryDisplay.show)
  const unpricedEntry = unpricedIndex.get(studentId)

  const {
    data: student,
    isPending,
    isError,
    error: studentError,
    refetch: refetchStudent,
  } = useStudentDetail(studentId)
  const { data: enrollmentDetail } = useEnrollmentDetail(studentId)
  const { data: activity, isLoading: loadingActivity } = useStudentActivity(studentId)
  const { data: dossier } = useDossierStatus(studentId)
  const { data: branding } = useSchoolBranding()
  const securityMutation = useSecurityAction()
  const toggleLockMutation = useToggleLock()
  const syncMutation = useSyncBalance()
  const { mutate: logPiiAccess } = useLogPiiAccess()

  const feeAttributionSessionId = useMemo(() => {
    const enrollments = enrollmentDetail?.enrollments ?? []
    const current = enrollments.find((e) => e.session?.isCurrent)
    return current?.sessionId ?? enrollments[0]?.sessionId
  }, [enrollmentDetail?.enrollments])

  useEffect(() => {
    if (!studentId) return
    logPiiAccess({ id: studentId, reason: 'Consultation fiche élève' }, { onError: () => {} })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId])

  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [securityReason, setSecurityReason] = useState('')
  const [syncingEnrollmentId, setSyncingEnrollmentId] = useState<number | null>(null)
  const [showAdminProfile, setShowAdminProfile] = useState(false)
  const [showBiometricsUpdate, setShowBiometricsUpdate] = useState(false)
  const [cardExportReady, setCardExportReady] = useState(false)
  const [downloadingCard, setDownloadingCard] = useState(false)
  const [downloadingCertificate, setDownloadingCertificate] = useState(false)
  const [downloadingFiche, setDownloadingFiche] = useState(false)
  const [downloadingAttendance, setDownloadingAttendance] = useState(false)
  const [showExitCertificate, setShowExitCertificate] = useState(false)
  const [showParentSummons, setShowParentSummons] = useState(false)
  const [showExitPass, setShowExitPass] = useState(false)
  const [cardElement, setCardElement] = useState<HTMLDivElement | null>(null)
  const [pendingAction, setPendingAction] = useState<{
    key: string
    kind: 'security' | 'lock'
    label: string
    studentName: string
    action?: StudentSecurityAction
    danger?: boolean
    currentlyLocked?: boolean
  } | null>(null)

  const docParam = searchParams.get('doc')
  const [tab, setTab] = useState<ProfileTab>(docParam === 'pickup' ? 'sortie' : 'dossier')

  /** Ouvre un onglet puis fait défiler jusqu'au bloc demandé (une fois l'onglet affiché). */
  function openTab(next: ProfileTab, anchorId?: string) {
    setTab(next)
    if (anchorId) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' })),
      )
    }
  }

  useEffect(() => {
    if (docParam === 'exit') setShowExitCertificate(true)
    if (docParam === 'summons') setShowParentSummons(true)
    if (docParam === 'pass') setShowExitPass(true)
    if (docParam === 'pickup') {
      setTab('sortie')
      requestAnimationFrame(() => document.getElementById('pickup-adults')?.scrollIntoView({ behavior: 'smooth' }))
    }
  }, [docParam])

  function closeDeskDocModal() {
    setShowExitCertificate(false)
    setShowParentSummons(false)
    setShowExitPass(false)
    if (searchParams.get('doc')) {
      router.replace(`/admin/students/${studentId}`)
    }
  }

  const cardData = useMemo(() => {
    if (!student) return null
    try {
    const gender =
      student.gender === 'M' || student.gender === 'F' || student.gender === 'MALE' || student.gender === 'FEMALE'
        ? student.gender
        : null
    return buildStudentCardData({
      studentId: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      postnom: student.postnom,
      prenom: student.prenom,
      matricule: student.matricule,
      numeroCourt: student.numeroCourt ?? null,
      photoUrl: student.photoUrl,
      qrPayload: buildStudentQrPayload(student.id, student.matricule),
      schoolName: branding?.name?.trim() || student.schoolName?.trim() || 'Établissement scolaire',
      schoolCity: branding?.city,
      schoolLogoUrl: branding?.logoUrl,
      schoolSlogan: branding?.slogan,
      schoolDevise: branding?.devise,
      cardTheme: branding?.cardTheme ?? null,
      className: student.className,
      academicYear: student.academicYear ?? enrollmentDetail?.academicYear,
      placeOfBirth: student.placeOfBirth,
      nationality: student.nationality,
      gender,
      feesBalance: deskOnly ? undefined : student.feesBalance ?? student.debtAmount ?? enrollmentDetail?.feesBalance,
      isPaymentLocked: student.isPaymentLocked,
    })
    } catch {
      return null
    }
  }, [student, branding, enrollmentDetail, deskOnly])

  const handleCardElement = useCallback((el: HTMLDivElement | null) => {
    setCardElement(el)
  }, [])

  async function handleDownloadCard() {
    if (!cardData) return
    setDownloadingCard(true)
    try {
      await downloadStudentCardPdf(cardData, `carte_eleve_${studentId}.pdf`, {
        sourceElement: cardElement,
      })
      toast.success('PDF téléchargé')
    } catch (err) {
      toast.error('Export PDF impossible', getApiErrorMessage(err))
    } finally {
      setDownloadingCard(false)
    }
  }

  async function handlePrintCard() {
    if (!cardData) return
    try {
      await printStudentCard(cardData, { sourceElement: cardElement })
    } catch (err) {
      toast.error('Impression impossible', getApiErrorMessage(err))
    }
  }

  async function handleDownloadCertificate() {
    setDownloadingCertificate(true)
    try {
      const { blob, filename } = await enrollmentsApi.downloadEnrollmentCertificatePdf(studentId)
      triggerBlobDownload(blob, filename)
      toast.success('Attestation téléchargée', filename)
    } catch (err) {
      toast.error('Attestation impossible', getApiErrorMessage(err))
    } finally {
      setDownloadingCertificate(false)
    }
  }

  async function handleDownloadFiche() {
    setDownloadingFiche(true)
    try {
      const { blob, filename } = await enrollmentsApi.downloadStudentFichePdf(studentId)
      triggerBlobDownload(blob, filename)
      toast.success('Fiche d’inscription', filename)
    } catch (err) {
      toast.error('Fiche d’inscription impossible', getApiErrorMessage(err))
    } finally {
      setDownloadingFiche(false)
    }
  }

  async function handleDownloadAttendance() {
    setDownloadingAttendance(true)
    try {
      const { blob, filename } = await enrollmentsApi.downloadAttendanceCertificatePdf(studentId)
      triggerBlobDownload(blob, filename)
      toast.success('Justificatif de présence', filename)
    } catch (err) {
      toast.error('Justificatif impossible', getApiErrorMessage(err))
    } finally {
      setDownloadingAttendance(false)
    }
  }

  async function executePendingAction() {
    if (!pendingAction) return
    setActionLoading(pendingAction.key)
    try {
      if (pendingAction.kind === 'lock') {
        await toggleLockMutation.mutateAsync({
          studentId,
          isLocked: !pendingAction.currentlyLocked,
        })
        toast.success(
          pendingAction.currentlyLocked ? 'Dossier déverrouillé' : 'Dossier verrouillé',
          pendingAction.currentlyLocked
            ? 'Les modifications sont à nouveau autorisées.'
            : 'Les modifications sont suspendues.',
        )
      } else if (pendingAction.action === 'BLOCK') {
        const reason = securityReason.trim()
        if (!reason) {
          toast.error('Motif obligatoire', 'Indiquez la raison de la suspension.')
          return
        }
        await securityMutation.mutateAsync({ id: studentId, action: 'BLOCK', reason })
        toast.success('Compte suspendu', 'L\'élève ne peut plus accéder aux services.')
      } else if (pendingAction.action === 'UNBLOCK') {
        await securityMutation.mutateAsync({ id: studentId, action: 'UNBLOCK' })
        toast.success('Compte réactivé', 'L\'élève peut à nouveau accéder aux services.')
      }
    } catch (err) {
      toast.error('Action impossible', getApiErrorMessage(err))
    } finally {
      setActionLoading(null)
      setPendingAction(null)
      setSecurityReason('')
    }
  }

  function closePendingAction() {
    setPendingAction(null)
    setSecurityReason('')
  }

  async function handleSyncEnrollment(enrollmentId: number) {
    setSyncingEnrollmentId(enrollmentId)
    try {
      await syncMutation.mutateAsync(enrollmentId)
      toast.success('Solde recalculé')
    } catch (err) {
      toast.error('Échec', getApiErrorMessage(err))
    } finally {
      setSyncingEnrollmentId(null)
    }
  }

  if (!Number.isFinite(studentId) || studentId <= 0) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <p className="text-sm text-zinc-400">Élève introuvable.</p>
      </div>
    )
  }

  if (isPending) {
    return (
      <div className="min-h-screen bg-zinc-50">
        <div className="h-28 sm:h-32 bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 pb-8">
          <div className="-mt-12 sm:-mt-14 flex items-end gap-4">
            <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl bg-zinc-200 ring-4 ring-white animate-pulse" />
            <div className="space-y-2 pb-1">
              <Sk className="h-7 w-56" />
              <Sk className="h-5 w-72" />
            </div>
          </div>
          <Sk className="h-20" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-5">
              <Sk className="h-12" />
              <Sk className="h-80" />
            </div>
            <div className="space-y-5">
              <Sk className="h-40" />
              <Sk className="h-40" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (isError || !student?.id) {
    return (
      <div className="min-h-[60vh] bg-white flex flex-col items-center justify-center gap-4 px-6">
        <p className="text-base font-semibold text-zinc-900 text-center">
          La fiche de l’élève #{studentId} ne s’est pas ouverte.
        </p>
        <p className="text-sm text-zinc-600 text-center max-w-md">
          {getApiErrorMessage(studentError) || 'Élève introuvable.'}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refetchStudent()}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Réessayer
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/students')}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Retour à la liste
          </button>
        </div>
      </div>
    )
  }

  const sc = STATUS_CFG[student.status] ?? { label: student.status, cls: 'bg-zinc-100 text-zinc-500' }
  const debtAmount = student.debtAmount ?? 0
  const studentDisplayName = formatStudentDisplayName(student)
  const identity = {
    nom: (student.lastName ?? '').trim().toUpperCase() || null,
    postnom: (student.postnom ?? '').trim().toUpperCase() || null,
    prenom: (student.prenom || student.firstName || '').trim() || null,
    prenomUsage:
      student.prenom &&
      student.firstName &&
      student.prenom.trim().toLocaleLowerCase('fr-FR') !== student.firstName.trim().toLocaleLowerCase('fr-FR')
        ? student.firstName.trim()
        : null,
  }
  const dossierItem = dossier as {
    hasPhoto?: boolean; hasBiometrics?: boolean; hasParentContact?: boolean;
    isFinanciallyCleared?: boolean; completionRate?: number
  } | undefined

  const securityActions = [
    ...(student.status !== 'SUSPENDED'
      ? [{
          key: 'BLOCK',
          kind: 'security' as const,
          action: 'BLOCK' as const,
          label: 'Suspendre le compte',
          danger: true,
        }]
      : [{
          key: 'UNBLOCK',
          kind: 'security' as const,
          action: 'UNBLOCK' as const,
          label: 'Réactiver le compte',
          danger: false,
        }]),
    {
      key: student.isLocked ? 'UNLOCK' : 'LOCK',
      kind: 'lock' as const,
      label: student.isLocked ? 'Déverrouiller le dossier' : 'Verrouiller le dossier',
      danger: !student.isLocked,
      currentlyLocked: student.isLocked,
    },
  ]

  const actionPending = securityMutation.isPending || toggleLockMutation.isPending

  const financiallyClear = deskOnly ? (dossierItem?.isFinanciallyCleared ?? debtAmount <= 0) : debtAmount <= 0
  const completion = Math.max(0, Math.min(100, Math.round(dossierItem?.completionRate ?? 0)))
  const academicYearLabel = student.academicYear ?? enrollmentDetail?.academicYear
  const schoolDisplayName = branding?.name?.trim() || student.schoolName?.trim() || null
  const genderLabel =
    student.gender === 'M' || student.gender === 'MALE'
      ? 'Masculin'
      : student.gender === 'F' || student.gender === 'FEMALE'
        ? 'Féminin'
        : student.gender

  return (
    <div className="min-h-screen bg-zinc-50">
      {/* ── En-tête ─────────────────────────────────────────────────────── */}
      <motion.div
        className="bg-white border-b border-zinc-200/70"
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      >
        {/* Bandeau */}
        <div className="relative h-28 sm:h-32 overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600">
          <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute left-1/3 -bottom-24 h-56 w-56 rounded-full bg-teal-300/20 blur-2xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '18px 18px' }}
          />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/25 backdrop-blur hover:bg-white/25 transition-colors"
            >
              <ArrowLeft size={16} /> Retour aux élèves
            </button>
            {schoolDisplayName && (
              <p className="hidden sm:flex items-center gap-1.5 truncate text-xs font-medium text-emerald-50/90">
                <GraduationCap size={16} /> {schoolDisplayName}
              </p>
            )}
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-5">
          <div className="-mt-12 sm:-mt-14 flex flex-col gap-4 md:flex-row md:items-start">
            <div className="relative h-24 w-24 sm:h-28 sm:w-28 shrink-0">
              <div className="h-full w-full overflow-hidden rounded-2xl bg-white ring-4 ring-white shadow-lg">
                <StudentCardPhoto
                  photoUrl={student.photoUrl ?? null}
                  firstName={student.prenom || student.firstName}
                  lastName={student.lastName}
                />
              </div>
              <span
                className={cn(
                  'absolute -bottom-1 -right-1 h-5 w-5 rounded-full ring-4 ring-white',
                  student.status === 'ACTIVE' ? 'bg-emerald-500' : student.status === 'SUSPENDED' ? 'bg-red-500' : 'bg-zinc-300',
                )}
                title={sc.label}
                aria-hidden
              />
            </div>

            <div className="min-w-0 flex-1 md:pt-16">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 break-words">
                    {studentDisplayName}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <GlancePill
                      icon={student.status === 'SUSPENDED' ? Ban : UserCheck}
                      label={sc.label}
                      tone={student.status === 'ACTIVE' ? 'ok' : student.status === 'SUSPENDED' ? 'bad' : 'neutral'}
                    />
                    {categoryDisplay.show && (
                      <StudentCategoryBadge
                        size="md"
                        code={student.studentCategory}
                        label={categoryDisplay.labelFor(student.studentCategory, student.studentCategoryName)}
                      />
                    )}
                    {categoryDisplay.show && student.studentCategoryNeedsReview && <NeedsReviewBadge />}
                    <GlancePill
                      icon={Wallet}
                      label={financiallyClear ? 'En ordre' : deskOnly ? 'Dette' : `Dette ${fmtMoney(debtAmount)}`}
                      tone={financiallyClear ? 'ok' : 'bad'}
                    />
                    <GlancePill icon={Clock} {...todayPresenceLabel(student.lastPresence, student.lastPresenceStatus)} />
                    <GlancePill
                      icon={FileCheck}
                      label={dossierItem?.completionRate == null ? 'Dossier' : `Dossier ${completion} %`}
                      tone={completion >= 80 ? 'ok' : completion > 0 ? 'warn' : 'neutral'}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdminProfile(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                >
                  <FileEdit size={16} /> Mettre à jour le dossier
                </button>
              </div>
            </div>
          </div>

            <div className="mt-5 space-y-4">
              {unpricedEntry && <UnpricedAlert entry={unpricedEntry} studentId={studentId} />}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl border border-zinc-200/70 bg-zinc-50/60 px-5 py-4 sm:grid-cols-3 lg:grid-cols-6">
                <HeaderFact label="Classe" icon={GraduationCap}>
                  {student.className || <span className="font-normal italic text-zinc-400">À compléter</span>}
                </HeaderFact>
                <HeaderFact label="Année scolaire" icon={Clock}>
                  {academicYearLabel || <span className="font-normal italic text-zinc-400">À compléter</span>}
                </HeaderFact>
                <HeaderFact label="Âge" icon={Cake}>
                  {ageLabel(student.dateOfBirth) ?? <span className="font-normal italic text-zinc-400">—</span>}
                </HeaderFact>
                <HeaderFact label="Matricule" icon={Fingerprint}>
                  {student.matricule
                    ? <span className="font-mono">{student.matricule}</span>
                    : <span className="font-normal italic text-zinc-400">—</span>}
                </HeaderFact>
                <HeaderFact label="N° court" icon={Hash}>
                  {student.numeroCourt != null
                    ? <NumeroCourtBadge numeroCourt={student.numeroCourt} />
                    : <span className="font-normal italic text-zinc-400">—</span>}
                </HeaderFact>
                <HeaderFact label="Parent / tuteur" icon={Phone}>
                  {student.parentName ? (
                    <span title={student.parentPhone ?? undefined}>
                      {student.parentName}
                      {student.parentPhone && (
                        <span className="block truncate text-xs font-normal text-zinc-500">{student.parentPhone}</span>
                      )}
                    </span>
                  ) : (
                    <span className="font-normal italic text-zinc-400">À compléter</span>
                  )}
                </HeaderFact>
              </dl>

              {(student.bloodGroup || student.allergies) && (
                <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-800 ring-1 ring-red-100 break-words">
                  <ShieldAlert size={16} className="mt-px shrink-0 text-red-500" />
                  <span>
                    Urgence
                    {student.bloodGroup ? ` · Groupe ${student.bloodGroup}` : ''}
                    {student.allergies ? ` · ${student.allergies}` : ''}
                  </span>
                </p>
              )}

              <StudentFinanceBadges
                debtAmount={debtAmount > 0 ? debtAmount : undefined}
                isPaymentLocked={student.isPaymentLocked}
                activeMoratoriumId={student.activeMoratoriumId ?? enrollmentDetail?.activeMoratoriumId}
                biometricStatus={student.biometricStatus ?? enrollmentDetail?.biometricStatus}
                scholarshipPercent={student.scholarshipPercent ?? enrollmentDetail?.scholarshipPercent}
              />
            </div>
        </div>
      </motion.div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

          {/* ── Colonne principale : onglets ─────────────────────────────── */}
          <div className="lg:col-span-2 space-y-5 min-w-0">
            <nav
              role="tablist"
              aria-label="Sections de la fiche élève"
              className="sticky top-0 z-20 flex gap-1 overflow-x-auto rounded-2xl border border-zinc-200/70 bg-white/90 p-1 shadow-sm backdrop-blur"
            >
              {PROFILE_TABS.map((t) => {
                const active = tab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors',
                      active ? 'bg-emerald-600 text-white shadow-sm' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900',
                    )}
                  >
                    <t.icon size={16} />
                    {t.label}
                  </button>
                )
              })}
            </nav>

            {/* Dossier */}
            {tab === 'dossier' && (
              <>
                <div className={CARD}>
                  <CardHeader
                    icon={User}
                    tone="emerald"
                    title="Dossier élève"
                    subtitle="État civil, scolarité, contacts et santé"
                    action={
                      <button
                        type="button"
                        onClick={() => setShowAdminProfile(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        <FileEdit size={16} /> Mettre à jour
                      </button>
                    }
                  />
                  <div className="divide-y divide-zinc-100">
                    <FieldGroup icon={User} title="État civil & identité">
                      <Field label="Nom complet" value={formatRdcFullName(student)} wide />
                      <Field label="Nom" value={identity.nom} />
                      <Field label="Postnom" value={identity.postnom} />
                      <Field label="Prénom" value={identity.prenom} />
                      <Field label="Prénom d'usage" value={identity.prenomUsage} skipEmpty />
                      <Field label="Genre" value={genderLabel} />
                      <Field
                        label="Date de naissance"
                        value={student.dateOfBirth ? new Date(student.dateOfBirth).toLocaleDateString('fr-FR') : undefined}
                      />
                      <Field label="Lieu de naissance" value={student.placeOfBirth} />
                      <Field label="Nationalité" value={student.nationality} />
                      <Field label="Adresse" value={student.address} />
                    </FieldGroup>

                    <FieldGroup icon={Briefcase} title="Scolarité & contact">
                      <Field label="Classe" value={student.className} />
                      <Field label="Année scolaire" value={academicYearLabel} />
                      <Field label="Matricule" value={student.matricule} mono />
                      {categoryDisplay.show && (
                        <div className="min-w-0">
                          <dt className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">Catégorie d&apos;élève</dt>
                          <dd className="mt-1">
                            <StudentCategoryBadge
                              size="md"
                              code={student.studentCategory}
                              label={categoryDisplay.labelFor(student.studentCategory, student.studentCategoryName) ?? '—'}
                            />
                          </dd>
                        </div>
                      )}
                      <Field label="Email élève" value={student.email} />
                      <Field label="Téléphone" value={student.phone} />
                    </FieldGroup>

                    <FieldGroup icon={Contact} title="Parent / tuteur">
                      <Field label="Parent / tuteur" value={student.parentName ?? student.emergencyContactName} />
                      <Field label="Tél. parent" value={student.parentPhone ?? student.emergencyContactPhone} />
                      <Field label="Email parent" value={student.parentEmail} />
                    </FieldGroup>

                    <FieldGroup icon={HeartPulse} title="Biométrie & santé">
                      <Field
                        label="Biométrie"
                        value={labelBiometricStatus(student.biometricStatus ?? enrollmentDetail?.biometricStatus)}
                        action={
                          <button
                            type="button"
                            onClick={() => setShowBiometricsUpdate(true)}
                            className="shrink-0 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                          >
                            Mettre à jour
                          </button>
                        }
                      />
                      <Field label="Groupe sanguin" value={student.bloodGroup} />
                      <Field label="Allergies" value={student.allergies} />
                      <Field label="Notes médicales" value={student.medicalNotes} wide />
                    </FieldGroup>
                  </div>
                </div>

                <StudentGuardiansPanel studentId={studentId} />
                <StudentInfirmaryPanel studentId={studentId} />
              </>
            )}

            {/* Finance */}
            {tab === 'finance' && (
              <>
                <div className={CARD}>
                  <CardHeader
                    icon={Wallet}
                    tone="emerald"
                    title="Finance"
                    subtitle={academicYearLabel ? `Année ${academicYearLabel}` : undefined}
                    action={
                      !deskOnly ? (
                        <a
                          href="/admin/finance/paiements"
                          className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                          Guichet paiements →
                        </a>
                      ) : undefined
                    }
                  />
                  <div className="p-5 space-y-5">
                    {deskOnly ? (
                      <div className={cn(
                        'rounded-xl p-4 ring-1',
                        dossier?.isFinanciallyCleared ? 'bg-emerald-50 ring-emerald-100' : 'bg-red-50 ring-red-100',
                      )}>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500 mb-1">Situation</p>
                        <p className="text-base font-semibold text-zinc-900">
                          {dossier?.isFinanciallyCleared ? 'En ordre' : 'Dette en cours'}
                        </p>
                        <p className="text-xs text-zinc-500 mt-1">Les montants restent au service finance.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          { label: 'À payer', value: student.totalDue ?? enrollmentDetail?.totalFees, color: 'zinc', icon: Receipt },
                          { label: 'Payé', value: student.totalPaid ?? enrollmentDetail?.feesPaid, color: 'emerald', icon: CheckCircle2 },
                          { label: 'Solde', value: debtAmount || enrollmentDetail?.feesBalance, color: debtAmount > 0 ? 'red' : 'emerald', icon: Scale },
                        ].map(({ label, value, color, icon: TileIcon }) => (
                          <div key={label} className={cn('rounded-xl px-4 py-3 ring-1 ring-inset transition-shadow hover:shadow-sm',
                            color === 'emerald' ? 'bg-emerald-50 ring-emerald-200' : color === 'red' ? 'bg-red-50 ring-red-200' : 'bg-zinc-50 ring-zinc-200',
                          )}>
                            <p className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 uppercase tracking-wide">
                              <TileIcon
                                className={cn('h-4 w-4 shrink-0', color === 'emerald' ? 'text-emerald-600' : color === 'red' ? 'text-red-600' : 'text-zinc-500')}
                                aria-hidden
                              />
                              {label}
                            </p>
                            <p className={cn('mt-1 text-xl font-bold tabular-nums',
                              color === 'emerald' ? 'text-emerald-700' : color === 'red' ? 'text-red-700' : 'text-zinc-800',
                            )}>
                              {fmtMoney(Number(value ?? 0))}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <StudentCategoryCard
                      studentId={studentId}
                      currentCategory={student.studentCategory}
                      currentCustomLabel={student.customCategoryLabel}
                      scholarshipPercent={student.scholarshipPercent}
                      sessionId={feeAttributionSessionId}
                      readOnly={deskOnly}
                    />
                    <StudentFeeObligationsPanel
                      studentId={studentId}
                      sessionId={feeAttributionSessionId}
                      hideAmounts={deskOnly}
                    />
                    <StudentFeeAssignmentPanel
                      studentId={studentId}
                      sessionId={feeAttributionSessionId}
                      hideAmounts={deskOnly}
                    />
                    {!deskOnly && (
                      <StudentFinanceDashboard
                        studentId={studentId}
                        api="admin"
                        allowPay={false}
                        showNav={false}
                        compactHeader
                      />
                    )}
                  </div>
                </div>

                {enrollmentDetail?.enrollments && enrollmentDetail.enrollments.length > 0 && (
                  <div className={CARD}>
                    <CardHeader icon={FileCheck} title="Inscriptions par session" />
                    <div className="p-5">
                      <SessionEnrollmentsTable
                        enrollments={enrollmentDetail.enrollments}
                        onSync={handleSyncEnrollment}
                        syncingId={syncingEnrollmentId}
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Badge & pièces */}
            {tab === 'badge' && (
              <>
                {cardData && (
                  <div className={cn(CARD, 'overflow-hidden')}>
                    <CardHeader
                      icon={CreditCard}
                      tone="emerald"
                      title="Aperçu badge scolaire"
                      subtitle="Format CR80 · vérifiez avant d’imprimer"
                      action={
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleDownloadCard}
                            disabled={downloadingCard || !cardExportReady}
                            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 transition-colors"
                          >
                            {downloadingCard ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={handlePrintCard}
                            disabled={!cardExportReady}
                            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-semibold border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:opacity-60 transition-colors"
                          >
                            <Printer size={16} />
                            Imprimer
                          </button>
                        </div>
                      }
                    />
                    <div className="flex justify-center p-6 overflow-x-auto bg-zinc-50/70">
                      <LazyStudentCard
                        data={cardData}
                        preview
                        onCardElement={handleCardElement}
                        onReady={(s) => setCardExportReady(s.canDownload)}
                      />
                    </div>
                  </div>
                )}
                <PhotoDocumentsCard
                  studentId={studentId}
                  firstName={identity.prenom || student.firstName}
                  lastName={identity.nom || student.lastName}
                  photoUrl={student.photoUrl}
                  birthCertificateUrl={student.birthCertificateUrl}
                  enrollmentFormUrl={student.enrollmentFormUrl}
                />
              </>
            )}

            {/* Récupération & sortie */}
            {tab === 'sortie' && <PickupAdultsPanel studentId={studentId} />}

            {/* Parcours & transferts */}
            {tab === 'parcours' && (
              <>
                <StudentAdministrativeCareerPanel
                  studentId={studentId}
                  studentName={formatRdcFullName(student)}
                  schoolName={schoolDisplayName || 'Établissement scolaire'}
                />
                <StudentClassTransferPanel
                  studentId={studentId}
                  currentClassId={student.classId}
                  currentClassName={student.className}
                />
                <StudentCampusTransferPanel
                  studentId={studentId}
                  currentSchoolId={student.schoolId}
                  currentSchoolName={schoolDisplayName}
                />
                <RevokeIssuedDocumentPanel />
              </>
            )}

            {/* Activité */}
            {tab === 'activite' && (
              <div className={cn(CARD, 'overflow-hidden')}>
                <CardHeader icon={Clock} title="Activité récente" subtitle="Présences, paiements et événements du dossier" />
                {loadingActivity ? (
                  <div className="p-5 space-y-3">{[...Array(4)].map((_, i) => <Sk key={i} className="h-10" />)}</div>
                ) : (activity as unknown[])?.length ? (
                  <ol className="max-h-[32rem] overflow-y-auto px-5 py-4">
                    {((activity as unknown as Array<Record<string, unknown>>) ?? []).map((evt, index, all) => {
                      const line = activitySentence(evt, index)
                      return (
                        <li key={line.key} className="relative flex gap-3 pb-4 last:pb-0">
                          {index < all.length - 1 && (
                            <span className="absolute left-[5px] top-4 bottom-0 w-px bg-zinc-200" aria-hidden />
                          )}
                          <span className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white bg-emerald-500 ring-1 ring-emerald-200" />
                          <p className="text-sm text-zinc-700">{line.text}</p>
                        </li>
                      )
                    })}
                  </ol>
                ) : (
                  <div className="py-12 text-center">
                    <Clock size={24} className="mx-auto mb-2 text-zinc-300" />
                    <p className="text-sm text-zinc-400">Aucune activité</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Colonne de droite : synthèse ─────────────────────────────── */}
          <aside className="space-y-5 lg:sticky lg:top-4">
            {dossierItem && (
              <div className={CARD}>
                <CardHeader
                  icon={FileCheck}
                  title="Complétude du dossier"
                  action={
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ring-1',
                      completion >= 80 ? 'bg-emerald-50 text-emerald-700 ring-emerald-100' : 'bg-amber-50 text-amber-700 ring-amber-100',
                    )}>
                      {completion} %
                    </span>
                  }
                />
                <div className="p-5 space-y-4">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100" role="progressbar" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}>
                    <div
                      className={cn('h-full rounded-full transition-all', completion >= 80 ? 'bg-emerald-500' : 'bg-amber-400')}
                      style={{ width: `${completion}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <DossierCheck ok={!!dossierItem.hasPhoto} label="Photo" />
                    <DossierCheck ok={!!dossierItem.hasBiometrics} label="Biométrie" />
                    <DossierCheck ok={!!dossierItem.hasParentContact} label="Contact parent" />
                    <DossierCheck ok={!!dossierItem.isFinanciallyCleared} label="Dégagé financièrement" />
                  </div>
                </div>
              </div>
            )}

            <div className={CARD}>
              <CardHeader
                icon={Clock}
                title="Présence du mois"
                action={
                  student.monthPresenceRate != null ? (
                    <span className="text-lg font-bold tabular-nums text-zinc-900">{student.monthPresenceRate} %</span>
                  ) : undefined
                }
              />
              <div className="p-5">
                {student.monthPresenceRate == null ? (
                  <p className="text-sm text-zinc-400">Aucun pointage ce mois.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.max(0, Math.min(100, Number(student.monthPresenceRate)))}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <PresenceStat label="Présences" value={student.monthPresent ?? 0} tone="emerald" />
                      <PresenceStat label="Retards" value={student.monthLate ?? 0} tone="amber" />
                      <PresenceStat label="Absences" value={student.monthAbsent ?? 0} tone="red" />
                    </div>
                  </div>
                )}
                {student.lastPresence && (
                  <p className="text-xs text-zinc-400 mt-3">
                    Dernier pointage le {new Date(student.lastPresence).toLocaleDateString('fr-FR')}
                  </p>
                )}
              </div>
            </div>

            <div className={CARD}>
              <CardHeader icon={FileDown} title="Documents de guichet" />
              <div className="grid grid-cols-2 gap-2 p-4">
                <button
                  type="button"
                  onClick={handleDownloadCertificate}
                  disabled={downloadingCertificate || student.status !== 'ACTIVE'}
                  className={deskDocButtonClass()}
                >
                  {downloadingCertificate ? <Loader2 size={16} className="animate-spin" /> : <FileCheck size={16} />}
                  Attestation
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFiche}
                  disabled={downloadingFiche || student.status !== 'ACTIVE'}
                  className={deskDocButtonClass()}
                >
                  {downloadingFiche ? <Loader2 size={16} className="animate-spin" /> : <FileEdit size={16} />}
                  Fiche d’inscription
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAttendance}
                  disabled={downloadingAttendance || student.status !== 'ACTIVE'}
                  className={deskDocButtonClass()}
                >
                  {downloadingAttendance ? <Loader2 size={16} className="animate-spin" /> : <Clock size={16} />}
                  Présence
                </button>
                <button
                  type="button"
                  onClick={() => setShowExitCertificate(true)}
                  disabled={!student.matricule || student.status === 'PENDING_ENROLLMENT' || student.status === 'DELETED'}
                  className={deskDocButtonClass()}
                >
                  <FileMinus size={16} />
                  Radiation
                </button>
                <button
                  type="button"
                  onClick={() => setShowParentSummons(true)}
                  disabled={!student.matricule || student.status === 'PENDING_ENROLLMENT' || student.status === 'DELETED'}
                  className={deskDocButtonClass()}
                >
                  <Mail size={16} />
                  Convocation
                </button>
                <button
                  type="button"
                  onClick={() => setShowExitPass(true)}
                  disabled={student.status !== 'ACTIVE'}
                  className={deskDocButtonClass()}
                >
                  <DoorOpen size={16} />
                  Sortie
                </button>
                <button
                  type="button"
                  onClick={() => openTab('parcours', 'administrative-career')}
                  className={deskDocButtonClass()}
                >
                  <Briefcase size={16} />
                  Orientation
                </button>
                <button
                  type="button"
                  onClick={() => openTab('sortie', 'pickup-adults')}
                  className="h-9 w-full flex items-center gap-2 px-3 rounded-xl text-xs font-semibold bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 transition-colors"
                >
                  <Contact size={16} />
                  Cartes parent
                </button>
              </div>
            </div>

            {!deskOnly && (
              <div className={CARD}>
                <CardHeader icon={ShieldAlert} tone="red" title="Actions" subtitle="Compte et verrouillage du dossier" />
                <div className="p-4 space-y-2">
                  {securityActions.map(({ key, kind, action, label, danger, currentlyLocked }) => (
                    <button
                      key={key}
                      onClick={() => setPendingAction({
                        key,
                        kind,
                        label,
                        studentName: studentDisplayName,
                        action,
                        danger,
                        currentlyLocked,
                      })}
                      disabled={actionPending}
                      className={cn(
                        'w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium transition-colors',
                        danger
                          ? 'border border-red-200 text-red-600 hover:bg-red-50'
                          : 'border border-zinc-200 text-zinc-600 hover:bg-zinc-50',
                      )}
                    >
                      {actionLoading === key ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        (() => {
                          const ActionIcon = kind === 'lock' ? (currentlyLocked ? Unlock : Lock) : action === 'BLOCK' ? Ban : UserCheck
                          return <ActionIcon className="h-4 w-4 shrink-0" aria-hidden />
                        })()
                      )}
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      <AdminProfileModal open={showAdminProfile} student={student} onClose={() => setShowAdminProfile(false)} />

      {showBiometricsUpdate && (
        <BiometricsUpdateModal studentId={studentId} onClose={() => setShowBiometricsUpdate(false)} />
      )}

      <ConfirmDialog
        open={pendingAction != null}
        title={`Confirmer : ${pendingAction?.label ?? ''}`}
        description={
          pendingAction?.kind === 'lock'
            ? (pendingAction.currentlyLocked
              ? 'Le dossier pourra à nouveau être modifié (inscriptions, paiements, etc.).'
              : 'Les modifications du dossier seront bloquées jusqu\'au déverrouillage.')
            : pendingAction?.action === 'BLOCK'
              ? 'Le compte élève sera suspendu et les parents seront notifiés.'
              : 'Le compte élève sera réactivé et l\'accès aux services restauré.'
        }
        impact={[
          `Élève : ${pendingAction?.studentName ?? studentDisplayName}`,
          student.matricule ? `Matricule : ${student.matricule}` : '',
          student.className ? `Classe : ${student.className}` : '',
        ].filter(Boolean)}
        variant={pendingAction?.danger ? 'danger' : 'default'}
        loading={actionPending}
        confirmLabel="Confirmer"
        reason={pendingAction?.action === 'BLOCK' ? securityReason : undefined}
        onReasonChange={pendingAction?.action === 'BLOCK' ? setSecurityReason : undefined}
        reasonLabel="Motif de suspension *"
        reasonPlaceholder="Ex. impayés récurrents, fraude suspectée…"
        confirmDisabled={pendingAction?.action === 'BLOCK' && !securityReason.trim()}
        onConfirm={executePendingAction}
        onCancel={closePendingAction}
      />

      {showExitCertificate && (
        <ExitCertificateModal studentId={studentId} onClose={closeDeskDocModal} />
      )}
      {showParentSummons && (
        <ParentSummonsModal studentId={studentId} onClose={closeDeskDocModal} />
      )}
      {showExitPass && (
        <ExitPassModal
          studentId={studentId}
          youngChild={isYoungPickupStudent(student.dateOfBirth, student.className)}
          dossierParentName={student.parentName}
          dossierParentPhone={student.parentPhone}
          onClose={closeDeskDocModal}
        />
      )}
    </div>
  )
}
