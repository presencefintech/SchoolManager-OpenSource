'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import { CLASS_FILTER_PARAM } from '@/lib/admin/student-categories/unpriced'
import { Check, Loader2, Pencil, Search, Table2, X } from 'lucide-react'
import { useClassFeeMatrix, useSetClassFeePrices } from '@/lib/hooks/admin/fee-creation'
import { formatMoney } from '@/lib/finance/currency'
import {
  classTotals,
  draftFromRow,
  feeKindLabel,
  pricesFromDraft,
  type PriceDraft,
} from '@/lib/finance/class-fee-matrix'
import { getApiErrorMessage } from '@/lib/api/client'
import { useToast } from '@/providers/toast-provider'
import type { ClassFeeMatrixRow } from '@/types/finance'
import { cn } from '@/lib/utils'
import {
  FINANCE_CARD, FINANCE_INPUT, FINANCE_THEAD_ROW, FINANCE_ROW,
  FinanceEmptyState, FinanceSectionHeader, FinanceTableSkeleton,
} from './finance-ui'

const INPUT =
  'w-24 rounded-lg border border-zinc-200 px-2 py-1 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-400'

const money = (n: number | null, currency: string) =>
  n == null ? 'variable' : formatMoney(n, currency === 'CDF' ? 'CDF' : 'USD')

function rowKey(row: ClassFeeMatrixRow): string {
  return `${row.feeKey}|${row.scope.type}|${row.scope.id ?? ''}`
}

function dueLabel(row: ClassFeeMatrixRow): string {
  if (!row.firstDueDate) return 'sans échéance'
  const fmt = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return row.firstDueDate === row.lastDueDate || !row.lastDueDate
    ? fmt(row.firstDueDate)
    : `${fmt(row.firstDueDate)} → ${fmt(row.lastDueDate)}`
}

/**
 * Récapitulatif des frais par classe : ce que paie un élève Ancien, Nouveau… pour chaque frais
 * (« Créer un frais »), avec le total de l'année, et modification des prix d'une classe.
 */
export function ClassFeeMatrixPanel({ sessionId, sessionLabel }: { sessionId: number; sessionLabel?: string }) {
  const toast = useToast()
  const { data, isLoading, isError, error } = useClassFeeMatrix(sessionId)
  const save = useSetClassFeePrices()
  const [view, setView] = useState<'detail' | 'totaux'>('detail')
  const [search, setSearch] = useState('')
  // Lien « corriger le tarif » (?classe=6e A) : grille ouverte filtrée sur la classe.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(CLASS_FILTER_PARAM)
    if (fromUrl) setSearch(fromUrl)
  }, [])
  const [feeFilter, setFeeFilter] = useState('')
  const [editing, setEditing] = useState<{ key: string; draft: PriceDraft; error: string | null } | null>(null)

  const rows = useMemo(() => data?.rows ?? [], [data])
  const columns = rows[0]?.prices ?? []
  const feeNames = useMemo(() => [...new Set(rows.map((r) => r.feeName))].sort(), [rows])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (!feeFilter || r.feeName === feeFilter) &&
        (!q || r.scope.label.toLowerCase().includes(q) || (r.scope.sectionName ?? '').toLowerCase().includes(q)),
    )
  }, [rows, search, feeFilter])
  const totals = useMemo(() => classTotals(filtered, data?.categories ?? []), [filtered, data])

  async function submit(row: ClassFeeMatrixRow) {
    if (!editing || row.scope.id == null) return
    const parsed = pricesFromDraft(row, editing.draft)
    if ('error' in parsed) {
      setEditing({ ...editing, error: parsed.error })
      return
    }
    try {
      const res = await save.mutateAsync({
        academicYearId: sessionId,
        feeKey: row.feeKey,
        classId: row.scope.id,
        prices: parsed.prices,
      })
      toast.success(
        `${row.feeName} · ${row.scope.label} enregistré`,
        `${res.updatedLines} échéance(s) modifiée(s) · ${res.recalculatedStudents} élève(s) recalculé(s)` +
          (res.failed.length ? ` · ${res.failed.length} en échec` : ''),
      )
      setEditing(null)
    } catch (err) {
      setEditing({ ...editing, error: getApiErrorMessage(err) })
    }
  }

  return (
    <section className={cn(FINANCE_CARD, 'overflow-hidden')}>
      <FinanceSectionHeader
        icon={Table2}
        tone="emerald"
        title="Frais par classe"
        subtitle={
          <>
            Ce que paie un élève de chaque catégorie, frais par frais
            {sessionLabel ? ` — ${sessionLabel}` : ''}. Montant par échéance, total de l’année en dessous.
          </>
        }
        action={
          <div className="flex rounded-xl bg-zinc-100 p-1 text-xs" role="group" aria-label="Affichage">
            {([
              ['detail', 'Détail par frais'],
              ['totaux', 'Total de l’année par classe'],
            ] as const).map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={cn(
                  'rounded-lg px-3 py-1.5 font-medium transition-colors',
                  view === v ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />
      <div className="flex flex-wrap gap-2 border-b border-zinc-100 bg-zinc-50/40 px-5 py-3">
        <div className="relative min-w-48 flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une classe ou une section…"
            aria-label="Rechercher une classe"
            className={cn(FINANCE_INPUT, 'w-full pl-9')}
          />
        </div>
        {view === 'detail' && feeNames.length > 1 && (
          <select
            value={feeFilter}
            onChange={(e) => setFeeFilter(e.target.value)}
            aria-label="Filtrer par frais"
            className={FINANCE_INPUT}
          >
            <option value="">Tous les frais</option>
            {feeNames.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        )}
      </div>

      {isLoading ? (
        <FinanceTableSkeleton rows={4} />
      ) : isError ? (
        <p className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-100">{getApiErrorMessage(error)}</p>
      ) : rows.length === 0 ? (
        <FinanceEmptyState
          icon={Table2}
          message="Aucun frais créé avec « Créer un frais » pour cette année"
          hint="Les barèmes classiques sont dans l’onglet « Catalogue & barèmes »."
        />
      ) : view === 'totaux' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={cn(FINANCE_THEAD_ROW, 'text-[11px] uppercase tracking-wide text-zinc-500')}>
                <th className="px-5 py-3 text-left font-semibold">Classe</th>
                <th className="px-3 py-3 text-left font-semibold">Frais</th>
                {columns.map((c) => (
                  <th key={c.categoryId} className="px-3 py-3 text-right font-semibold">Total {c.name}</th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {totals.map((t) => (
                <tr key={`${t.label}-${t.classId ?? ''}`} className={FINANCE_ROW}>
                  <td className="px-5 py-3">
                    <span className="font-medium text-zinc-800">{t.label}</span>
                    {t.sectionName && <span className="ml-2 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">{t.sectionName}</span>}
                  </td>
                  <td className="px-3 py-3 text-xs text-zinc-500">{t.fees} frais</td>
                  {columns.map((c) => (
                    <td key={c.categoryId} className="px-3 py-3 text-right font-semibold text-zinc-900">
                      {money(t.totals[c.categoryId] ?? 0, rows[0]?.currency ?? 'USD')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={cn(FINANCE_THEAD_ROW, 'text-[11px] uppercase tracking-wide text-zinc-500')}>
                <th className="px-5 py-3 text-left font-semibold">Classe</th>
                <th className="px-3 py-3 text-left font-semibold">Frais</th>
                <th className="px-3 py-3 text-left font-semibold">Échéances</th>
                {columns.map((c) => (
                  <th key={c.categoryId} className="px-3 py-3 text-right font-semibold">{c.name}</th>
                ))}
                <th className="w-20 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const key = rowKey(row)
                const isEditing = editing?.key === key
                return (
                  <Fragment key={key}>
                    <tr className={cn(FINANCE_ROW, isEditing && 'border-0 bg-emerald-50/50 hover:bg-emerald-50/50')}>
                      <td className="px-5 py-3">
                        <span className="font-medium text-zinc-800">{row.scope.label}</span>
                        {row.scope.sectionName && (
                          <span className="ml-2 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">{row.scope.sectionName}</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-zinc-700">{row.feeName}</td>
                      <td className="px-3 py-3 text-xs text-zinc-500">
                        {feeKindLabel(row)}
                        <span className="block text-[11px] text-zinc-400">{dueLabel(row)}</span>
                      </td>
                      {row.prices.map((p) => (
                        <td key={p.categoryId} className="px-3 py-3 text-right tabular-nums">
                          {isEditing ? (
                            <input
                              value={editing.draft[p.categoryId] ?? ''}
                              onChange={(e) =>
                                setEditing({ ...editing, draft: { ...editing.draft, [p.categoryId]: e.target.value }, error: null })
                              }
                              inputMode="decimal"
                              placeholder={p.isStandard ? 'Obligatoire' : `= ${row.prices[0]?.name ?? 'Standard'}`}
                              aria-label={`Prix ${p.name}`}
                              className={INPUT}
                            />
                          ) : (
                            <>
                              <span className={cn('font-semibold', p.ownPrice ? 'text-zinc-900' : 'text-zinc-400')}>
                                {money(p.amountPerLine, row.currency)}
                              </span>
                              {!p.ownPrice && <span className="block text-[10px] text-zinc-400">= {row.prices[0]?.name}</span>}
                              {row.lineCount > 1 && (
                                <span className="block text-[11px] text-zinc-400">{money(p.yearTotal, row.currency)} / an</span>
                              )}
                            </>
                          )}
                        </td>
                      ))}
                      <td className="px-3 py-3 text-right">
                        {isEditing ? (
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => void submit(row)}
                              disabled={save.isPending}
                              aria-label="Enregistrer"
                              className="rounded-lg bg-emerald-600 p-1.5 text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {save.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                            </button>
                            <button type="button" onClick={() => setEditing(null)} aria-label="Annuler" className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:bg-zinc-50">
                              <X size={14} />
                            </button>
                          </div>
                        ) : row.editable ? (
                          <button
                            type="button"
                            onClick={() => setEditing({ key, draft: draftFromRow(row), error: null })}
                            aria-label={`Modifier ${row.feeName} — ${row.scope.label}`}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <Pencil size={14} />
                          </button>
                        ) : (
                          <span className="text-[11px] text-zinc-400" title="Prix posé sur toute l’école, une section ou une option">—</span>
                        )}
                      </td>
                    </tr>
                    {isEditing && (
                      <tr className="border-b border-emerald-100 bg-emerald-50/50">
                        <td colSpan={4 + columns.length} className="px-5 pb-3 text-[11px] text-zinc-500">
                          Prix par échéance{row.lineCount > 1 ? ` (appliqué aux ${row.lineCount} échéances)` : ''}. Case vide = paie le prix{' '}
                          {row.prices[0]?.name}. Les élèves inscrits dans la classe sont recalculés.
                          {editing.error && <span className="ml-2 font-medium text-red-600">{editing.error}</span>}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={4 + columns.length} className="px-5 py-10 text-center text-sm text-zinc-400">Aucune classe ne correspond à la recherche.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
