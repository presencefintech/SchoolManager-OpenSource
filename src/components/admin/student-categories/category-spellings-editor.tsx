'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, Check, FileSpreadsheet, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  MAX_ABBREVIATION_LENGTH,
  MAX_ALIASES,
  describeAbbreviationIssue,
  findAbbreviationIssues,
  normalizeAbbreviation,
  normalizeAliases,
  parseAliasInput,
  recognizedSpellings,
  type MatchableCategory,
} from '@/lib/admin/student-categories/abbreviations'

export type SpellingsDraft = { name: string; abbreviation: string | null; aliases: string[] }

/**
 * Nom, abréviation et équivalences d'une catégorie, avec aperçu de ce que l'import reconnaîtra
 * et refus immédiat des écritures déjà prises par une autre catégorie de l'école.
 */
export function CategorySpellingsEditor({
  category,
  categories,
  saving,
  onSave,
  onCancel,
}: {
  category: MatchableCategory
  categories: readonly MatchableCategory[]
  saving: boolean
  onSave: (draft: SpellingsDraft) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(category.name)
  const [abbreviation, setAbbreviation] = useState(category.abbreviation ?? '')
  const [aliasText, setAliasText] = useState((category.aliases ?? []).join('\n'))

  const draft = useMemo<SpellingsDraft>(
    () => ({
      name: name.trim().replace(/\s+/g, ' '),
      abbreviation: normalizeAbbreviation(abbreviation),
      aliases: normalizeAliases(parseAliasInput(aliasText)),
    }),
    [name, abbreviation, aliasText],
  )
  const rawAliasCount = parseAliasInput(aliasText).length
  const issues = useMemo(
    () => findAbbreviationIssues(categories, category.id, { abbreviation: draft.abbreviation, aliases: draft.aliases }),
    [categories, category.id, draft],
  )
  const nameClash = useMemo(() => {
    if (!draft.name) return null
    return findAbbreviationIssues(categories, category.id, { abbreviation: draft.name, aliases: [] })[0] ?? null
  }, [categories, category.id, draft.name])

  const unchanged =
    draft.name === category.name &&
    draft.abbreviation === (category.abbreviation ?? null) &&
    JSON.stringify(draft.aliases) === JSON.stringify(category.aliases ?? [])
  const blocked = !draft.name || issues.length > 0 || nameClash != null
  const preview = recognizedSpellings({ ...category, ...draft })

  return (
    <form
      className="w-full space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!blocked && !unchanged && !saving) onSave(draft)
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <label className="text-xs font-semibold text-zinc-700">
          Nom
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            disabled={saving}
            className="mt-1 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-normal"
            autoFocus
          />
        </label>
        <label className="text-xs font-semibold text-zinc-700">
          Abréviation
          <input
            value={abbreviation}
            onChange={(e) => setAbbreviation(e.target.value)}
            onBlur={() => setAbbreviation(normalizeAbbreviation(abbreviation) ?? '')}
            maxLength={MAX_ABBREVIATION_LENGTH}
            disabled={saving}
            placeholder="ex. A.E.E"
            className="mt-1 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-mono text-sm font-normal"
          />
        </label>
      </div>
      <label className="block text-xs font-semibold text-zinc-700">
        Autres écritures du fichier d’import <span className="font-normal text-zinc-500">(une par ligne, {MAX_ALIASES} au plus)</span>
        <textarea
          value={aliasText}
          onChange={(e) => setAliasText(e.target.value)}
          rows={3}
          disabled={saving}
          placeholder={'ex.\nEnfant d’enseignant\nEnf. enseignant'}
          className="mt-1 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-normal"
        />
        {rawAliasCount > draft.aliases.length && (
          <span className="mt-1 block font-normal text-zinc-500">
            {rawAliasCount - draft.aliases.length} doublon(s) retiré(s) : accents, casse et ponctuation ne comptent pas.
          </span>
        )}
      </label>

      <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs">
        <p className="flex items-center gap-1.5 font-semibold text-zinc-700">
          <FileSpreadsheet size={13} /> Dans la colonne « Catégorie » du fichier, ces valeurs donneront « {draft.name || '…'} » :
        </p>
        <p className="mt-1 flex flex-wrap gap-1">
          {preview.map((v) => (
            <span key={v} className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-emerald-800 ring-1 ring-emerald-100">
              {v}
            </span>
          ))}
        </p>
        <p className="mt-1 text-zinc-500">Les accents, la casse, les points et les espaces sont ignorés (« A.E.E » = « aee »).</p>
      </div>

      {(issues.length > 0 || nameClash) && (
        <ul className="space-y-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
          {nameClash && <li className="flex gap-1.5"><AlertTriangle size={13} className="mt-px shrink-0" /> Nom : {describeAbbreviationIssue(nameClash)}</li>}
          {issues.map((i, n) => (
            <li key={n} className="flex gap-1.5">
              <AlertTriangle size={13} className="mt-px shrink-0" /> {describeAbbreviationIssue(i)}
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 disabled:opacity-40"
        >
          <X size={13} /> Annuler
        </button>
        <button
          type="submit"
          disabled={blocked || unchanged || saving}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700',
            'disabled:cursor-not-allowed disabled:opacity-40',
          )}
        >
          {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Enregistrer
        </button>
      </div>
    </form>
  )
}
