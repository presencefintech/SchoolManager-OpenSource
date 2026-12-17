'use client'

import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, RefreshCw, X } from 'lucide-react'
import { getApiErrorMessage } from '@/lib/api/client'
import { gradebookSheetApi } from '@/lib/gradebook-sheet/api'
import { SHEET_TEXTS as T } from '@/lib/gradebook-sheet/texts'
import { formatCell } from '@/lib/gradebook-sheet/sheet.utils'
import { correctionList as toList, isInvalidCorrection as correctionError } from '@/lib/gradebook-sheet/import.utils'
import { downloadBlob } from '@/components/teacher/ui'
import { isOverrideReasonValid } from '@/lib/grades/locked-override'
import { cn } from '@/lib/utils'
import {
  CORRECTABLE_ISSUES,
  type SheetImportReport,
  type SheetSaveResult,
} from '@/types/gradebook-sheet'

type Page = { classId: number; subjectId: number; gradingPeriodId: number }

type Props = {
  page: Page
  /** Notes saisies à l'écran pas encore envoyées : l'import attend qu'elles partent. */
  pendingLocal: number
  readOnly: boolean
  /** Motif de la dérogation tapé dans le bandeau du cahier (exigé si l'import se fait en dérogation). */
  overrideReason: string
  onImported: (saved: number) => void
  onClose: () => void
}

/** Lignes affichées par tableau : au-delà, le fichier annoté donne la liste complète. */
const SHOWN = 200

/**
 * Import du cahier depuis le modèle Excel : contrôle d'abord (rien n'est écrit), puis validation
 * explicite. Les cases de note fausses se corrigent ici (correction guidée) ou dans le fichier
 * annoté (cases en rouge, feuille « Erreurs »). Le serveur refait le contrôle à la validation et
 * n'écrit rien s'il reste une erreur.
 */
export function ExcelImportDialog({ page, pendingLocal, readOnly, overrideReason, onImported, onClose }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [report, setReport] = useState<SheetImportReport | null>(null)
  const [writable, setWritable] = useState(true)
  const [lockedOverride, setLockedOverride] = useState(false)
  const [busy, setBusy] = useState<'checking' | 'rechecking' | 'saving' | 'report' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [result, setResult] = useState<SheetSaveResult | null>(null)
  const [corrections, setCorrections] = useState<Record<string, string>>({})
  /** Corrections prises en compte par le dernier contrôle (pour savoir s'il faut recontrôler). */
  const [checked, setChecked] = useState<string>('{}')

  const blocked = pendingLocal > 0 || readOnly
  const dirty = JSON.stringify(corrections) !== checked
  const invalidCorrections = useMemo(
    () => Object.values(corrections).filter(correctionError).length,
    [corrections],
  )

  async function check(f: File) {
    setFile(f)
    setReport(null)
    setResult(null)
    setError(null)
    setNotice(null)
    setCorrections({})
    setChecked('{}')
    setBusy('checking')
    try {
      const preview = await gradebookSheetApi.previewImport(page, f)
      setReport(preview.report)
      setWritable(preview.writable)
      setLockedOverride(!!preview.lockedOverride)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function recheck() {
    if (!file) return
    setBusy('rechecking')
    setError(null)
    setNotice(null)
    const sent = { ...corrections }
    try {
      const preview = await gradebookSheetApi.previewImport(page, file, toList(sent))
      setReport(preview.report)
      setWritable(preview.writable)
      setLockedOverride(!!preview.lockedOverride)
      setChecked(JSON.stringify(sent))
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function downloadReport() {
    if (!file) return
    setBusy('report')
    setError(null)
    try {
      const { blob, fileName } = await gradebookSheetApi.importReport(page, file, toList(corrections))
      downloadBlob(blob, fileName ?? 'cahier-cotes-a-corriger.xlsx')
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function confirm() {
    if (!file) return
    setBusy('saving')
    setError(null)
    try {
      const out = await gradebookSheetApi.commitImport(
        page,
        file,
        toList(corrections),
        lockedOverride ? overrideReason : null,
      )
      setReport(out.report)
      if (!out.committed) {
        setNotice(T.importChangedMeanwhile)
        return
      }
      setResult(out.result)
      onImported(out.result.saved)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const s = report?.summary
  const correctedCount = Object.keys(corrections).length
  const reasonMissing = lockedOverride && !isOverrideReasonValid(overrideReason)
  const canConfirm =
    !!report &&
    report.ok &&
    writable &&
    !reasonMissing &&
    !blocked &&
    !result &&
    !dirty &&
    (s!.toWrite > 0 || s!.newColumns > 0)
  const refused = result?.cells.filter((c) => c.status === 'REJECTED') ?? []
  const hasCorrectable = report?.issues.some((i) => CORRECTABLE_ISSUES.has(i.code)) ?? false

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="excel-import-title"
        className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between border-b border-zinc-200 p-4">
          <div>
            <h2 id="excel-import-title" className="text-lg font-semibold text-zinc-900">
              {T.importTitle}
            </h2>
            <p className="mt-1 text-sm text-zinc-600">{T.importHelp}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={T.close} className="rounded p-1 text-zinc-500 hover:bg-zinc-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          {pendingLocal > 0 && <p className="text-sm text-amber-800">{T.importPendingFirst}</p>}
          {(readOnly || !writable) && <p className="text-sm text-amber-800">{T.importLocked}</p>}
          {writable && reasonMissing && <p className="text-sm font-medium text-amber-800">{T.importReasonMissing}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={input}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void check(f)
              }}
            />
            <button
              type="button"
              disabled={busy !== null || blocked}
              onClick={() => input.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" /> {T.importChoose}
            </button>
            {file && <span className="text-sm text-zinc-600">{file.name}</span>}
            {busy === 'checking' && (
              <span className="inline-flex items-center gap-1 text-sm text-zinc-600">
                <Loader2 className="h-4 w-4 animate-spin" /> {T.importChecking}
              </span>
            )}
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          {notice && <p className="text-sm text-amber-800">{notice}</p>}

          {report && s && (
            <>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-700">
                <li className="font-medium text-zinc-900">{T.importSummaryWrite(s.toWrite)}</li>
                {s.newColumns > 0 && <li>{T.importSummaryNewColumns(s.newColumns)}</li>}
                <li>{T.importSummaryUnchanged(s.unchanged)}</li>
                {s.emptyKept > 0 && <li>{T.importSummaryEmpty(s.emptyKept)}</li>}
                {correctedCount > 0 && <li className="text-sky-800">{T.importCorrectionsCount(correctedCount)}</li>}
              </ul>

              {report.issues.length > 0 ? (
                <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-red-800">
                      <AlertTriangle className="h-4 w-4" /> {T.importErrors(report.issues.length)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {hasCorrectable && (
                        <button
                          type="button"
                          onClick={() => void recheck()}
                          disabled={busy !== null || !dirty || invalidCorrections > 0}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-red-800 ring-1 ring-red-300 hover:bg-red-100 disabled:opacity-50"
                        >
                          {busy === 'rechecking' ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          {busy === 'rechecking' ? T.importRechecking : T.importRecheck}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void downloadReport()}
                        disabled={busy !== null}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-red-800 ring-1 ring-red-300 hover:bg-red-100 disabled:opacity-50"
                      >
                        {busy === 'report' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        {busy === 'report' ? T.importDownloadingReport : T.importDownloadReport}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-red-800">{T.importErrorsHelp}</p>
                  <table className="w-full text-left text-xs">
                    <thead className="text-red-900">
                      <tr>
                        <th className="py-1 pr-2">{T.importCell}</th>
                        <th className="py-1 pr-2">{T.importStudent}</th>
                        <th className="py-1 pr-2">{T.importColumn}</th>
                        <th className="py-1 pr-2">{T.importValue}</th>
                        <th className="py-1 pr-2">{T.importProblem}</th>
                        <th className="py-1">{T.importCorrection}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.issues.slice(0, SHOWN).map((i, n) => {
                        const correctable = CORRECTABLE_ISSUES.has(i.code)
                        const value = corrections[i.cell] ?? ''
                        const bad = correctionError(value)
                        return (
                          <tr key={`${i.cell}-${n}`} className="border-t border-red-200 align-top">
                            <td className="py-1 pr-2 font-mono">{i.cell}</td>
                            <td className="py-1 pr-2">
                              {i.rollNumber != null ? `${i.rollNumber}. ` : ''}
                              {i.studentName ?? ''}
                            </td>
                            <td className="py-1 pr-2">{i.column ?? ''}</td>
                            <td className="py-1 pr-2">{i.value ?? ''}</td>
                            <td className="py-1 pr-2">{i.message}</td>
                            <td className="py-1">
                              {correctable ? (
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={value}
                                  disabled={busy !== null || blocked || !!result}
                                  placeholder={T.importCorrectionHint}
                                  aria-label={`${T.importCorrection} ${i.cell}`}
                                  aria-invalid={bad}
                                  onChange={(e) => setCorrections((prev) => ({ ...prev, [i.cell]: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && dirty && invalidCorrections === 0) void recheck()
                                  }}
                                  className={cn(
                                    'w-24 rounded border px-1.5 py-0.5 text-xs tabular-nums',
                                    bad ? 'border-red-500 bg-red-50' : 'border-zinc-300 bg-white',
                                  )}
                                />
                              ) : (
                                <span className="text-zinc-500">{T.importOnlyInFile}</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  {report.issues.length > SHOWN && (
                    <p className="text-xs text-red-800">{T.importMore(report.issues.length - SHOWN)}</p>
                  )}
                </div>
              ) : s.toWrite === 0 && s.newColumns === 0 ? (
                <p className="text-sm text-zinc-600">{T.importNoChange}</p>
              ) : null}

              {dirty && <p className="text-sm text-amber-800">{T.importCorrectionsDirty}</p>}

              {report.changes.length > 0 && (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-900">{T.importChanges}</p>
                  <table className="w-full text-left text-xs">
                    <thead className="text-zinc-600">
                      <tr>
                        <th className="py-1 pr-2">{T.importStudent}</th>
                        <th className="py-1 pr-2">{T.importColumn}</th>
                        <th className="py-1 pr-2">{T.importFrom}</th>
                        <th className="py-1">{T.importTo}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.changes.slice(0, SHOWN).map((c) => (
                        <tr key={c.cell} className="border-t border-zinc-100">
                          <td className="py-1 pr-2">
                            {c.rollNumber}. {c.studentName}
                          </td>
                          <td className="py-1 pr-2">{c.column}</td>
                          <td className="py-1 pr-2 text-zinc-500">{c.from ? formatCell(c.from) : '—'}</td>
                          <td className={cn('py-1 font-medium', corrections[c.cell] != null && 'text-sky-800')}>
                            {formatCell(c.to)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {report.changes.length > SHOWN && (
                    <p className="text-xs text-zinc-500">{T.importMore(report.changes.length - SHOWN)}</p>
                  )}
                </div>
              )}
            </>
          )}

          {result && (
            <div className="space-y-1 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <p className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4" /> {T.importDone(result.saved)}
              </p>
              {refused.length > 0 && (
                <>
                  <p className="text-red-700">{T.importPartial(refused.length)}</p>
                  <ul className="list-disc pl-5 text-xs text-red-700">
                    {refused.slice(0, SHOWN).map((c) => (
                      <li key={c.key}>
                        {c.key.split('-').pop()} — {c.message}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-zinc-200 p-4">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100">
            {T.close}
          </button>
          {!result && (
            <button
              type="button"
              disabled={!canConfirm || busy !== null}
              onClick={() => void confirm()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {busy === 'saving' && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy === 'saving'
                ? T.importSaving
                : s && s.toWrite === 0 && s.newColumns > 0
                  ? T.importConfirmColumnsOnly
                  : T.importConfirm(s?.toWrite ?? 0)}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
