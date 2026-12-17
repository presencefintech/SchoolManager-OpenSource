'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowRightLeft, FolderTree, Loader2, Merge, Pencil, Search, Trash2 } from 'lucide-react'
import { useMoveOption, usePlaceClass, useRenameOption, useRenameSection, useStructureTree } from '@/lib/hooks/use-admin'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import { findSimilarLabel, normalizeLabel } from '@/lib/utils/similar-label.util'
import { cn } from '@/lib/utils'
import {
  DeleteStructureDialog, MergeStructureDialog, type StructureCleanupTarget,
} from '@/components/admin/structure/structure-cleanup-dialogs'
import type { StructureTreeClass, StructureTreeOption, StructureTreeSection } from '@/types/admin'

type RenameTarget =
  | { kind: 'section'; item: StructureTreeSection; siblings: { id: number; name: string }[] }
  | { kind: 'option'; item: StructureTreeOption; siblings: { id: number; name: string }[]; sectionName: string }

/**
 * Une couleur par section, attribuée selon sa place dans l'arbre complet :
 * elle ne change pas quand on filtre. Classes écrites en entier pour Tailwind.
 */
const SECTION_TONES = [
  { top: 'border-t-emerald-500', header: 'bg-emerald-50 dark:bg-emerald-500/10', headerBorder: 'border-emerald-100 dark:border-emerald-500/20', dot: 'bg-emerald-500', title: 'text-emerald-900 dark:text-emerald-200', chip: 'border-emerald-200 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200', count: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200' },
  { top: 'border-t-sky-500', header: 'bg-sky-50 dark:bg-sky-500/10', headerBorder: 'border-sky-100 dark:border-sky-500/20', dot: 'bg-sky-500', title: 'text-sky-900 dark:text-sky-200', chip: 'border-sky-200 bg-sky-50/60 text-sky-900 hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200', count: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200' },
  { top: 'border-t-violet-500', header: 'bg-violet-50 dark:bg-violet-500/10', headerBorder: 'border-violet-100 dark:border-violet-500/20', dot: 'bg-violet-500', title: 'text-violet-900 dark:text-violet-200', chip: 'border-violet-200 bg-violet-50/60 text-violet-900 hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200', count: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200' },
  { top: 'border-t-amber-500', header: 'bg-amber-50 dark:bg-amber-500/10', headerBorder: 'border-amber-100 dark:border-amber-500/20', dot: 'bg-amber-500', title: 'text-amber-900 dark:text-amber-200', chip: 'border-amber-200 bg-amber-50/60 text-amber-900 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200', count: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200' },
  { top: 'border-t-rose-500', header: 'bg-rose-50 dark:bg-rose-500/10', headerBorder: 'border-rose-100 dark:border-rose-500/20', dot: 'bg-rose-500', title: 'text-rose-900 dark:text-rose-200', chip: 'border-rose-200 bg-rose-50/60 text-rose-900 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200', count: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200' },
  { top: 'border-t-indigo-500', header: 'bg-indigo-50 dark:bg-indigo-500/10', headerBorder: 'border-indigo-100 dark:border-indigo-500/20', dot: 'bg-indigo-500', title: 'text-indigo-900 dark:text-indigo-200', chip: 'border-indigo-200 bg-indigo-50/60 text-indigo-900 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200', count: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200' },
  { top: 'border-t-teal-500', header: 'bg-teal-50 dark:bg-teal-500/10', headerBorder: 'border-teal-100 dark:border-teal-500/20', dot: 'bg-teal-500', title: 'text-teal-900 dark:text-teal-200', chip: 'border-teal-200 bg-teal-50/60 text-teal-900 hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-200', count: 'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-200' },
  { top: 'border-t-orange-500', header: 'bg-orange-50 dark:bg-orange-500/10', headerBorder: 'border-orange-100 dark:border-orange-500/20', dot: 'bg-orange-500', title: 'text-orange-900 dark:text-orange-200', chip: 'border-orange-200 bg-orange-50/60 text-orange-900 hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200', count: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200' },
] as const

type SectionTone = (typeof SECTION_TONES)[number]

/** Couleur propre à chaque action, visible au repos (plus seulement au survol). */
const ACTION_TONES = {
  rename: 'text-sky-500 hover:text-sky-700 hover:bg-sky-50 dark:hover:bg-sky-500/15',
  move: 'text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-500/15',
  merge: 'text-violet-500 hover:text-violet-700 hover:bg-violet-50 dark:hover:bg-violet-500/15',
  delete: 'text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15',
} as const

function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`
}

function RenameDialog({ target, onClose }: { target: RenameTarget; onClose: () => void }) {
  const toast = useToast()
  const renameSection = useRenameSection()
  const renameOption = useRenameOption()
  const pending = renameSection.isPending || renameOption.isPending
  const [name, setName] = useState(target.item.name)
  const [error, setError] = useState<string | null>(null)

  const trimmed = name.trim()
  const unchanged = trimmed === target.item.name
  const similar = useMemo(
    () => (unchanged ? null : findSimilarLabel(trimmed, target.siblings, target.item.id)),
    [trimmed, unchanged, target],
  )
  const isExactDuplicate = !!similar && normalizeLabel(similar.name) === normalizeLabel(trimmed)
  const label = target.kind === 'section' ? 'la section' : 'l’option'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (trimmed.length < 2) { setError('Le nom doit contenir au moins 2 caractères.'); return }
    if (unchanged || isExactDuplicate) return
    try {
      const res = target.kind === 'section'
        ? await renameSection.mutateAsync({ id: target.item.id, name: trimmed })
        : await renameOption.mutateAsync({ id: target.item.id, name: trimmed })
      toast.success(
        'Nom corrigé',
        `« ${target.item.name} » s’appelle désormais « ${res.name} ».`,
      )
      onClose()
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 mx-4">
        <h2 className="text-lg font-semibold text-zinc-900">Renommer {label}</h2>
        {target.kind === 'option' && (
          <p className="text-xs text-zinc-500 mt-0.5">Section {target.sectionName}</p>
        )}
        <form onSubmit={handleSubmit} className="space-y-4 mt-5">
          <div>
            <label htmlFor="structure-rename" className="block text-xs font-medium text-zinc-500 mb-1">Nouveau nom</label>
            <input
              id="structure-rename"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              maxLength={80}
              className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>

          {similar && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-100">
              <AlertTriangle size={14} className="text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800">
                {isExactDuplicate
                  ? <>« {similar.name} » existe déjà. Choisissez un autre nom.</>
                  : <>Un nom proche existe déjà : « {similar.name} ». Vérifiez qu’il ne s’agit pas du même.</>}
              </p>
            </div>
          )}

          <div className="rounded-lg bg-zinc-50 border border-zinc-100 px-3 py-2 text-xs text-zinc-600 space-y-1">
            <p>
              <span className="font-medium text-zinc-800">
                {plural(target.item.classesCount, 'classe active', 'classes actives')} · {plural(target.item.studentsCount, 'élève', 'élèves')}
              </span>{' '}
              verront le nouveau nom immédiatement.
            </p>
            <p>Les bulletins et reçus déjà émis gardent l’ancien nom.</p>
            {target.kind === 'section' && (
              <p>Le cycle (maternelle, primaire, secondaire) ne change pas.</p>
            )}
          </div>

          {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-zinc-50">
              Annuler
            </button>
            <button
              type="submit"
              disabled={pending || unchanged || isExactDuplicate || trimmed.length < 2}
              className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 text-sm text-white font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              {pending ? 'Enregistrement…' : 'Renommer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

const selectCls = 'w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400'

function DialogShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 mx-4">
        <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
        {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
        {children}
      </div>
    </div>
  )
}

function DialogActions({ onClose, disabled, pending, label }: { onClose: () => void; disabled: boolean; pending: boolean; label: string }) {
  return (
    <div className="flex gap-2">
      <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-zinc-50">
        Annuler
      </button>
      <button type="submit" disabled={disabled || pending} className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 text-sm text-white font-medium hover:bg-emerald-700 disabled:opacity-50">
        {pending ? 'Enregistrement…' : label}
      </button>
    </div>
  )
}

/** Déplacer une option (ex. « Électricité ») vers une autre section (ex. « Humanités techniques »). */
function MoveOptionDialog({ option, fromSection, tree, onClose }: {
  option: StructureTreeOption
  fromSection: StructureTreeSection
  tree: StructureTreeSection[]
  onClose: () => void
}) {
  const toast = useToast()
  const move = useMoveOption()
  const targets = tree.filter((s) => s.id !== fromSection.id)
  const [sectionId, setSectionId] = useState<number | ''>('')
  const [error, setError] = useState<string | null>(null)
  const target = targets.find((s) => s.id === sectionId)
  const clash = target ? findSimilarLabel(option.name, target.options.map((o) => ({ id: o.id, name: o.name }))) : null
  const blocked = !!clash && normalizeLabel(clash.name) === normalizeLabel(option.name)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!target || blocked) return
    try {
      await move.mutateAsync({ id: option.id, sectionId: target.id })
      toast.success('Option déplacée', `« ${option.name} » fait maintenant partie de « ${target.name} ».`)
      onClose()
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  return (
    <DialogShell title={`Déplacer l’option « ${option.name} »`} subtitle={`Section actuelle : ${fromSection.name}`}>
      <form onSubmit={handleSubmit} className="space-y-4 mt-5">
        <div>
          <label htmlFor="move-option-section" className="block text-xs font-medium text-zinc-500 mb-1">Nouvelle section</label>
          <select id="move-option-section" value={sectionId} onChange={(e) => setSectionId(e.target.value ? Number(e.target.value) : '')} className={selectCls}>
            <option value="">Choisir une section…</option>
            {targets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        {blocked && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            « {target?.name} » a déjà une option « {clash?.name} ». Renommez l’une des deux d’abord.
          </p>
        )}
        <div className="rounded-lg bg-zinc-50 border border-zinc-100 px-3 py-2 text-xs text-zinc-600 space-y-1">
          <p>
            <span className="font-medium text-zinc-800">
              {plural(option.classesCount, 'classe active', 'classes actives')} · {plural(option.studentsCount, 'élève', 'élèves')}
            </span>{' '}
            suivront l’option dans la nouvelle section.
          </p>
          <p>Les frais définis pour cette option restent appliqués.</p>
        </div>
        {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <DialogActions onClose={onClose} disabled={!target || blocked} pending={move.isPending} label="Déplacer" />
      </form>
    </DialogShell>
  )
}

/** Changer la section et l'option d'une classe ; ses élèves suivent. */
function PlaceClassDialog({ cls, fromSection, fromOption, tree, onClose }: {
  cls: StructureTreeClass
  fromSection: StructureTreeSection
  fromOption: StructureTreeOption
  tree: StructureTreeSection[]
  onClose: () => void
}) {
  const toast = useToast()
  const place = usePlaceClass()
  const [sectionId, setSectionId] = useState<number>(fromSection.id)
  const [optionId, setOptionId] = useState<number | ''>(fromOption.id)
  const [error, setError] = useState<string | null>(null)
  const section = tree.find((s) => s.id === sectionId)
  const options = section?.options ?? []
  const option = options.find((o) => o.id === optionId)
  const unchanged = sectionId === fromSection.id && optionId === fromOption.id
  const clash = option?.classes.find((c) => c.id !== cls.id && normalizeLabel(c.name) === normalizeLabel(cls.name))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!section || !option || unchanged || clash) return
    try {
      await place.mutateAsync({ id: cls.id, sectionId: section.id, optionId: option.id })
      toast.success('Classe déplacée', `« ${cls.name} » est maintenant en ${section.name} · ${option.name}.`)
      onClose()
    } catch (err) {
      setError(getApiErrorMessage(err))
    }
  }

  return (
    <DialogShell title={`Section et option de « ${cls.name} »`} subtitle={`Actuellement : ${fromSection.name} · ${fromOption.name}`}>
      <form onSubmit={handleSubmit} className="space-y-4 mt-5">
        <div>
          <label htmlFor="place-class-section" className="block text-xs font-medium text-zinc-500 mb-1">Section</label>
          <select
            id="place-class-section"
            value={sectionId}
            onChange={(e) => {
              const next = tree.find((s) => s.id === Number(e.target.value))
              setSectionId(Number(e.target.value))
              setOptionId(next?.options.length === 1 ? next.options[0].id : '')
            }}
            className={selectCls}
          >
            {tree.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="place-class-option" className="block text-xs font-medium text-zinc-500 mb-1">Option</label>
          <select id="place-class-option" value={optionId} onChange={(e) => setOptionId(e.target.value ? Number(e.target.value) : '')} className={selectCls}>
            <option value="">Choisir une option…</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          {options.length === 0 && <p className="text-xs text-amber-700 mt-1">Cette section n’a aucune option.</p>}
        </div>
        {clash && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            Une classe « {clash.name} » existe déjà dans cette option.
          </p>
        )}
        <div className="rounded-lg bg-zinc-50 border border-zinc-100 px-3 py-2 text-xs text-zinc-600 space-y-1">
          <p>
            <span className="font-medium text-zinc-800">{plural(cls.studentsCount, 'élève', 'élèves')}</span>{' '}
            de la classe suivent automatiquement.
          </p>
          <p>Les nouveaux frais se calculent sur la grille de la nouvelle option ; les montants déjà facturés ne changent pas.</p>
        </div>
        {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <DialogActions onClose={onClose} disabled={!option || unchanged || !!clash} pending={place.isPending} label="Enregistrer" />
      </form>
    </DialogShell>
  )
}

function RenameButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn('p-1.5 rounded-lg transition-colors', ACTION_TONES.rename)}
    >
      <Pencil size={14} />
    </button>
  )
}

function IconButton({ label, onClick, tone, children }: {
  label: string
  onClick: () => void
  tone: keyof typeof ACTION_TONES
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn('p-1.5 rounded-lg transition-colors', ACTION_TONES[tone])}
    >
      {children}
    </button>
  )
}

export default function StructurePage() {
  const { data: tree = [], isLoading, error } = useStructureTree()
  const [target, setTarget] = useState<RenameTarget | null>(null)
  const [moving, setMoving] = useState<{ option: StructureTreeOption; section: StructureTreeSection } | null>(null)
  const [placing, setPlacing] = useState<{ cls: StructureTreeClass; option: StructureTreeOption; section: StructureTreeSection } | null>(null)
  const [cleanup, setCleanup] = useState<{ mode: 'delete' | 'merge'; target: StructureCleanupTarget } | null>(null)
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = normalizeLabel(query)
    if (!q) return tree
    return tree
      .map((s) => {
        if (normalizeLabel(s.name).includes(q)) return s
        const options = s.options.filter((o) =>
          normalizeLabel(o.name).includes(q) || o.classes.some((c) => normalizeLabel(c.name).includes(q)),
        )
        return options.length ? { ...s, options } : null
      })
      .filter((s): s is StructureTreeSection => s !== null)
  }, [tree, query])

  const sectionRefs = useMemo(() => tree.map((s) => ({ id: s.id, name: s.name })), [tree])
  const toneBySection = useMemo(
    () => new Map<number, SectionTone>(tree.map((s, i) => [s.id, SECTION_TONES[i % SECTION_TONES.length]])),
    [tree],
  )

  const sectionTarget = (section: StructureTreeSection): StructureCleanupTarget => ({
    kind: 'section',
    id: section.id,
    name: section.name,
    candidates: sectionRefs.filter((s) => s.id !== section.id),
  })
  const optionTarget = (option: StructureTreeOption, section: StructureTreeSection): StructureCleanupTarget => ({
    kind: 'option',
    id: option.id,
    name: option.name,
    sectionName: section.name,
    candidates: section.options.filter((o) => o.id !== option.id).map((o) => ({ id: o.id, name: o.name })),
  })

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 flex items-center gap-2">
            <FolderTree size={20} className="text-emerald-600" />
            Structure de l’école
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Sections, options et classes actives. Le crayon corrige un nom, les flèches déplacent une option ou une classe, la fusion réunit deux doublons.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher…"
            aria-label="Rechercher une section, option ou classe"
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>
      </div>

      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-zinc-500 py-10 justify-center">
          <Loader2 size={16} className="animate-spin" /> Chargement de la structure…
        </div>
      )}

      {error && (
        <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{getApiErrorMessage(error)}</p>
      )}

      {!isLoading && !error && filtered.length === 0 && (
        <p className="text-sm text-zinc-500 py-10 text-center">
          {query ? 'Aucun résultat.' : 'Aucune section pour le moment. Elles se créent depuis le formulaire d’inscription ou de classe.'}
        </p>
      )}

      <div className="space-y-4">
        {filtered.map((section) => {
          const tone = toneBySection.get(section.id) ?? SECTION_TONES[0]
          return (
          <section key={section.id} className={cn('bg-white rounded-2xl border border-zinc-200 border-t-4 shadow-sm overflow-hidden', tone.top)}>
            <header className={cn('flex items-center justify-between gap-3 px-4 py-3 border-b', tone.header, tone.headerBorder)}>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span aria-hidden="true" className={cn('h-2.5 w-2.5 rounded-full flex-shrink-0 mr-1', tone.dot)} />
                  <h2 className={cn('font-semibold truncate', tone.title)}>{section.name}</h2>
                  <RenameButton
                    label={`Renommer la section ${section.name}`}
                    onClick={() => setTarget({ kind: 'section', item: section, siblings: sectionRefs })}
                  />
                  {tree.length > 1 && (
                    <IconButton tone="merge" label={`Fusionner la section ${section.name} avec une autre`} onClick={() => setCleanup({ mode: 'merge', target: sectionTarget(section) })}>
                      <Merge size={14} />
                    </IconButton>
                  )}
                  <IconButton tone="delete" label={`Supprimer la section ${section.name}`} onClick={() => setCleanup({ mode: 'delete', target: sectionTarget(section) })}>
                    <Trash2 size={14} />
                  </IconButton>
                </div>
                <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                  <span className={cn('rounded-full px-2 py-0.5 font-medium', tone.count)}>{plural(section.classesCount, 'classe', 'classes')}</span>
                  <span className={cn('rounded-full px-2 py-0.5 font-medium', tone.count)}>{plural(section.studentsCount, 'élève', 'élèves')}</span>
                  {section.requiresOption && (
                    <span className="rounded-full px-2 py-0.5 font-medium bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">option obligatoire</span>
                  )}
                </p>
              </div>
            </header>

            {section.options.length === 0 ? (
              <p className="px-4 py-3 text-xs text-zinc-400">Aucune option.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {section.options.map((option) => (
                  <li key={option.id} className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0 mr-1', tone.dot)} />
                      <span className="text-sm font-medium text-zinc-800">{option.name}</span>
                      <RenameButton
                        label={`Renommer l’option ${option.name}`}
                        onClick={() => setTarget({
                          kind: 'option',
                          item: option,
                          sectionName: section.name,
                          siblings: section.options.map((o) => ({ id: o.id, name: o.name })),
                        })}
                      />
                      <button
                        type="button"
                        onClick={() => setMoving({ option, section })}
                        title="Déplacer vers une autre section"
                        aria-label={`Déplacer l’option ${option.name} vers une autre section`}
                        className={cn('p-1.5 rounded-lg transition-colors', ACTION_TONES.move)}
                      >
                        <ArrowRightLeft size={14} />
                      </button>
                      {section.options.length > 1 && (
                        <IconButton tone="merge" label={`Fusionner l’option ${option.name} avec une autre`} onClick={() => setCleanup({ mode: 'merge', target: optionTarget(option, section) })}>
                          <Merge size={14} />
                        </IconButton>
                      )}
                      <IconButton tone="delete" label={`Supprimer l’option ${option.name}`} onClick={() => setCleanup({ mode: 'delete', target: optionTarget(option, section) })}>
                        <Trash2 size={14} />
                      </IconButton>
                      <span className="text-xs text-zinc-500 ml-1">
                        {plural(option.classesCount, 'classe', 'classes')} · {plural(option.studentsCount, 'élève', 'élèves')}
                      </span>
                    </div>
                    {option.classes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {option.classes.map((c) => (
                          <span key={c.id} className={cn('inline-flex items-center rounded-lg border overflow-hidden', tone.chip)}>
                            <Link
                              href={`/admin/classes/${c.id}`}
                              title="Ouvrir la classe (renommer avec « Modifier »)"
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium transition-colors"
                            >
                              {c.name}
                              <span className={cn('rounded-full px-1.5 text-[11px] tabular-nums', tone.count)}>{c.studentsCount}</span>
                              {c.academicYear && <span className="font-normal opacity-60">· {c.academicYear}</span>}
                            </Link>
                            <button
                              type="button"
                              onClick={() => setPlacing({ cls: c, option, section })}
                              title="Changer la section / l’option"
                              aria-label={`Changer la section ou l’option de ${c.name}`}
                              className={cn('px-1.5 py-1 border-l border-black/10 dark:border-white/10 transition-colors', ACTION_TONES.move)}
                            >
                              <ArrowRightLeft size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          )
        })}
      </div>

      {target && <RenameDialog target={target} onClose={() => setTarget(null)} />}
      {moving && (
        <MoveOptionDialog option={moving.option} fromSection={moving.section} tree={tree} onClose={() => setMoving(null)} />
      )}
      {cleanup?.mode === 'delete' && (
        <DeleteStructureDialog
          key={`d-${cleanup.target.kind}-${cleanup.target.id}`}
          target={cleanup.target}
          onClose={() => setCleanup(null)}
          onMergeInstead={() => setCleanup({ mode: 'merge', target: cleanup.target })}
        />
      )}
      {cleanup?.mode === 'merge' && (
        <MergeStructureDialog
          key={`m-${cleanup.target.kind}-${cleanup.target.id}`}
          target={cleanup.target}
          onClose={() => setCleanup(null)}
        />
      )}
      {placing && (
        <PlaceClassDialog cls={placing.cls} fromSection={placing.section} fromOption={placing.option} tree={tree} onClose={() => setPlacing(null)} />
      )}
    </div>
  )
}
