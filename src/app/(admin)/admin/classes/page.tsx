'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Plus, RefreshCw, BookOpen, Users, TrendingUp, ToggleLeft, ToggleRight, ChevronRight,
  GraduationCap, LayoutGrid, ArrowRight, CalendarPlus, CalendarCheck, AlertTriangle, UserX, School,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Avatar, FitText, HERO_BTN_GLASS, HERO_BTN_PRIMARY, HeroStat, LIST_CARD, LIST_ROW, LIST_TH,
  ListHero, ListSkeleton, StatusPill,
} from '@/components/admin/shared/list-ui'
import { ProfileModal, ProfileNotice } from '@/components/admin/students/profile-ui'
import { RowActionsMenu } from '@/components/admin/shared/row-actions-menu'
import { AdminMultiCriteriaSearch } from '@/components/admin/shared/admin-multi-criteria-search'
import { useMultiCriteriaSearch } from '@/lib/hooks/use-multi-criteria-search'
import { useQueryLoading } from '@/lib/hooks/use-auth-query'
import { useAuth } from '@/providers/auth-provider'
import { isItDesk } from '@/types/auth'
import { classesApi } from '@/lib/admin/api'
import { triggerBlobDownload } from '@/lib/download-blob'
import { getApiErrorMessage } from '@/lib/api/client'
import {
  useClasses, useCreateClass, useToggleClassStatus, useDeleteClass, useRollover,
  useSections, useOptions, useAcademicSessions, useOpenAcademicSession, inferSchoolYearLabel,
  useStaff,
} from '@/lib/hooks/use-admin'
import type { ClassListItem, CreateClassPayload, RolloverPayload } from '@/types/admin'
import { useToast } from '@/providers/toast-provider'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { findSectionById, sectionRequiresOption } from '@/lib/academic/rdc-section-cycle'

const CLASS_FILTER_DEFAULTS = {
  search: '',
  isActive: '',
  sectionId: '',
  optionId: '',
  academicYear: '',
  occupancy: '',
}

const inputCls =
  'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-400/40'

const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600'

const btnSecondary =
  'inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50'

/** Pastille courte de la classe : « 7ème EB GEN » → « 7E », « 1ère A » → « 1A ». */
function classBadge(name?: string | null): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  const first = words[0].match(/^\d+/)?.[0] ?? words[0][0]
  const second = words[1]?.[0] ?? (words[0].replace(/^\d+/, '')[0] ?? '')
  return (first + second).toUpperCase().slice(0, 3)
}

function teacherOptionId(member: { id: number; teacherProfileId?: number | null }): number {
  return member.teacherProfileId && member.teacherProfileId > 0 ? member.teacherProfileId : member.id
}

function occupancyPct(cls: ClassListItem): number | null {
  if (!cls.capacity || cls.capacity <= 0) return null
  return Math.min(100, Math.round(((cls.studentCount ?? 0) / cls.capacity) * 100))
}

function OccupancyBar({ pct }: { pct: number }) {
  const color = pct >= 95 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <div className="flex items-center gap-2" title={`${pct} % de la capacité`}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
      </div>
      <span
        className={cn(
          'w-9 shrink-0 text-right text-[11px] font-semibold tabular-nums',
          pct >= 95 ? 'text-rose-700' : pct >= 80 ? 'text-amber-700' : 'text-zinc-600',
        )}
      >
        {pct}%
      </span>
    </div>
  )
}

function CreateClassModal({ onClose }: { onClose: () => void }) {
  const { mutateAsync, isPending } = useCreateClass()
  const { data: sections = [] } = useSections()
  const { data: sessions = [] } = useAcademicSessions()
  const { data: staff = [] } = useStaff()
  const teachers = staff.filter((m) => m.role === 'TEACHER')
  const [form, setForm] = useState<CreateClassPayload>({
    name: '',
    academicYear: '',
    sectionId: 0,
    optionId: 0,
    level: '',
    capacity: undefined,
    teacherId: undefined,
  })
  const { data: options = [] } = useOptions(form.sectionId || undefined)
  const [error, setError] = useState<string | null>(null)
  const selectedSection = findSectionById(sections, form.sectionId)
  const requiresOption = sectionRequiresOption(selectedSection)
  const currentYearLabel = sessions.find((s) => s.isCurrent)?.label ?? ''

  useEffect(() => {
    if (!currentYearLabel) return
    setForm((p) => (p.academicYear ? p : { ...p, academicYear: currentYearLabel }))
  }, [currentYearLabel])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!form.sectionId) {
      setError('La section est requise')
      return
    }
    if (!currentYearLabel && !form.academicYear) {
      setError('Ouvrez d’abord l’année scolaire (bouton « Ouvrir … » en haut de la page).')
      return
    }
    try {
      if (requiresOption && !form.optionId) {
        setError('Choisissez une option (filière) pour le secondaire.')
        return
      }
      await mutateAsync({
        ...form,
        optionId: requiresOption ? form.optionId : undefined,
        capacity: form.capacity ? Number(form.capacity) : undefined,
      })
      onClose()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || 'Erreur lors de la création')
    }
  }

  return (
    <ProfileModal
      icon={School}
      title="Nouvelle classe"
      subtitle="Section, année, nom et capacité"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>Annuler</button>
          <button
            type="submit"
            form="create-class-form"
            disabled={isPending || sessions.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {isPending ? 'Création…' : 'Créer la classe'}
          </button>
        </>
      }
    >
        <form id="create-class-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelCls}>Section *</label>
            <select
              required
              value={form.sectionId || ''}
              onChange={(e) => setForm((p) => ({ ...p, sectionId: Number(e.target.value), optionId: 0 }))}
              className={inputCls}
            >
              <option value="">— Choisir —</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          {form.sectionId > 0 && requiresOption && (
            <div>
              <label className={labelCls}>Option *</label>
              <select
                required
                value={form.optionId || ''}
                onChange={(e) => setForm((p) => ({ ...p, optionId: Number(e.target.value) }))}
                className={inputCls}
              >
                <option value="">— Choisir une filière —</option>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
          )}
          {form.sectionId > 0 && !requiresOption && (
            <ProfileNotice>
              En RDC, crèche, maternelle et primaire n’ont pas de filière.
              La classe sera rattachée automatiquement à l’option technique « Générale ».
            </ProfileNotice>
          )}
          <div>
            <label className={labelCls}>Année scolaire *</label>
            {sessions.length === 0 ? (
              <ProfileNotice tone="amber">
                Aucune année ouverte. Fermez cette fenêtre et cliquez sur « Ouvrir … » en haut de la page.
              </ProfileNotice>
            ) : (
              <select
                required
                value={form.academicYear}
                onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))}
                className={inputCls}
              >
                <option value="">— Choisir —</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.label}>
                    {s.label}{s.isCurrent ? ' (courante)' : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className={labelCls}>Nom *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ex: 6ème A"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Niveau</label>
            <input
              value={form.level ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, level: e.target.value }))}
              placeholder="Ex: Collège, Lycée..."
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Capacité max</label>
              <input
                type="number"
                min={1}
                value={form.capacity ?? ''}
                onChange={(e) =>
                  setForm((p) => ({ ...p, capacity: e.target.value ? Number(e.target.value) : undefined }))
                }
                placeholder="30"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Enseignant</label>
              <select
                value={form.teacherId ?? ''}
                onChange={(e) =>
                  setForm((p) => ({ ...p, teacherId: e.target.value ? Number(e.target.value) : undefined }))
                }
                className={inputCls}
              >
                <option value="">Aucun</option>
                {teachers.map((t) => (
                  <option key={t.id} value={teacherOptionId(t)}>{t.firstName} {t.lastName}</option>
                ))}
              </select>
            </div>
          </div>
          {error && <ProfileNotice tone="red">{error}</ProfileNotice>}
        </form>
    </ProfileModal>
  )
}

function RolloverModal({ onClose }: { onClose: () => void }) {
  const { mutateAsync, isPending } = useRollover()
  const [form, setForm] = useState<RolloverPayload>({ fromYear: '', toYear: '' })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await mutateAsync(form)
      setSuccess(true)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Erreur lors du passage annuel')
    }
  }

  return (
    <ProfileModal
      icon={TrendingUp}
      tone="amber"
      title="Passage annuel"
      subtitle="Migre toutes les classes vers la nouvelle année scolaire"
      onClose={onClose}
      footer={
        success ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            Fermer
          </button>
        ) : (
          <>
            <button type="button" onClick={onClose} className={btnSecondary}>Annuler</button>
            <button
              type="submit"
              form="rollover-form"
              disabled={isPending}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-600 disabled:opacity-50"
            >
              <TrendingUp className="h-4 w-4" />
              {isPending ? 'En cours…' : 'Lancer le passage'}
            </button>
          </>
        )
      }
    >
        {success ? (
          <div className="py-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
              <TrendingUp size={20} className="text-emerald-600" />
            </div>
            <p className="text-sm font-medium text-zinc-800">Passage annuel effectué</p>
          </div>
        ) : (
          <form id="rollover-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Année source</label>
              <input
                required
                value={form.fromYear}
                onChange={(e) => setForm((p) => ({ ...p, fromYear: e.target.value }))}
                placeholder="2024-2025"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Nouvelle année</label>
              <input
                required
                value={form.toYear}
                onChange={(e) => setForm((p) => ({ ...p, toYear: e.target.value }))}
                placeholder="2025-2026"
                className={inputCls}
              />
            </div>
            </div>
            {error && <ProfileNotice tone="red">{error}</ProfileNotice>}
          </form>
        )}
    </ProfileModal>
  )
}

export default function ClassesPage() {
  const { user, isLoading: authLoading } = useAuth()
  const deskOnly = isItDesk(user?.role)
  const router = useRouter()
  const [showCreate, setShowCreate] = useState(false)
  const [showRollover, setShowRollover] = useState(false)
  const {
    draft: filterDraft,
    applied: filters,
    setField: setFilterField,
    apply: applyFilters,
    reset: resetFilters,
    removeFilter,
  } = useMultiCriteriaSearch(CLASS_FILTER_DEFAULTS)

  const { data: sections = [] } = useSections()
  const sectionIdForOptions = filterDraft.sectionId ? Number(filterDraft.sectionId) : undefined
  const { data: options = [] } = useOptions(sectionIdForOptions)
  const { data: sessions = [] } = useAcademicSessions()
  const { mutateAsync: openYear, isPending: openingYear } = useOpenAcademicSession()
  const nextYearLabel = inferSchoolYearLabel()
  const currentSession = sessions.find((s) => s.isCurrent)

  const apiParams = useMemo(
    () => ({
      ...(filters.search ? { search: String(filters.search) } : {}),
      isActive: filters.isActive === 'false' ? false : true,
      ...(filters.sectionId ? { sectionId: Number(filters.sectionId) } : {}),
      ...(filters.optionId ? { optionId: Number(filters.optionId) } : {}),
      ...((filters.academicYear || currentSession?.label)
        ? { academicYear: String(filters.academicYear || currentSession?.label) }
        : {}),
    }),
    [filters, currentSession?.label],
  )

  const { data: classes = [], isPending, refetch, isFetching } = useClasses(apiParams)
  const { mutate: toggle } = useToggleClassStatus()
  const { mutateAsync: deleteClass, isPending: deleting } = useDeleteClass()
  const [deleteTarget, setDeleteTarget] = useState<ClassListItem | null>(null)
  const toast = useToast()

  async function downloadRoster(classId: number, className?: string) {
    try {
      const blob = await classesApi.exportClass(classId)
      triggerBlobDownload(blob, `liste-${className || classId}.csv`)
    } catch (error) {
      toast.error('Liste de classe', getApiErrorMessage(error))
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      const result = await deleteClass(deleteTarget.id)
      const remaining = Number(result?.studentCount ?? deleteTarget.studentCount ?? 0)
      toast.success(
        'Classe retirée',
        remaining > 0
          ? `${deleteTarget.name} a disparu de la liste. ${remaining} élève(s) y sont encore rattachés — transférez-les si besoin.`
          : `${deleteTarget.name} a été retirée.`,
      )
      setDeleteTarget(null)
    } catch (error) {
      toast.error('Suppression impossible', getApiErrorMessage(error))
    }
  }

  const loading = useQueryLoading(authLoading || isPending)

  const filtered = useMemo(() => {
    const occ = String(filters.occupancy ?? '')
    if (!occ) return classes
    return classes.filter((c) => {
      const pct = occupancyPct(c)
      if (pct == null) return occ === 'unknown'
      if (occ === 'high') return pct >= 90
      if (occ === 'medium') return pct >= 70 && pct < 90
      if (occ === 'low') return pct < 70
      return true
    })
  }, [classes, filters.occupancy])

  const filterChips = useMemo(() => {
    const chips: { id: string; label: string }[] = []
    if (filters.search) chips.push({ id: 'search', label: `Texte : ${filters.search}` })
    if (filters.isActive === 'true') chips.push({ id: 'isActive', label: 'Actives' })
    if (filters.isActive === 'false') chips.push({ id: 'isActive', label: 'Inactives' })
    if (filters.sectionId) {
      const name = sections.find((s) => s.id === Number(filters.sectionId))?.name ?? filters.sectionId
      chips.push({ id: 'sectionId', label: `Section : ${name}` })
    }
    if (filters.optionId) {
      const name = options.find((o) => o.id === Number(filters.optionId))?.name ?? filters.optionId
      chips.push({ id: 'optionId', label: `Option : ${name}` })
    }
    if (filters.academicYear) chips.push({ id: 'academicYear', label: `Année : ${filters.academicYear}` })
    if (filters.occupancy === 'high') chips.push({ id: 'occupancy', label: 'Remplissage ≥ 90%' })
    if (filters.occupancy === 'medium') chips.push({ id: 'occupancy', label: 'Remplissage 70–89%' })
    if (filters.occupancy === 'low') chips.push({ id: 'occupancy', label: 'Remplissage < 70%' })
    if (filters.occupancy === 'unknown') chips.push({ id: 'occupancy', label: 'Sans capacité' })
    return chips
  }, [filters, sections, options])

  const active = classes.filter((c) => c.isActive).length
  const saturated = classes.filter((c) => (occupancyPct(c) ?? 0) >= 90).length
  const totalStudents = classes.reduce((acc, c) => acc + (c.studentCount ?? 0), 0)
  const avgFill = useMemo(() => {
    const withCap = classes.filter((c) => c.capacity && c.capacity > 0)
    if (!withCap.length) return null
    const sum = withCap.reduce((acc, c) => acc + ((c.studentCount ?? 0) / (c.capacity ?? 1)) * 100, 0)
    return Math.round(sum / withCap.length)
  }, [classes])

  return (
    <div className="min-h-full bg-gradient-to-b from-emerald-50/40 via-zinc-50 to-zinc-100/80">
      <ListHero
        eyebrow="Structure scolaire"
        title="Classes"
        subtitle={`${classes.length} classe${classes.length !== 1 ? 's' : ''} · ${active} active${active !== 1 ? 's' : ''}${currentSession ? ` · ${currentSession.label}` : ' · aucune année ouverte'}`}
        actions={
          <>
            <button type="button" onClick={() => refetch()} className={HERO_BTN_GLASS}>
              <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
              Actualiser
            </button>
            {!deskOnly && (
              <>
                {currentSession?.label !== nextYearLabel && (
                  <button
                    type="button"
                    disabled={openingYear}
                    onClick={() => openYear(nextYearLabel)}
                    className={cn(HERO_BTN_GLASS, 'disabled:opacity-50')}
                  >
                    <CalendarPlus className="h-4 w-4" />
                    {openingYear ? 'Ouverture…' : `Ouvrir ${nextYearLabel}`}
                  </button>
                )}
                <button type="button" onClick={() => setShowRollover(true)} className={HERO_BTN_GLASS}>
                  <TrendingUp className="h-4 w-4" />
                  Passage annuel
                </button>
                <button type="button" onClick={() => setShowCreate(true)} className={HERO_BTN_PRIMARY}>
                  <Plus className="h-4 w-4" />
                  Nouvelle classe
                </button>
              </>
            )}
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <HeroStat icon={BookOpen} label="Classes" value={loading ? '…' : classes.length} hint={`${active} active(s)`} />
          <HeroStat icon={Users} label="Élèves inscrits" value={loading ? '…' : totalStudents} hint="dans les classes affichées" />
          <HeroStat
            icon={LayoutGrid}
            label="Remplissage moyen"
            value={loading ? '…' : avgFill != null ? `${avgFill} %` : '—'}
            hint={avgFill != null ? 'classes avec capacité définie' : 'aucune capacité définie'}
          />
          <HeroStat
            icon={AlertTriangle}
            label="Classes saturées"
            value={loading ? '…' : saturated}
            hint="remplissage ≥ 90 %"
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { href: '/admin/students', label: 'Élèves', icon: GraduationCap },
            { href: '/admin/enrollments', label: 'Inscriptions', icon: Users },
            { href: '/admin/presences', label: 'Présences', icon: CalendarCheck },
          ].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-50 ring-1 ring-white/20 transition-colors hover:bg-white/20"
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              <ArrowRight className="h-3 w-3 opacity-70" />
            </Link>
          ))}
        </div>
      </ListHero>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <AdminMultiCriteriaSearch
          title="Filtrer les classes"
          primaryPlaceholder="Nom, niveau, section, option…"
          values={filterDraft}
          onChange={(id, value) => {
            setFilterField(id as keyof typeof CLASS_FILTER_DEFAULTS, value)
            if (id === 'sectionId') setFilterField('optionId', '')
          }}
          onApply={applyFilters}
          onReset={resetFilters}
          activeChips={filterChips}
          onRemoveChip={(id) => removeFilter(id as keyof typeof CLASS_FILTER_DEFAULTS)}
          resultCount={filtered.length}
          loading={loading}
          fields={[
            {
              id: 'isActive',
              type: 'select',
              label: 'Statut',
              options: [
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ],
            },
            {
              id: 'sectionId',
              type: 'select',
              label: 'Section',
              options: sections.map((s) => ({ value: String(s.id), label: s.name })),
            },
            {
              id: 'optionId',
              type: 'select',
              label: 'Option',
              options: options.map((o) => ({ value: String(o.id), label: o.name })),
            },
            {
              id: 'academicYear',
              type: 'select',
              label: 'Année scolaire',
              options: sessions.map((s) => ({
                value: s.label,
                label: s.isCurrent ? `${s.label} (courante)` : s.label,
              })),
            },
            {
              id: 'occupancy',
              type: 'select',
              label: 'Remplissage',
              options: [
                { value: 'high', label: 'Saturé (≥ 90%)' },
                { value: 'medium', label: 'Élevé (70–89%)' },
                { value: 'low', label: 'Disponible (< 70%)' },
                { value: 'unknown', label: 'Sans capacité définie' },
              ],
            },
          ]}
        />

        <div className={LIST_CARD}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                <BookOpen className="h-[18px] w-[18px]" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Registre des classes</h2>
                <p className="text-xs text-zinc-500">
                  {loading ? 'Chargement…' : `${filtered.length} classe(s) affichée(s)`}
                  {currentSession ? ` · ${currentSession.label}` : ''}
                </p>
              </div>
            </div>
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"
            >
              Tableau de bord <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <ListSkeleton rows={8} />
          ) : filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500 ring-1 ring-emerald-100">
                <BookOpen size={24} />
              </span>
              <p className="text-sm font-medium text-zinc-700">
                {filterChips.length ? 'Aucun résultat pour ces critères' : 'Aucune classe créée'}
              </p>
              <p className="mx-auto mt-1 mb-4 max-w-sm text-xs text-zinc-400">
                {filterChips.length
                  ? 'Modifiez les filtres ou réinitialisez la recherche.'
                  : 'Commencez par structurer votre établissement.'}
              </p>
              {!filterChips.length && !deskOnly && (
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  Créer une classe
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              {/* Colonnes de largeur fixe : un nom long rétrécit au lieu de décaler les autres colonnes */}
              <table className="w-full min-w-[980px] table-fixed">
                <colgroup>
                  <col className="w-[24%]" />
                  <col className="w-[18%]" />
                  <col className="w-[18%]" />
                  <col className="w-[10%]" />
                  <col className="w-[13%]" />
                  <col className="w-[9%]" />
                  <col className="w-[8%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/70">
                    <th className={cn(LIST_TH, 'pl-5 text-left')}>Classe</th>
                    <th className={cn(LIST_TH, 'text-left')}>Titulaire</th>
                    <th className={cn(LIST_TH, 'text-left')}>Parcours</th>
                    <th className={cn(LIST_TH, 'text-right')}>Effectif</th>
                    <th className={cn(LIST_TH, 'text-left')}>Remplissage</th>
                    <th className={cn(LIST_TH, 'text-left')}>Statut</th>
                    <th className={cn(LIST_TH, 'pr-5 text-right')}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((cls) => {
                    const pct = occupancyPct(cls)
                    const teacher = cls.teacherName?.trim()
                    return (
                      <tr key={cls.id} className={cn(LIST_ROW, !cls.isActive && 'bg-zinc-50/60')}>
                        <td className="py-3 pl-5 pr-4 align-middle">
                          <Link href={`/admin/classes/${cls.id}`} className="group flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold ring-1',
                                cls.isActive
                                  ? 'bg-gradient-to-br from-emerald-100 to-teal-50 text-emerald-800 ring-emerald-200/70'
                                  : 'bg-zinc-100 text-zinc-500 ring-zinc-200',
                              )}
                              aria-hidden
                            >
                              {classBadge(cls.name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <FitText text={cls.name} steps={[18, 26]} className="font-semibold text-zinc-900 group-hover:text-emerald-700" />
                              <FitText text={cls.level ?? cls.academicYear} steps={[22, 30]} className="text-[11px] text-zinc-500" />
                            </div>
                          </Link>
                        </td>
                        <td className="px-4 py-3 align-middle">
                          {teacher ? (
                            <div className="flex min-w-0 items-center gap-2">
                              <Avatar name={teacher} />
                              <FitText text={teacher} steps={[16, 24]} className="min-w-0 flex-1 text-zinc-700" />
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs italic text-zinc-400">
                              <UserX className="h-3.5 w-3.5" /> Non attribué
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <FitText text={cls.sectionName} steps={[18, 26]} className="font-medium text-zinc-700" />
                          {cls.optionName && (
                            <span
                              className="mt-0.5 inline-block max-w-full truncate rounded-md bg-sky-50 px-1.5 py-px text-[11px] font-medium text-sky-800 ring-1 ring-sky-100"
                              title={cls.optionName}
                            >
                              {cls.optionName}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right align-middle tabular-nums">
                          <span className="text-sm font-bold text-zinc-900">{cls.studentCount ?? 0}</span>
                          {cls.capacity != null && <span className="text-xs text-zinc-400"> / {cls.capacity}</span>}
                        </td>
                        <td className="px-4 py-3 align-middle">
                          {pct != null ? <OccupancyBar pct={pct} /> : <span className="text-xs text-zinc-300">—</span>}
                        </td>
                        <td className="px-4 py-3 align-middle">
                          {deskOnly ? (
                            <StatusPill
                              label={cls.isActive ? 'Active' : 'Inactive'}
                              className={cls.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-500'}
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggle(cls.id)}
                              title={cls.isActive ? 'Désactiver la classe' : 'Réactiver la classe'}
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset transition-colors',
                                cls.isActive
                                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100'
                                  : 'bg-zinc-100 text-zinc-500 ring-zinc-200 hover:bg-zinc-200',
                              )}
                            >
                              {cls.isActive ? <ToggleRight className="h-3.5 w-3.5" /> : <ToggleLeft className="h-3.5 w-3.5" />}
                              {cls.isActive ? 'Active' : 'Inactive'}
                            </button>
                          )}
                        </td>
                        <td className="py-3 pl-2 pr-5 align-middle">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/admin/classes/${cls.id}`}
                              title="Ouvrir la classe"
                              aria-label={`Ouvrir ${cls.name}`}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 transition-colors hover:bg-emerald-100"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </Link>
                            <RowActionsMenu
                              actions={[
                                {
                                  id: 'open',
                                  label: 'Ouvrir la classe',
                                  onClick: () => router.push(`/admin/classes/${cls.id}`),
                                },
                                {
                                  id: 'roster',
                                  label: 'Télécharger la liste (CSV)',
                                  onClick: () => void downloadRoster(cls.id, cls.name),
                                },
                                {
                                  id: 'cards',
                                  label: 'Cartes des élèves',
                                  onClick: () => router.push(`/admin/cards?classId=${cls.id}`),
                                },
                                ...(!deskOnly
                                  ? [
                                      {
                                        id: 'delete',
                                        label: 'Supprimer la classe',
                                        danger: true,
                                        onClick: () => setDeleteTarget(cls),
                                      },
                                    ]
                                  : []),
                              ]}
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showCreate && <CreateClassModal onClose={() => setShowCreate(false)} />}
      {showRollover && <RolloverModal onClose={() => setShowRollover(false)} />}
      <ConfirmDialog
        open={deleteTarget != null}
        title="Supprimer cette classe ?"
        description={
          deleteTarget
            ? `« ${deleteTarget.name} » disparaîtra de la liste${deleteTarget.optionName ? ` (${deleteTarget.optionName})` : ''}.`
            : ''
        }
        impact={
          deleteTarget && (deleteTarget.studentCount ?? 0) > 0
            ? [
                `${deleteTarget.studentCount} élève(s) y sont encore inscrits.`,
                'Ils ne seront pas effacés. Transférez-les vers une vraie classe si besoin.',
              ]
            : ['La classe sera masquée. Vous pourrez encore la voir dans le filtre « Inactives ».']
        }
        variant="danger"
        confirmLabel="Supprimer"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
