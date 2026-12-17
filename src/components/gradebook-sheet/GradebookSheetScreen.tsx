'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, CloudOff, Download, FileUp, History, Loader2, Plus, Printer, Send } from 'lucide-react'
import { getApiErrorMessage } from '@/lib/api/client'
import { teacherGradesApi } from '@/lib/teacher/api/grades.api'
import { useAuth } from '@/providers/auth-provider'
import { StatusToast, useStatusToast } from '@/components/grading-schemes/StatusToast'
import { Skeleton } from '@/components/ui/skeleton'
import { gradebookSheetApi } from '@/lib/gradebook-sheet/api'
import { SHEET_TEXTS as T } from '@/lib/gradebook-sheet/texts'
import { useSheetSync } from '@/lib/gradebook-sheet/use-sheet-sync'
import {
  addColumn,
  conflictsOf,
  dropCell,
  enqueueCell,
  formatCell,
  formatNumber,
  knownVersion,
  rejectionOf,
  resolveConflict,
  sameValue,
  savedValue,
  type CellValue,
  type ColumnRef,
  type PendingColumn,
  type RejectedCell,
} from '@/lib/gradebook-sheet/sheet.utils'
import type { SheetSaveResult } from '@/types/gradebook-sheet'
import { SheetGrid, type CellView, type GridColumn, type GridRow, type MarkColumn } from './SheetGrid'
import { AddColumnDialog } from './AddColumnDialog'
import { ExcelImportDialog } from './ExcelImportDialog'
import { GradeHistoryDialog } from '@/components/grades/GradeHistoryDialog'
import { gradeHistoryApi } from '@/lib/grades/history.api'
import type { GradeHistoryQuery } from '@/types/grade-history'

function shortDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
}

function localToday(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const selectClass =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500'

/** Écran « Cahier de cotes » : choisir la page, recopier les notes, imprimer la fiche. */
export function GradebookSheetScreen() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { toast, notify } = useStatusToast()
  const [classId, setClassId] = useState<number | null>(null)
  const [subjectId, setSubjectId] = useState<number | null>(null)
  const [periodId, setPeriodId] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [importing, setImporting] = useState(false)
  /** Case sélectionnée : seule une épreuve déjà enregistrée a un historique. */
  const [focused, setFocused] = useState<GradeHistoryQuery | null>(null)
  const [historyOf, setHistoryOf] = useState<GradeHistoryQuery | null>(null)
  const queryOf = useCallback(
    (column: GridColumn, studentId: number): GradeHistoryQuery | null =>
      'evaluationId' in column.ref ? { evaluationId: column.ref.evaluationId, studentId } : null,
    [],
  )
  const onFocusCell = useCallback(
    (column: GridColumn, studentId: number) => setFocused(queryOf(column, studentId)),
    [queryOf],
  )
  const onHistory = useCallback(
    (column: GridColumn, studentId: number) => {
      const q = queryOf(column, studentId)
      if (q) setHistoryOf(q)
    },
    [queryOf],
  )

  const context = useQuery({ queryKey: ['teacher-grade-context'], queryFn: teacherGradesApi.context })
  const periods = useQuery({
    queryKey: ['gradebook-sheet', 'periods', classId],
    queryFn: () => gradebookSheetApi.periods(classId!),
    enabled: classId != null,
  })
  const page = classId && subjectId && periodId ? { classId, subjectId, gradingPeriodId: periodId } : null
  const sheetKey = ['gradebook-sheet', 'page', classId, subjectId, periodId]
  // Autre page : la case sélectionnée n'y existe plus.
  useEffect(() => setFocused(null), [classId, subjectId, periodId])
  const sheet = useQuery({
    queryKey: sheetKey,
    queryFn: () => gradebookSheetApi.sheet(page!),
    enabled: page != null,
  })

  const onSaved = useCallback(
    (result: SheetSaveResult) => {
      for (const c of result.columns) if (c.status === 'REJECTED') notify(`« ${c.clientRef} » : ${c.message ?? T.rejected}`, 'error')
      if (result.rejected > 0) notify(`${T.rejectedCount(result.rejected)}. ${T.rejectedHelp}`, 'error')
      void queryClient.invalidateQueries({ queryKey: ['gradebook-sheet', 'page'] })
    },
    [notify, queryClient],
  )
  const queuePage = page && user ? { userId: user.id, ...page } : null
  /** Période verrouillée mais écriture permise (dérogation) : chaque envoi porte ce motif. */
  const lockedOverride = !!sheet.data?.writable && !!sheet.data?.lockedOverride
  const [overrideReason, setOverrideReason] = useState('')
  useEffect(() => setOverrideReason(''), [classId, subjectId, periodId])
  const sync = useSheetSync(queuePage, onSaved, { required: lockedOverride, reason: overrideReason })
  const { queue, update } = sync

  const data = sheet.data
  const readOnly = !data?.writable

  const columns: GridColumn[] = useMemo(() => {
    if (!data) return []
    const known = new Set(data.evaluations.map((e) => e.clientRef).filter(Boolean))
    return [
      ...data.evaluations.map((e) => ({
        id: `e:${e.id}`,
        ref: { evaluationId: e.id } as ColumnRef,
        title: e.title,
        maxScore: e.maxScore,
        dateLabel: shortDate(e.evaluatedAt),
        pendingCreation: false,
      })),
      ...queue.columns
        .filter((c) => !known.has(c.clientRef))
        .map((c) => ({
          id: `c:${c.clientRef}`,
          ref: { clientRef: c.clientRef } as ColumnRef,
          title: c.title,
          maxScore: c.maxScore,
          dateLabel: shortDate(c.evaluatedAt),
          pendingCreation: true,
        })),
    ]
  }, [data, queue.columns])

  const rows: GridRow[] = useMemo(
    () =>
      (data?.students ?? []).map((s) => ({
        studentId: s.studentId,
        rollNumber: s.rollNumber,
        fullName: s.fullName,
        mark: s.periodMark ? { obtained: s.periodMark.obtained, excused: s.periodMark.excused } : null,
      })),
    [data],
  )

  // Une colonne créée lors d'un envoi dont la réponse s'est perdue : ses cases portent encore le clientRef.
  const refsOf = useCallback(
    (column: GridColumn): ColumnRef[] => {
      if ('clientRef' in column.ref) return [column.ref]
      const evaluation = data?.evaluations.find((e) => e.id === (column.ref as { evaluationId: number }).evaluationId)
      return evaluation?.clientRef ? [column.ref, { clientRef: evaluation.clientRef }] : [column.ref]
    },
    [data],
  )

  const syncState = sync.state
  const inFlight = sync.inFlight
  const cellView = useCallback(
    (column: GridColumn, studentId: number): CellView => {
      const refs = refsOf(column)
      const ids = new Set(refs.map((r) => ('evaluationId' in r ? `e:${r.evaluationId}` : `c:${r.clientRef}`)))
      const pending = queue.cells.find(
        (c) => c.studentId === studentId && ids.has('evaluationId' in c.column ? `e:${c.column.evaluationId}` : `c:${c.column.clientRef}`),
      )
      if (pending) {
        const waiting = inFlight.has(pending.key) || syncState === 'offline'
        return { value: pending.value, state: waiting ? 'waiting' : 'draft', message: waiting ? T.stateWaiting : T.stateDraft }
      }
      const rejected = refs.map((r) => rejectionOf(queue, r, studentId)).find(Boolean)
      if (rejected) {
        return rejected.code === 'CONFLICT'
          ? { value: rejected.value, state: 'conflict', message: rejected.message }
          : { value: rejected.value, state: 'error', message: rejected.message }
      }
      const saved = data && 'evaluationId' in column.ref ? savedValue(data, studentId, column.ref.evaluationId) : null
      return { value: saved, state: 'saved', message: null }
    },
    [queue, data, refsOf, inFlight, syncState],
  )

  const onCommit = useCallback(
    (column: GridColumn, studentId: number, value: CellValue | null) => {
      const saved = data && 'evaluationId' in column.ref ? savedValue(data, studentId, column.ref.evaluationId) : null
      update((q) => {
        if (value === null || sameValue(value, saved)) {
          // Revenue à la note enregistrée (ou vidée : le serveur ne supprime pas une note) : rien à envoyer.
          return refsOf(column).reduce((acc, r) => dropCell(acc, r, studentId), q)
        }
        return enqueueCell(q, column.ref, studentId, value, knownVersion(q, data, column.ref, studentId))
      })
    },
    [data, update, refsOf],
  )

  const conflicts = conflictsOf(queue)
  function keep(conflict: RejectedCell, choice: 'mine' | 'server') {
    update((q) => resolveConflict(q, conflict, choice))
  }
  const describe = (conflict: RejectedCell) => {
    const row = rows.find((r) => r.studentId === conflict.studentId)
    const col = columns.find((c) => JSON.stringify(c.ref) === JSON.stringify(conflict.column))
    return `${row ? `${row.rollNumber}. ${row.fullName}` : ''} — ${col?.title ?? ''}`
  }

  function onAddColumn(column: PendingColumn) {
    update((q) => addColumn(q, column))
    setAdding(false)
  }

  async function print() {
    if (!page) return
    setPrinting(true)
    try {
      const blob = await gradebookSheetApi.printPdf(page)
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener')
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
    } finally {
      setPrinting(false)
    }
  }

  async function downloadTemplate() {
    if (!page) return
    setDownloading(true)
    try {
      const { blob, fileName } = await gradebookSheetApi.template(page)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName ?? 'cahier-de-cotes.xlsx'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      notify(getApiErrorMessage(err), 'error')
    } finally {
      setDownloading(false)
    }
  }

  function onImported(saved: number) {
    notify(T.importDone(saved))
    void queryClient.invalidateQueries({ queryKey: ['gradebook-sheet', 'page'] })
  }

  const pendingCount = queue.cells.length
  const maximum = data?.periodMaximum
  const markColumn: MarkColumn =
    maximum?.defined && maximum.maximum != null ? { max: maximum.maximum } : null
  const maximumText = !maximum
    ? null
    : !maximum.defined
      ? T.maximumMissing
      : maximum.maximum == null
        ? T.noExam
        : T.maximum(formatNumber(maximum.maximum))

  return (
    <div className="space-y-4">
      <StatusToast toast={toast} />
      <div>
        <h1 className="text-xl font-semibold text-zinc-900">{T.title}</h1>
        <p className="text-sm text-zinc-600">{T.subtitle}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm text-zinc-700">
          {T.classLabel}
          <select
            className={selectClass}
            value={classId ?? ''}
            onChange={(e) => {
              setClassId(e.target.value ? Number(e.target.value) : null)
              setPeriodId(null)
            }}
          >
            <option value="">{T.choose}</option>
            {(context.data?.classes ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-zinc-700">
          {T.subjectLabel}
          <select
            className={selectClass}
            value={subjectId ?? ''}
            onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{T.choose}</option>
            {(context.data?.subjects ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-zinc-700">
          {T.periodLabel}
          <select
            className={selectClass}
            value={periodId ?? ''}
            disabled={!periods.data}
            onChange={(e) => setPeriodId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{T.choose}</option>
            {(periods.data?.periods ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.divisionLabel} — {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {(context.error || periods.error) && (
        <p className="text-sm text-red-600">{getApiErrorMessage(context.error ?? periods.error)}</p>
      )}

      {!page && <p className="text-sm text-zinc-500">{T.chooseAll}</p>}

      {page && sheet.isLoading && <Skeleton className="h-64 w-full rounded-xl" />}
      {page && sheet.error && <p className="text-sm text-red-600">{getApiErrorMessage(sheet.error)}</p>}

      {data && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={readOnly}
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> {T.addColumn}
            </button>
            <button
              type="button"
              onClick={print}
              disabled={printing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
            >
              {printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} {T.print}
            </button>
            <button
              type="button"
              onClick={() => void downloadTemplate()}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
            >
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{' '}
              {T.excelTemplate}
            </button>
            <button
              type="button"
              onClick={() => setImporting(true)}
              disabled={readOnly}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
            >
              <FileUp className="h-4 w-4" /> {T.excelImport}
            </button>
            <button
              type="button"
              onClick={() => focused && setHistoryOf(focused)}
              disabled={!focused}
              title={focused ? undefined : T.historyHelp}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
            >
              <History className="h-4 w-4" /> {T.history}
            </button>
            {maximumText && <span className="text-sm text-zinc-600">{maximumText}</span>}
            <span className="ml-auto text-xs text-zinc-500">{T.keysHelp}</span>
          </div>

          <SyncBar
            state={sync.state}
            error={sync.error}
            pending={pendingCount + queue.columns.length}
            pendingCells={pendingCount}
            rejected={queue.rejected.length}
            storageOk={sync.storageOk}
            onSend={() => void sync.flush()}
          />

          <Legend />

          {conflicts.length > 0 && (
            <div className="rounded-lg border border-violet-300 bg-violet-50 p-3 space-y-2">
              <p className="text-sm font-medium text-violet-900">{T.conflictsTitle(conflicts.length)}</p>
              <ul className="space-y-1.5">
                {conflicts.map((c) => (
                  <li key={c.key} className="flex flex-wrap items-center gap-2 text-sm text-violet-900">
                    <span className="min-w-[14rem]">{describe(c)}</span>
                    <button
                      type="button"
                      onClick={() => keep(c, 'mine')}
                      className="rounded-md border border-violet-400 bg-white px-2 py-0.5 text-xs hover:bg-violet-100"
                    >
                      {T.keepMine(formatCell(c.value))}
                    </button>
                    <button
                      type="button"
                      onClick={() => keep(c, 'server')}
                      className="rounded-md border border-violet-400 bg-white px-2 py-0.5 text-xs hover:bg-violet-100"
                    >
                      {T.keepServer(formatCell(c.current ?? null))}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {readOnly && <p className="text-sm text-amber-700">{T.locked}</p>}
          {lockedOverride && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-semibold">{T.overrideTitle}</p>
              <p className="mt-1 text-xs">{T.overrideHelp}</p>
              <label className="mt-2 block text-xs font-medium">
                {T.overrideLabel}
                <input
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  onBlur={() => void sync.flush()}
                  maxLength={500}
                  placeholder={T.overridePlaceholder}
                  className="mt-1 w-full rounded-md border border-amber-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
                />
              </label>
              {sync.waitingReason && pendingCount + queue.columns.length > 0 && (
                <p className="mt-1 text-xs font-semibold">{T.overrideWaiting}</p>
              )}
            </div>
          )}
          {rows.length === 0 ? (
            <p className="text-sm text-zinc-500">{T.noStudents}</p>
          ) : (
            <SheetGrid
              columns={columns}
              rows={rows}
              readOnly={readOnly}
              cellView={cellView}
              onCommit={onCommit}
              markColumn={markColumn}
              onFocusCell={onFocusCell}
              onHistory={onHistory}
            />
          )}
        </>
      )}

      {adding && data && (
        <AddColumnDialog
          periodKind={data.gradingPeriod.kind}
          suggestedTitle={`${T.types[data.gradingPeriod.kind === 'EXAM' ? 'EXAMEN' : 'INTERRO']} ${columns.length + 1}`}
          today={localToday()}
          onAdd={onAddColumn}
          onClose={() => setAdding(false)}
        />
      )}

      {historyOf && (
        <GradeHistoryDialog
          query={historyOf}
          studentLabel={(() => {
            const row = rows.find((r) => r.studentId === historyOf.studentId)
            return row ? `${row.rollNumber}. ${row.fullName}` : ''
          })()}
          load={gradeHistoryApi.teacher}
          onClose={() => setHistoryOf(null)}
        />
      )}

      {importing && page && (
        <ExcelImportDialog
          page={page}
          pendingLocal={pendingCount + queue.columns.length}
          readOnly={readOnly}
          overrideReason={overrideReason}
          onImported={onImported}
          onClose={() => setImporting(false)}
        />
      )}
    </div>
  )
}

function SyncBar(props: {
  state: 'idle' | 'sending' | 'offline' | 'error'
  error: string | null
  pending: number
  pendingCells: number
  rejected: number
  storageOk: boolean
  onSend: () => void
}) {
  const { state, error, pending, pendingCells, rejected, storageOk, onSend } = props
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm">
      {state === 'sending' && (
        <span className="inline-flex items-center gap-1.5 text-sky-700">
          <Loader2 className="h-4 w-4 animate-spin" /> {T.sending}
        </span>
      )}
      {state === 'offline' && (
        <span className="inline-flex items-center gap-1.5 text-amber-800">
          <CloudOff className="h-4 w-4" /> {T.offline}
        </span>
      )}
      {state === 'error' && error && (
        <span className="inline-flex items-center gap-1.5 text-red-700">
          <AlertTriangle className="h-4 w-4" /> {error}
        </span>
      )}
      {pending > 0 ? (
        <span className="text-amber-800">{T.pending(pendingCells)}</span>
      ) : (
        state === 'idle' && (
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> {T.allSaved}
          </span>
        )
      )}
      {rejected > 0 && <span className="text-red-700">{T.rejectedCount(rejected)}</span>}
      {!storageOk && <span className="text-red-700">{T.storageFull}</span>}
      {pending > 0 && state !== 'sending' && (
        <button
          type="button"
          onClick={onSend}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs hover:bg-zinc-100"
        >
          <Send className="h-3.5 w-3.5" /> {T.send}
        </button>
      )}
    </div>
  )
}

function Legend() {
  const item = (cls: string, label: string) => (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded-sm border ${cls}`} /> {label}
    </span>
  )
  return (
    <div className="flex flex-wrap gap-4 text-xs text-zinc-600">
      {item('bg-sky-50 border-sky-300', T.legendDraft)}
      {item('bg-amber-50 border-amber-300', T.legendWaiting)}
      {item('bg-white border-zinc-300', T.legendSaved)}
      {item('bg-red-50 border-red-400', T.legendError)}
      {item('bg-violet-50 border-violet-400', T.legendConflict)}
    </div>
  )
}
