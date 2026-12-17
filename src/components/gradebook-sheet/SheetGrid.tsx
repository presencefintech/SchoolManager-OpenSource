'use client'

import { memo, useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'
import { SHEET_TEXTS as T } from '@/lib/gradebook-sheet/texts'
import {
  formatCell,
  formatNumber,
  nextPosition,
  parseCellInput,
  type CellValue,
  type ColumnRef,
  type Position,
} from '@/lib/gradebook-sheet/sheet.utils'

export type GridColumn = {
  id: string
  ref: ColumnRef
  title: string
  maxScore: number
  dateLabel: string
  pendingCreation: boolean
}

export type GridRow = {
  studentId: number
  rollNumber: number
  fullName: string
  /** Chiffre du bulletin calculé par le serveur (notes enregistrées seulement). */
  mark?: { obtained: number | null; excused: boolean } | null
}

/** Colonne « Bulletin » : maximum de la période ; absente si le maximum n'est pas défini. */
export type MarkColumn = { max: number } | null

/**
 * État d'une case :
 * - saved : synchronisée (aucune marque) ;
 * - draft : brouillon local, gardé dans le navigateur, pas encore parti ;
 * - waiting : en attente de synchro (envoi en cours, ou réseau absent) ;
 * - error : refusée par le serveur (raison au survol) ;
 * - conflict : modifiée ailleurs entre-temps, à trancher.
 */
export type CellState = 'saved' | 'draft' | 'waiting' | 'error' | 'conflict'

export type CellView = { value: CellValue | null; state: CellState; message: string | null }

type Move = 'down' | 'up' | 'left' | 'right'

type Props = {
  columns: GridColumn[]
  rows: GridRow[]
  readOnly: boolean
  cellView: (column: GridColumn, studentId: number) => CellView
  onCommit: (column: GridColumn, studentId: number, value: CellValue | null) => void
  markColumn?: MarkColumn
  /** Case sélectionnée (pour l'historique). */
  onFocusCell?: (column: GridColumn, studentId: number) => void
  /** Alt+H dans une case : ouvrir son historique. */
  onHistory?: (column: GridColumn, studentId: number) => void
}

/** Hauteur fixe d'une ligne : permet de ne dessiner que les lignes visibles. */
const ROW_HEIGHT = 34
/** Lignes dessinées en plus au-dessus et au-dessous de la zone visible. */
const OVERSCAN = 12

const STATE_CLASS: Record<CellState, string> = {
  saved: '',
  draft: 'bg-sky-50 text-sky-900',
  waiting: 'bg-amber-50 text-amber-900',
  error: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-400',
  conflict: 'bg-violet-50 text-violet-800 ring-1 ring-inset ring-violet-400',
}

type CellProps = {
  row: number
  col: number
  maxScore: number
  view: CellView
  readOnly: boolean
  label: string
  register: (row: number, col: number, el: HTMLInputElement | null) => void
  onCommit: (row: number, col: number, value: CellValue | null) => void
  onMove: (from: Position, move: Move) => void
  onFocusCell: (row: number, col: number) => void
  onHistory: (row: number, col: number) => void
}

/** Une case du cahier : la note tapée est lue au départ de la case (Entrée, Tab, flèche, clic ailleurs). */
const SheetCellInput = memo(function SheetCellInput({
  row,
  col,
  maxScore,
  view,
  readOnly,
  label,
  register,
  onCommit,
  onMove,
  onFocusCell,
  onHistory,
}: CellProps) {
  const shown = formatCell(view.value)
  const [text, setText] = useState(shown)
  const [error, setError] = useState<string | null>(null)
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) {
      setText(shown)
      setError(null)
    }
  }, [shown])

  const commit = useCallback(
    (raw: string): boolean => {
      const parsed = parseCellInput(raw, maxScore)
      if (!parsed.ok) {
        setError(parsed.error)
        return false
      }
      setError(null)
      if (raw !== shown) onCommit(row, col, parsed.value)
      return true
    },
    [maxScore, onCommit, row, col, shown],
  )

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.altKey && e.key.toLowerCase() === 'h') {
      e.preventDefault()
      onHistory(row, col)
      return
    }
    let move: Move | null = null
    if (e.key === 'Enter' || e.key === 'ArrowDown') move = 'down'
    else if (e.key === 'Tab') move = e.shiftKey ? 'up' : 'down'
    else if (e.key === 'ArrowUp') move = 'up'
    else if (e.key === 'ArrowLeft') move = 'left'
    else if (e.key === 'ArrowRight') move = 'right'
    if (!move) return
    e.preventDefault()
    if (readOnly || commit(text)) onMove({ row, col }, move)
  }

  function onChange(next: string) {
    setText(next)
    setError(null)
    // A ou D seuls : enregistrés tout de suite, on passe à l'élève suivant.
    const upper = next.trim().toUpperCase()
    if ((upper === T.absentKey || upper === T.dispensedKey) && commit(next)) onMove({ row, col }, 'down')
  }

  const message = error ?? view.message ?? undefined
  return (
    <input
      ref={(el) => register(row, col, el)}
      value={text}
      readOnly={readOnly}
      inputMode="decimal"
      autoComplete="off"
      aria-label={label}
      aria-invalid={!!error || view.state === 'error' || view.state === 'conflict'}
      title={message}
      onFocus={(e) => {
        focused.current = true
        e.currentTarget.select()
        onFocusCell(row, col)
      }}
      onBlur={() => {
        focused.current = false
        if (!readOnly) commit(text)
      }}
      onKeyDown={onKeyDown}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'w-full h-[33px] px-1 text-center text-sm tabular-nums bg-transparent outline-none',
        'focus:bg-white focus:ring-2 focus:ring-inset focus:ring-sky-500',
        STATE_CLASS[view.state],
        error && STATE_CLASS.error,
        readOnly && 'text-zinc-500',
      )}
    />
  )
}, sameCellProps)

/** Une case ne se redessine que si son contenu change. */
function sameCellProps(a: CellProps, b: CellProps): boolean {
  return (
    a.row === b.row &&
    a.col === b.col &&
    a.maxScore === b.maxScore &&
    a.readOnly === b.readOnly &&
    a.label === b.label &&
    a.register === b.register &&
    a.onCommit === b.onCommit &&
    a.onMove === b.onMove &&
    a.onFocusCell === b.onFocusCell &&
    a.onHistory === b.onHistory &&
    a.view.state === b.view.state &&
    a.view.message === b.view.message &&
    a.view.value?.score === b.view.value?.score &&
    a.view.value?.status === b.view.value?.status
  )
}

/**
 * Grille miroir du cahier papier : élèves au numéro d'ordre fixe en lignes, épreuves en colonnes.
 * Seules les lignes visibles sont dessinées : 200 élèves restent fluides.
 */
export function SheetGrid({
  columns,
  rows,
  readOnly,
  cellView,
  onCommit,
  markColumn = null,
  onFocusCell,
  onHistory,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const inputs = useRef(new Map<string, HTMLInputElement>())
  const pendingFocus = useRef<Position | null>(null)
  const [range, setRange] = useState({ first: 0, last: Math.min(rows.length, 40) })

  const measure = useCallback(() => {
    const el = scroller.current
    if (!el) return
    const first = Math.max(0, Math.floor(el.scrollTop / ROW_HEIGHT) - OVERSCAN)
    const visible = Math.ceil(el.clientHeight / ROW_HEIGHT)
    const last = Math.min(rows.length, Math.floor(el.scrollTop / ROW_HEIGHT) + visible + OVERSCAN)
    setRange((r) => (r.first === first && r.last === last ? r : { first, last }))
  }, [rows.length])

  useEffect(() => {
    measure()
  }, [measure])

  const register = useCallback((row: number, col: number, el: HTMLInputElement | null) => {
    const k = `${row}:${col}`
    if (el) {
      inputs.current.set(k, el)
      const want = pendingFocus.current
      if (want && want.row === row && want.col === col) {
        pendingFocus.current = null
        el.focus()
      }
    } else {
      inputs.current.delete(k)
    }
  }, [])

  const onMove = useCallback(
    (from: Position, move: Move) => {
      const to = nextPosition(from, move, rows.length, columns.length)
      const target = inputs.current.get(`${to.row}:${to.col}`)
      const el = scroller.current
      if (el) {
        // Garde la ligne cible visible sous l'en-tête figé.
        const top = to.row * ROW_HEIGHT
        const header = 56
        if (top < el.scrollTop) el.scrollTop = top
        else if (top + ROW_HEIGHT > el.scrollTop + el.clientHeight - header) {
          el.scrollTop = top + ROW_HEIGHT - el.clientHeight + header
        }
      }
      if (target) target.focus()
      else {
        pendingFocus.current = to
        measure()
      }
    },
    [rows.length, columns.length, measure],
  )

  const commitAt = useCallback(
    (row: number, col: number, value: CellValue | null) => onCommit(columns[col], rows[row].studentId, value),
    [columns, rows, onCommit],
  )

  const focusAt = useCallback(
    (row: number, col: number) => onFocusCell?.(columns[col], rows[row].studentId),
    [columns, rows, onFocusCell],
  )
  const historyAt = useCallback(
    (row: number, col: number) => onHistory?.(columns[col], rows[row].studentId),
    [columns, rows, onHistory],
  )

  const visibleRows = rows.slice(range.first, range.last)
  const span = columns.length + 2 + (markColumn ? 1 : 0)
  return (
    <div ref={scroller} onScroll={measure} className="overflow-auto max-h-[70vh] rounded-xl border border-zinc-200 bg-white">
      <table className="border-collapse text-sm">
        <thead className="sticky top-0 z-20 bg-zinc-50">
          <tr>
            <th className="sticky left-0 z-30 bg-zinc-50 w-12 px-2 py-2 border-b border-r border-zinc-200 text-xs font-semibold text-zinc-600">
              {T.number}
            </th>
            <th className="sticky left-12 z-30 bg-zinc-50 min-w-[14rem] px-3 py-2 border-b border-r border-zinc-200 text-left text-xs font-semibold text-zinc-600">
              {T.student}
            </th>
            {columns.map((c) => (
              <th key={c.id} className="min-w-[5.5rem] px-1 py-1.5 border-b border-r border-zinc-200 align-bottom">
                <div className="text-xs font-semibold text-zinc-800 truncate max-w-[7rem] mx-auto" title={c.title}>
                  {c.title}
                </div>
                <div className="text-[11px] text-zinc-500 tabular-nums">
                  /{formatNumber(c.maxScore)} · {c.dateLabel}
                </div>
                {c.pendingCreation && <div className="text-[10px] font-medium text-sky-700">{T.pendingColumn}</div>}
              </th>
            ))}
            {markColumn && (
              <th
                title={T.bulletinMarkHelp}
                className="min-w-[5rem] px-1 py-1.5 border-b border-l-2 border-zinc-300 bg-zinc-100 align-bottom"
              >
                <div className="text-xs font-semibold text-zinc-800">{T.bulletinMark}</div>
                <div className="text-[11px] text-zinc-500 tabular-nums">/{formatNumber(markColumn.max)}</div>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {range.first > 0 && (
            <tr aria-hidden style={{ height: range.first * ROW_HEIGHT }}>
              <td colSpan={span} />
            </tr>
          )}
          {visibleRows.map((r, i) => {
            const rowIndex = range.first + i
            return (
              <tr
                key={r.studentId}
                style={{ height: ROW_HEIGHT }}
                className={cn((rowIndex + 1) % 5 === 0 && 'border-b-2 border-zinc-300')}
              >
                <td className="sticky left-0 z-10 bg-white px-2 border-b border-r border-zinc-200 text-center tabular-nums font-semibold text-zinc-700">
                  {r.rollNumber}
                </td>
                <td className="sticky left-12 z-10 bg-white px-3 border-b border-r border-zinc-200 whitespace-nowrap text-zinc-900">
                  {r.fullName}
                </td>
                {columns.map((c, colIndex) => (
                  <td key={c.id} className="p-0 border-b border-r border-zinc-200">
                    <SheetCellInput
                      row={rowIndex}
                      col={colIndex}
                      maxScore={c.maxScore}
                      view={cellView(c, r.studentId)}
                      readOnly={readOnly}
                      label={`${r.rollNumber} ${r.fullName} — ${c.title}`}
                      register={register}
                      onCommit={commitAt}
                      onMove={onMove}
                      onFocusCell={focusAt}
                      onHistory={historyAt}
                    />
                  </td>
                ))}
                {markColumn && (
                  <td className="px-2 border-b border-l-2 border-zinc-300 bg-zinc-50 text-center tabular-nums font-semibold text-zinc-800">
                    {r.mark?.obtained != null ? formatNumber(r.mark.obtained) : r.mark?.excused ? T.bulletinExcused : ''}
                  </td>
                )}
              </tr>
            )
          })}
          {range.last < rows.length && (
            <tr aria-hidden style={{ height: (rows.length - range.last) * ROW_HEIGHT }}>
              <td colSpan={span} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
