'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  FileText, Plus, CheckCircle, DollarSign, RotateCcw, Layers, Trash2,
  Info, Tag, X, Pencil, Table2, Users, SlidersHorizontal, CalendarDays, Copy, ChevronDown,
} from 'lucide-react'
import { useClassFeeMatrix } from '@/lib/hooks/admin/fee-creation'
import { cn } from '@/lib/utils'
import {
  useAcademicSessions, useCreateFeeCategory, useUpdateFeeCategory, useDeleteFeeCategory,
  useCreateFeeStructure, useUpdateFeeStructure,
  useStudentInvoices, useGenerateInvoice, useApplyDiscount, useSyncBalance,
  useFeeStructures, useFeeCategories, useClasses, useDeleteFeeStructure,
  useCloneFeeCatalogAdmin,
} from '@/lib/hooks/use-admin'
import type {
  CreateFeeCategoryPayload,
  CreateFeeStructurePayload,
  FeeBillingPeriod,
  FeeCategoryItem,
  UpdateFeeCategoryPayload,
  UpdateFeeStructurePayload,
} from '@/types/admin'
import { getApiErrorMessage } from '@/lib/api/client'
import { financeApi } from '@/lib/admin/api/finance.api'
import { StudentSearchField } from '@/components/admin/shared/student-search-field'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/providers/toast-provider'
import { formatMoney } from '@/lib/finance/currency'
import { FeeStructureComposer } from '@/components/admin/finance/fee-structure-composer'
import { FeeGridV2Panel } from '@/components/admin/finance/fee-grid-v2-panel'
import { CreateFeeDialog } from '@/components/admin/finance/create-fee-dialog'
import { StudentFeeCategoriesManager } from '@/components/admin/finance/student-fee-categories-manager'
import { StudentProfileCategoriesManager } from '@/components/admin/finance/student-profile-categories-manager'
import { ClassFeeMatrixPanel } from '@/components/admin/finance/class-fee-matrix-panel'
import {
  FINANCE_CARD, FINANCE_TH, FINANCE_THEAD_ROW, FINANCE_ROW, FINANCE_BTN_PRIMARY, FINANCE_BTN_SECONDARY,
  FinanceSectionHeader as SectionHeader, FinanceEmptyState as EmptyState, FinanceTableSkeleton,
} from '@/components/admin/finance/finance-ui'
import {
  isValidFeeCategoryCode,
  toFeeCategoryCode,
  type FeeStructureListItem,
} from '@/lib/finance/fee-structure.utils'

const BILLING_PERIOD_LABELS: Record<FeeBillingPeriod, string> = {
  ONE_TIME: 'Ponctuel',
  ANNUAL: 'Annuel',
  MONTHLY: 'Mensuel',
}

/** Onglets de l'écran ; l'ancre (#…) garde les liens existants (ex. /finance/baremes). */
const TABS = [
  { id: 'classes', anchor: 'frais-par-classe', label: 'Frais par classe', icon: Table2 },
  { id: 'baremes', anchor: 'baremes', label: 'Catalogue & barèmes', icon: Layers },
  { id: 'eleves', anchor: 'categories-eleves', label: 'Catégories d’élèves', icon: Users },
  { id: 'grille', anchor: 'grille-tarifaire-v2', label: 'Grille avancée', icon: SlidersHorizontal },
  { id: 'factures', anchor: 'factures-eleve', label: 'Factures d’un élève', icon: FileText },
] as const
type TabId = (typeof TABS)[number]['id']

const CARD = FINANCE_CARD

const INVOICE_STATUS: Record<string, { label: string; className: string }> = {
  PAID: { label: 'Payée', className: 'bg-emerald-50 text-emerald-700 ring-emerald-100' },
  PARTIAL: { label: 'Partielle', className: 'bg-sky-50 text-sky-700 ring-sky-100' },
  PARTIALLY_PAID: { label: 'Partielle', className: 'bg-sky-50 text-sky-700 ring-sky-100' },
  PENDING: { label: 'En attente', className: 'bg-amber-50 text-amber-700 ring-amber-100' },
  UNPAID: { label: 'Impayée', className: 'bg-amber-50 text-amber-700 ring-amber-100' },
  DUE: { label: 'À payer', className: 'bg-amber-50 text-amber-700 ring-amber-100' },
  UPCOMING: { label: 'À venir', className: 'bg-zinc-100 text-zinc-600 ring-zinc-200' },
  OVERDUE: { label: 'En retard', className: 'bg-red-50 text-red-700 ring-red-100' },
  CANCELLED: { label: 'Annulée', className: 'bg-zinc-100 text-zinc-500 ring-zinc-200' },
}

function KpiCard({
  icon: Icon, label, value, hint, tone = 'zinc',
}: {
  icon: React.ElementType
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  tone?: 'emerald' | 'sky' | 'amber' | 'zinc'
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    sky: 'bg-sky-50 text-sky-600 ring-sky-100',
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    zinc: 'bg-zinc-50 text-zinc-600 ring-zinc-100',
  }
  return (
    <div className={cn(CARD, 'p-4 flex items-start gap-3')}>
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1', tones[tone])}>
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">{label}</p>
        <p className="mt-0.5 text-xl font-bold text-zinc-900 tabular-nums truncate">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-zinc-500 truncate">{hint}</p>}
      </div>
    </div>
  )
}

function CategoryModal({
  initial,
  onClose,
  onSaved,
}: {
  initial?: FeeCategoryItem | null
  onClose: () => void
  onSaved: (categoryId: number) => void
}) {
  const isEdit = initial != null
  const { mutateAsync: createCategory, isPending: creating } = useCreateFeeCategory()
  const { mutateAsync: updateCategory, isPending: updating } = useUpdateFeeCategory()
  const [form, setForm] = useState<CreateFeeCategoryPayload>({
    name: initial?.name ?? '',
    code: initial?.code ?? '',
    billingPeriod: initial?.billingPeriod ?? 'MONTHLY',
    dueDayOfMonth: initial?.dueDayOfMonth ?? 5,
    description: initial?.description ?? '',
  })
  const [codeLocked, setCodeLocked] = useState(isEdit)
  const [error, setError] = useState<string | null>(null)
  const isPending = creating || updating

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      if (isEdit && initial) {
        const payload: UpdateFeeCategoryPayload = {
          name: form.name.trim(),
          description: form.description?.trim() || null,
          billingPeriod: form.billingPeriod,
          dueDayOfMonth:
            form.billingPeriod === 'MONTHLY' ? (form.dueDayOfMonth ?? 5) : null,
        }
        const updated = await updateCategory({ categoryId: initial.id, payload })
        onSaved(updated.id)
        onClose()
        return
      }
      const code = toFeeCategoryCode(form.code || form.name)
      if (!isValidFeeCategoryCode(code)) {
        setError('Code invalide. Utilisez des lettres (ex. CANTEEN, TUITION, SCOLARITE).')
        return
      }
      const created = await createCategory({
        ...form,
        code,
        dueDayOfMonth: form.billingPeriod === 'MONTHLY' ? form.dueDayOfMonth : undefined,
      })
      onSaved(created.id)
      onClose()
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 mx-4">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-zinc-900">
            {isEdit ? 'Modifier la catégorie' : 'Nouvelle catégorie de frais'}
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Nom *</label>
            <input
              required
              value={form.name}
              onChange={(e) => {
                const name = e.target.value
                setForm((p) => ({
                  ...p,
                  name,
                  code: isEdit || codeLocked ? p.code : toFeeCategoryCode(name),
                }))
              }}
              placeholder="Ex: Scolarité mensuelle"
              className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Code *</label>
            <input
              required
              disabled={isEdit}
              value={form.code}
              onChange={(e) => {
                setCodeLocked(true)
                setForm((p) => ({
                  ...p,
                  code: toFeeCategoryCode(e.target.value),
                }))
              }}
              placeholder="TUITION"
              className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:bg-zinc-50 disabled:opacity-70"
            />
            <p className="mt-1 text-[11px] text-zinc-400">
              {isEdit
                ? 'Le code n’est pas modifiable après création.'
                : 'Code généré automatiquement (ex. SCOLARITE, CANTINE)'}
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Périodicité *</label>
            <select
              value={form.billingPeriod}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  billingPeriod: e.target.value as FeeBillingPeriod,
                  dueDayOfMonth: e.target.value === 'MONTHLY' ? (p.dueDayOfMonth ?? 5) : undefined,
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <option value="MONTHLY">Mensuel</option>
              <option value="ANNUAL">Annuel</option>
              <option value="ONE_TIME">Ponctuel</option>
            </select>
          </div>
          {form.billingPeriod === 'MONTHLY' && (
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Jour d&apos;échéance (1–28) *</label>
              <input
                type="number"
                required
                min={1}
                max={28}
                value={form.dueDayOfMonth ?? 5}
                onChange={(e) => setForm((p) => ({ ...p, dueDayOfMonth: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
          )}
          {error && <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-zinc-50">
              Annuler
            </button>
            <button type="submit" disabled={isPending} className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 text-sm text-white font-medium disabled:opacity-50">
              {isPending ? (isEdit ? 'Enregistrement…' : 'Création...') : isEdit ? 'Enregistrer' : 'Créer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function GenerateInvoiceModal({ onClose }: { onClose: () => void }) {
  const { mutateAsync, isPending } = useGenerateInvoice()
  const { data: feeStructures = [], isLoading: loadingFees } = useFeeStructures()
  const [form, setForm] = useState({ studentId: 0, feeStructureId: 0, dueDate: '' })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.studentId) { setError('Sélectionnez un élève.'); return }
    if (!form.feeStructureId) { setError('Sélectionnez une structure de frais.'); return }
    setError(null)
    try {
      await mutateAsync({ studentId: form.studentId, feeStructureId: form.feeStructureId, dueDate: form.dueDate || undefined })
      setSuccess(true)
    } catch (err) { setError(getApiErrorMessage(err)) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 mx-4">
        <h2 className="text-lg font-semibold text-zinc-900 mb-5">Générer une facture</h2>
        {success ? (
          <div className="text-center py-6">
            <CheckCircle size={20} className="mx-auto text-emerald-600 mb-2" />
            <p className="text-sm text-zinc-800">Facture générée avec succès</p>
            <button onClick={onClose} className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-sm text-white">Fermer</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <StudentSearchField
              studentId={form.studentId}
              onSelect={(id) => setForm((p) => ({ ...p, studentId: id }))}
              label="Élève"
              required
            />
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Structure de frais *</label>
              {loadingFees ? (
                <div className="h-9 rounded-lg bg-zinc-100 animate-pulse" />
              ) : (
                <select
                  required
                  value={form.feeStructureId || ''}
                  onChange={e => setForm(p => ({ ...p, feeStructureId: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  <option value="">— Choisir —</option>
                  {feeStructures.map((fs) => (
                    <option key={fs.id} value={fs.id}>
                      {fs.label} · {formatMoney(Number(fs.amount), fs.currency === 'CDF' ? 'CDF' : 'USD')}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Date d&apos;échéance</label>
              <input type="date" value={form.dueDate}
                onChange={e => setForm(p => ({ ...p, dueDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            </div>
            {error && <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-zinc-50">Annuler</button>
              <button type="submit" disabled={isPending} className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 text-sm text-white font-medium disabled:opacity-50">
                {isPending ? 'Génération...' : 'Générer'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

function DiscountModal({ invoiceId, onClose }: { invoiceId: number; onClose: () => void }) {
  const { mutateAsync, isPending } = useApplyDiscount()
  const [form, setForm] = useState({ discountAmount: 0, reason: '' })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    try { await mutateAsync({ invoiceId, discountAmount: form.discountAmount, reason: form.reason || undefined }); setSuccess(true) }
    catch (err) { setError(getApiErrorMessage(err)) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 mx-4">
        <h2 className="text-lg font-semibold text-zinc-900 mb-5">Appliquer une remise</h2>
        {success ? (
          <div className="text-center py-6">
            <CheckCircle size={20} className="mx-auto text-emerald-600 mb-2" />
            <p className="text-sm text-zinc-800">Remise appliquée</p>
            <button onClick={onClose} className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-sm text-white">Fermer</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Montant remise (USD) *</label>
              <input type="number" required min={1} value={form.discountAmount || ''}
                onChange={e => setForm(p => ({ ...p, discountAmount: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Motif</label>
              <input value={form.reason} placeholder="Optionnel"
                onChange={e => setForm(p => ({ ...p, reason: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            </div>
            {error && <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-zinc-50">Annuler</button>
              <button type="submit" disabled={isPending} className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 text-sm text-white font-medium disabled:opacity-50">
                {isPending ? 'Application...' : 'Appliquer'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default function FacturesPage() {
  const toast = useToast()
  const { data: sessions = [] } = useAcademicSessions()
  const currentSession = useMemo(() => sessions.find((s) => s.isCurrent) ?? sessions[0], [sessions])

  const [selectedSessionId, setSelectedSessionId] = useState(0)
  useEffect(() => {
    if (currentSession && selectedSessionId === 0) {
      setSelectedSessionId(currentSession.id)
    }
  }, [currentSession, selectedSessionId])

  const { mutateAsync: createFee, isPending: creatingFee } = useCreateFeeStructure()
  const { mutateAsync: updateFee, isPending: updatingFee } = useUpdateFeeStructure()
  const { mutate: syncBalance } = useSyncBalance()
  const { data: classes = [] } = useClasses({ isActive: true })
  const { data: feeCategories = [], isLoading: loadingCategories } = useFeeCategories({ isActive: true })
  const { data: feeStructures = [], isLoading: loadingFeeStructures } = useFeeStructures({
    sessionId: selectedSessionId || undefined,
    isActive: true,
  })
  const { mutateAsync: deleteFeeStructure, isPending: deletingFee } = useDeleteFeeStructure()
  const { mutateAsync: cloneCatalog, isPending: cloningCatalog } = useCloneFeeCatalogAdmin()

  const emptyFeeForm = (): Omit<CreateFeeStructurePayload, 'sessionId'> => ({
    categoryId: 0,
    amount: 0,
    currency: 'USD',
    description: '',
    assignmentMode: 'AUTOMATIC',
    effectiveFrom: null,
    effectiveTo: null,
  })

  const [feeForm, setFeeForm] = useState<Omit<CreateFeeStructurePayload, 'sessionId'>>(emptyFeeForm)
  const [editingFeeId, setEditingFeeId] = useState<number | null>(null)
  const [feeSuccess, setFeeSuccess] = useState(false)
  const [feeError, setFeeError] = useState<string | null>(null)
  const [cloneSourceSessionId, setCloneSourceSessionId] = useState(0)
  const [cloneMsg, setCloneMsg] = useState<string | null>(null)
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [showCreateFee, setShowCreateFee] = useState(false)
  const selectedSession = sessions.find((s) => s.id === selectedSessionId)
  const [editingCategory, setEditingCategory] = useState<FeeCategoryItem | null>(null)
  const [activeStudentId, setActiveStudentId] = useState<number>(0)
  const [showGenerateModal, setShowGenerateModal] = useState(false)
  const [discountInvoiceId, setDiscountInvoiceId] = useState<number | null>(null)
  const [deleteFeeTarget, setDeleteFeeTarget] = useState<{ id: number; label: string } | null>(null)
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState<FeeCategoryItem | null>(null)

  const { mutateAsync: deleteCategory, isPending: deletingCategory } = useDeleteFeeCategory()

  const { data: invoices = [], isLoading: loadingInvoices } = useStudentInvoices(activeStudentId)
  const savingFee = creatingFee || updatingFee

  // Onglet actif, synchronisé avec l'ancre de l'URL.
  const [tab, setTab] = useState<TabId>('classes')
  useEffect(() => {
    const fromHash = () => {
      const anchor = window.location.hash.replace('#', '')
      const found = TABS.find((t) => t.anchor === anchor || t.id === anchor)
      if (found) setTab(found.id)
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
  }, [])
  function selectTab(id: TabId) {
    setTab(id)
    const anchor = TABS.find((t) => t.id === id)?.anchor
    if (anchor) window.history.replaceState(null, '', `#${anchor}`)
  }

  // Indicateurs (même requête que le tableau « Frais par classe » : cache partagé).
  const { data: matrix } = useClassFeeMatrix(selectedSessionId)
  const kpis = useMemo(() => {
    const rows = matrix?.rows ?? []
    return {
      fees: new Set(rows.map((r) => r.feeKey)).size,
      classes: new Set(rows.filter((r) => r.scope.type === 'CLASS').map((r) => r.scope.id)).size,
      categories: matrix?.categories.length ?? 0,
    }
  }, [matrix])

  const classById = useMemo(
    () => new Map(classes.map((c) => [c.id, c.name])),
    [classes],
  )

  async function startEditFee(fs: FeeStructureListItem) {
    setEditingFeeId(fs.id)
    setFeeSuccess(false)
    setFeeError(null)
    setFeeForm({
      categoryId: fs.categoryId ?? 0,
      amount: fs.amount,
      currency: fs.currency === 'CDF' ? 'CDF' : 'USD',
      classId: fs.classId ?? null,
      description: fs.description ?? '',
      assignmentMode: fs.assignmentMode ?? 'AUTOMATIC',
      effectiveFrom: fs.effectiveFrom ?? null,
      effectiveTo: fs.effectiveTo ?? null,
    })
    if (typeof window !== 'undefined') {
      document.getElementById('fee-structure-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    try {
      const fresh = await financeApi.getFeeStructureById(fs.id)
      if (!fresh) return
      setFeeForm({
        categoryId: fresh.categoryId ?? fs.categoryId ?? 0,
        amount: fresh.amount,
        currency: fresh.currency === 'CDF' ? 'CDF' : 'USD',
        classId: fresh.classId ?? null,
        description: fresh.description ?? '',
        assignmentMode: fresh.assignmentMode ?? 'AUTOMATIC',
        effectiveFrom: fresh.effectiveFrom ?? null,
        effectiveTo: fresh.effectiveTo ?? null,
      })
    } catch {
    }
  }

  function cancelEditFee() {
    setEditingFeeId(null)
    setFeeForm(emptyFeeForm())
    setFeeError(null)
    setFeeSuccess(false)
  }

  async function handleSaveFee(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedSessionId) {
      setFeeError('Sélectionnez une session académique.')
      return
    }
    setFeeError(null)
    setFeeSuccess(false)

    try {
      if (editingFeeId != null) {
        if (!feeForm.amount || feeForm.amount <= 0) {
          setFeeError('Montant invalide.')
          return
        }
        const payload: UpdateFeeStructurePayload = {
          amount: feeForm.amount,
          currency: feeForm.currency === 'CDF' ? 'CDF' : 'USD',
          description: feeForm.description?.trim() || null,
          assignmentMode: feeForm.assignmentMode ?? 'AUTOMATIC',
          effectiveFrom: feeForm.effectiveFrom || null,
          effectiveTo: feeForm.effectiveTo || null,
        }
        await updateFee({ feeId: editingFeeId, payload })
        toast.success('Barème mis à jour')
        setEditingFeeId(null)
        setFeeForm(emptyFeeForm())
        setFeeSuccess(true)
        return
      }

      if (!feeForm.categoryId) {
        setFeeError('Sélectionnez une catégorie de frais.')
        return
      }
      const feeCurrency = feeForm.currency === 'CDF' ? 'CDF' : 'USD'
      const created = await createFee({
        sessionId: selectedSessionId,
        categoryId: feeForm.categoryId,
        amount: feeForm.amount,
        currency: feeCurrency,
        classId: feeForm.classId ?? null,
        description: feeForm.description?.trim() || undefined,
        assignmentMode: feeForm.assignmentMode ?? 'AUTOMATIC',
        ...(feeForm.effectiveFrom ? { effectiveFrom: feeForm.effectiveFrom } : {}),
        ...(feeForm.effectiveTo ? { effectiveTo: feeForm.effectiveTo } : {}),
      }) as {
        restored?: boolean
        impact?: { enrolledCount?: number; yearTotal?: number; currency?: string }
      }
      toast.success(
        created?.restored ? 'Barème réactivé' : 'Barème créé',
        created?.impact
          ? `${created.impact.enrolledCount ?? 0} élève(s) · ${formatMoney(created.impact.yearTotal ?? feeForm.amount, created.impact.currency ?? feeCurrency)} / élève / an`
          : undefined,
      )
      setFeeSuccess(true)
      setFeeForm({
        ...emptyFeeForm(),
        categoryId: feeForm.categoryId,
      })
    } catch (err) {
      setFeeError(getApiErrorMessage(err))
    }
  }

  async function confirmDeleteFee() {
    if (!deleteFeeTarget) return
    try {
      await deleteFeeStructure(deleteFeeTarget.id)
      toast.success('Barème désactivé')
    } catch (err) {
      toast.error('Désactivation impossible', getApiErrorMessage(err))
    } finally {
      setDeleteFeeTarget(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* ── En-tête ─────────────────────────────────────────────────────── */}
      <motion.div
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600 p-6 text-white shadow-sm"
        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-100/90">Finance · Facturation</p>
            <h1 className="mt-1 text-2xl font-bold">Factures &amp; frais</h1>
            <p className="mt-1 max-w-xl text-sm text-emerald-50/90">
              Prix par classe et par catégorie d&apos;élève, barèmes et factures — repris automatiquement au guichet,
              à l&apos;inscription et en Mobile Money.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm ring-1 ring-white/25 backdrop-blur">
              <CalendarDays size={14} className="text-emerald-100" />
              <span className="sr-only">Année scolaire</span>
              <select
                value={selectedSessionId || ''}
                onChange={(e) => setSelectedSessionId(Number(e.target.value))}
                className="bg-transparent font-medium text-white focus:outline-none [&>option]:text-zinc-900"
              >
                {sessions.length === 0 && <option value="">Aucune année</option>}
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}{s.isCurrent ? ' (en cours)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setShowCreateFee(true)}
              disabled={!selectedSession}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-700 shadow-sm hover:bg-emerald-50 disabled:opacity-50"
              title="Unique, en tranches (T1/T2/T3) ou mensuel : toutes les échéances en une saisie"
            >
              <Plus size={15} /> Créer un frais
            </button>
          </div>
        </div>
      </motion.div>

      {/* ── Indicateurs ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          icon={CalendarDays}
          tone="emerald"
          label="Année scolaire"
          value={selectedSession?.label ?? '—'}
          hint={selectedSession ? (selectedSession.status === 'OPEN' ? 'Ouverte · prix modifiables' : 'Clôturée · prix figés') : undefined}
        />
        <KpiCard
          icon={Table2}
          tone="sky"
          label="Frais par classe"
          value={kpis.fees}
          hint={`${kpis.classes} classe(s) tarifée(s) · ${kpis.categories} catégorie(s) d’élève`}
        />
        <KpiCard
          icon={Layers}
          tone="amber"
          label="Barèmes actifs"
          value={loadingFeeStructures ? '…' : feeStructures.length}
          hint="Bloc « Catalogue & barèmes »"
        />
        <KpiCard
          icon={Tag}
          label="Catégories de frais"
          value={loadingCategories ? '…' : feeCategories.length}
          hint="Scolarité, fonctionnement, …"
        />
      </div>

      {/* ── Onglets ─────────────────────────────────────────────────────── */}
      <nav
        role="tablist"
        aria-label="Sections de l’écran Factures"
        className="sticky top-0 z-20 -mx-1 flex gap-1 overflow-x-auto rounded-2xl border border-zinc-200/70 bg-white/90 p-1 shadow-sm backdrop-blur"
      >
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(t.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors',
                active ? 'bg-emerald-600 text-white shadow-sm' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900',
              )}
            >
              <t.icon size={15} />
              {t.label}
            </button>
          )
        })}
      </nav>

      {/* ── Frais par classe ────────────────────────────────────────────── */}
      {tab === 'classes' && (
        selectedSessionId > 0 ? (
          <div id="frais-par-classe">
            <ClassFeeMatrixPanel sessionId={selectedSessionId} sessionLabel={selectedSession?.label} />
          </div>
        ) : (
          <div className={CARD}><EmptyState icon={CalendarDays} message="Choisissez une année scolaire" /></div>
        )
      )}

      {/* ── Catalogue & barèmes ─────────────────────────────────────────── */}
      {tab === 'baremes' && (
      <div id="baremes" className="space-y-6">
      <details className="group rounded-2xl border border-sky-100 bg-sky-50/70 px-4 py-3">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-sky-900">
          <Info size={15} className="text-sky-600" />
          Comment fonctionnent les barèmes ? (minerval mois par mois)
          <ChevronDown size={14} className="ml-auto text-sky-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 flex items-start gap-3">
          <div className="text-sm text-sky-900 space-y-2">
            <p>
              Les barèmes alimentent l&apos;échéancier du guichet{' '}
              <span className="font-medium">/finances/paiements</span> — une ligne par période
              (mois, année ou frais unique).
            </p>
            <p className="font-medium text-sky-950">Pratique courante en RDC — minerval mois par mois :</p>
            <ol className="list-decimal list-inside space-y-1 text-sky-800/90">
              <li>
                Créez une catégorie <strong>Mensuelle</strong> (ex. « Minerval » · jour 5) — le système
                génère automatiquement juillet, août, septembre… jusqu&apos;à la fin de la session.
              </li>
              <li>
                Créez un barème avec le <strong>montant d&apos;un seul mois</strong> (ex. 30 USD/mois),
                pas le total annuel.
              </li>
              <li>
                Au guichet, le parent paie le mois en cours (ou les arriérés) ; les mois futurs restent
                « À venir ».
              </li>
              <li>
                Pour l&apos;inscription, uniforme, etc. → catégorie <strong>Ponctuelle</strong> ou{' '}
                <strong>Annuelle</strong>, en plus du minerval mensuel.
              </li>
            </ol>
          </div>
        </div>
      </details>

      <div className={CARD}>
        <SectionHeader
          icon={Tag}
          title="Catégories de frais"
          subtitle="Nature et périodicité de chaque frais (mensuel, annuel, ponctuel)"
          action={
            <button
              type="button"
              onClick={() => {
                setEditingCategory(null)
                setShowCategoryModal(true)
              }}
              className={FINANCE_BTN_SECONDARY}
            >
              <Plus size={12} /> Nouvelle catégorie
            </button>
          }
        />
        {loadingCategories ? (
          <FinanceTableSkeleton rows={2} />
        ) : feeCategories.length === 0 ? (
          <EmptyState icon={Tag} message="Aucune catégorie — créez-en une pour commencer" />
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={FINANCE_THEAD_ROW}>
                <th className={`text-left ${FINANCE_TH}`}>Nom</th>
                <th className={`text-left ${FINANCE_TH}`}>Code</th>
                <th className={`text-left ${FINANCE_TH}`}>Périodicité</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {feeCategories.map((cat) => (
                <tr key={cat.id} className={FINANCE_ROW}>
                  <td className="px-5 py-3 font-medium text-zinc-900">{cat.name}</td>
                  <td className="px-5 py-3 font-mono text-xs text-zinc-500">{cat.code}</td>
                  <td className="px-5 py-3 text-zinc-600">
                    {BILLING_PERIOD_LABELS[cat.billingPeriod]}
                    {cat.billingPeriod === 'MONTHLY' && cat.dueDayOfMonth
                      ? ` · jour ${cat.dueDayOfMonth}`
                      : ''}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(cat)
                          setShowCategoryModal(true)
                        }}
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                      >
                        <Pencil size={11} /> Éditer
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteCategoryTarget(cat)}
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-red-100 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={11} /> Désactiver
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>

      <FeeStructureComposer
        sessions={sessions}
        selectedSessionId={selectedSessionId}
        onSessionChange={setSelectedSessionId}
        categories={feeCategories}
        classes={classes}
        feeForm={feeForm}
        onFeeFormChange={setFeeForm}
        editingFeeId={editingFeeId}
        saving={savingFee}
        error={feeError}
        success={feeSuccess}
        onSubmit={handleSaveFee}
        onCancelEdit={cancelEditFee}
        onNewCategory={() => {
          setEditingCategory(null)
          setShowCategoryModal(true)
        }}
        onOpenExisting={async (id) => {
          const row = feeStructures.find((fs) => fs.id === id)
          if (row) {
            await startEditFee(row)
            return
          }
          await startEditFee({
            id,
            label: `Barème #${id}`,
            amount: 0,
          })
        }}
      />

      <div className={CARD}>
        <SectionHeader
          icon={Layers}
          title="Barèmes de la session"
          subtitle={selectedSession?.label ?? (selectedSessionId > 0 ? `Session #${selectedSessionId}` : undefined)}
          action={
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600 tabular-nums">
              {feeStructures.length} barème(s)
            </span>
          }
        />
        {loadingFeeStructures ? (
          <FinanceTableSkeleton rows={3} />
        ) : feeStructures.length === 0 ? (
          <EmptyState icon={Layers} message="Aucun barème pour cette session" />
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={FINANCE_THEAD_ROW}>
                <th className={`text-left ${FINANCE_TH}`}>Libellé</th>
                <th className={`text-left ${FINANCE_TH}`}>Catégorie</th>
                <th className={`text-left ${FINANCE_TH}`}>Classe</th>
                <th className={`text-left ${FINANCE_TH}`}>Mode</th>
                <th className={`text-right ${FINANCE_TH}`}>Montant</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {feeStructures.map((fs) => (
                <tr key={fs.id} className={FINANCE_ROW}>
                  <td className="px-5 py-3 font-medium text-zinc-900">{fs.label}</td>
                  <td className="px-5 py-3 text-zinc-600">
                    {fs.categoryName ?? '—'}
                    {fs.billingPeriod
                      ? ` · ${BILLING_PERIOD_LABELS[fs.billingPeriod as FeeBillingPeriod] ?? fs.billingPeriod}`
                      : ''}
                  </td>
                  <td className="px-5 py-3 text-zinc-500 text-xs">
                    {fs.classId ? (classById.get(fs.classId) ?? `Classe #${fs.classId}`) : 'Toutes'}
                  </td>
                  <td className="px-5 py-3 text-xs">
                    <span
                      className={
                        fs.assignmentMode === 'EXPLICIT'
                          ? 'rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-100'
                          : 'rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-100'
                      }
                    >
                      {fs.assignmentMode === 'EXPLICIT' ? 'Optionnel' : 'Auto'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-zinc-800 tabular-nums">
                    {formatMoney(Number(fs.amount), fs.currency === 'CDF' ? 'CDF' : 'USD')}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditFee(fs)}
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                      >
                        <Pencil size={11} /> Éditer
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteFeeTarget({ id: fs.id, label: fs.label })}
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-red-100 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={11} /> Désactiver
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>

      <div className={CARD}>
        <SectionHeader
          icon={Copy}
          title="Cloner le catalogue d’une session"
          subtitle="Copie catégories + barèmes vers l’année sélectionnée en haut de l’écran"
        />
        <div className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Session source</label>
            <select
              value={cloneSourceSessionId || ''}
              onChange={(e) => setCloneSourceSessionId(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-zinc-200 text-sm min-w-[200px]"
            >
              <option value="">— Choisir —</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={cloningCatalog || !cloneSourceSessionId || !selectedSessionId
              || cloneSourceSessionId === selectedSessionId}
            onClick={async () => {
              setCloneMsg(null)
              try {
                const result = await cloneCatalog({
                  sourceSessionId: cloneSourceSessionId,
                  targetSessionId: selectedSessionId,
                })
                setCloneMsg(
                  `OK — ${result.categoriesCloned} catégorie(s), ${result.structuresCloned} barème(s).`,
                )
                toast.success('Catalogue cloné')
              } catch (e) {
                setCloneMsg(getApiErrorMessage(e))
              }
            }}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
          >
            {cloningCatalog ? 'Clonage…' : 'Cloner vers session courante'}
          </button>
        </div>
        {cloneMsg && <p className="mt-2 text-xs text-zinc-600">{cloneMsg}</p>}
        </div>
      </div>
      </div>
      )}

      {/* ── Catégories d'élèves ─────────────────────────────────────────── */}
      {tab === 'eleves' && (
        <div id="categories-eleves" className="space-y-6">
          <StudentProfileCategoriesManager />
          <StudentFeeCategoriesManager />
        </div>
      )}

      {/* ── Grille avancée ──────────────────────────────────────────────── */}
      {tab === 'grille' && (
        selectedSessionId > 0 ? (
          <div id="grille-tarifaire-v2">
            <FeeGridV2Panel sessionId={selectedSessionId} />
          </div>
        ) : (
          <div className={CARD}><EmptyState icon={CalendarDays} message="Choisissez une année scolaire" /></div>
        )
      )}

      {/* ── Factures d'un élève ─────────────────────────────────────────── */}
      {tab === 'factures' && (
      <div id="factures-eleve" className={CARD}>
        <SectionHeader
          icon={FileText}
          title="Factures d’un élève"
          subtitle="Recherchez un élève pour voir ses factures, appliquer une remise ou resynchroniser son solde"
          action={
            <button onClick={() => setShowGenerateModal(true)}
              className={FINANCE_BTN_PRIMARY}>
              <Plus size={12} /> Générer facture
            </button>
          }
        />
        <div className="px-5 py-4 border-b border-zinc-100">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[14rem] max-w-sm">
              <StudentSearchField
                studentId={activeStudentId}
                onSelect={(id) => setActiveStudentId(id)}
                label="Rechercher un élève"
              />
            </div>
            {activeStudentId > 0 && (
              <button
                onClick={() => syncBalance(activeStudentId)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 text-xs text-zinc-600 hover:bg-zinc-50">
                <RotateCcw size={12} /> Sync solde
              </button>
            )}
          </div>
        </div>
        {activeStudentId > 0 ? (
          loadingInvoices ? (
            <FinanceTableSkeleton rows={3} />
          ) : (invoices as { id: number; label?: string; description?: string; amount?: number; totalAmount?: number; status?: string; dueDate?: string }[]).length === 0 ? (
            <EmptyState icon={FileText} message="Aucune facture pour cet élève" />
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={FINANCE_THEAD_ROW}>
                  <th className={`text-left ${FINANCE_TH}`}>Libellé</th>
                  <th className={`text-right ${FINANCE_TH}`}>Montant</th>
                  <th className={`text-left ${FINANCE_TH}`}>Statut</th>
                  <th className={`text-left ${FINANCE_TH}`}>Échéance</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {(invoices as { id: number; label?: string; description?: string; amount?: number; totalAmount?: number; status?: string; dueDate?: string }[]).map((inv) => (
                  <tr key={inv.id} className={FINANCE_ROW}>
                    <td className="px-5 py-3.5 font-medium text-zinc-900">{inv.label ?? inv.description ?? '—'}</td>
                    <td className="px-5 py-3.5 text-right text-zinc-800 font-semibold tabular-nums">{formatMoney(Number(inv.amount ?? inv.totalAmount ?? 0))}</td>
                    <td className="px-5 py-3.5">
                      <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium ring-1', (inv.status && INVOICE_STATUS[inv.status]?.className) ?? 'bg-zinc-100 text-zinc-500 ring-zinc-200')}>
                        {(inv.status && INVOICE_STATUS[inv.status]?.label) ?? inv.status ?? '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-zinc-400 text-xs">{inv.dueDate ? new Date(inv.dueDate).toLocaleDateString('fr-FR') : '—'}</td>
                    <td className="px-5 py-3.5">
                      <button onClick={() => setDiscountInvoiceId(inv.id)}
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50">
                        <DollarSign size={11} /> Remise
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )
        ) : (
          <EmptyState icon={FileText} message="Recherchez un élève pour voir ses factures" hint="Nom, prénom ou matricule" />
        )}
      </div>
      )}

      {showCreateFee && selectedSession && (
        <CreateFeeDialog academicYear={selectedSession} onClose={() => setShowCreateFee(false)} />
      )}

      {showCategoryModal && (
        <CategoryModal
          key={editingCategory?.id ?? 'new'}
          initial={editingCategory}
          onClose={() => {
            setShowCategoryModal(false)
            setEditingCategory(null)
          }}
          onSaved={(categoryId) => {
            setFeeForm((p) => ({ ...p, categoryId }))
            toast.success(editingCategory ? 'Catégorie mise à jour' : 'Catégorie créée')
          }}
        />
      )}
      {showGenerateModal && <GenerateInvoiceModal onClose={() => setShowGenerateModal(false)} />}
      {discountInvoiceId !== null && <DiscountModal invoiceId={discountInvoiceId} onClose={() => setDiscountInvoiceId(null)} />}

      <ConfirmDialog
        open={deleteFeeTarget != null}
        title="Désactiver ce barème ?"
        description="Le barème ne sera plus proposé au guichet. Les paiements déjà enregistrés sont conservés."
        impact={deleteFeeTarget ? [`Barème : ${deleteFeeTarget.label}`] : []}
        confirmLabel="Désactiver"
        variant="danger"
        loading={deletingFee}
        onConfirm={confirmDeleteFee}
        onCancel={() => setDeleteFeeTarget(null)}
      />

      <ConfirmDialog
        open={deleteCategoryTarget != null}
        title="Désactiver cette catégorie ?"
        description="La catégorie ne pourra plus être utilisée pour de nouveaux barèmes."
        impact={deleteCategoryTarget ? [`Catégorie : ${deleteCategoryTarget.name} (${deleteCategoryTarget.code})`] : []}
        confirmLabel="Désactiver"
        variant="danger"
        loading={deletingCategory}
        onConfirm={async () => {
          if (!deleteCategoryTarget) return
          try {
            await deleteCategory(deleteCategoryTarget.id)
            toast.success('Catégorie désactivée')
          } catch (err) {
            toast.error('Désactivation impossible', getApiErrorMessage(err))
          } finally {
            setDeleteCategoryTarget(null)
          }
        }}
        onCancel={() => setDeleteCategoryTarget(null)}
      />
    </div>
  )
}
