'use client'

import { AlertTriangle, Loader2, Lock, Mail, MessageCircle, MessageSquareText, Smartphone } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  CHANNELS,
  buildRows,
  cellState,
  channelSummary,
  lockLabel,
  masterCells,
  type CellState,
} from '@/lib/messaging-switches/grid-model'
import type { MessagingChannelCode, SwitchCell, SwitchGrid } from '@/lib/messaging-switches/types'

export const CHANNEL_ICONS: Record<MessagingChannelCode, React.ElementType> = {
  SMS: MessageSquareText,
  WHATSAPP: MessageCircle,
  PUSH: Smartphone,
  EMAIL: Mail,
}

export type MatrixAccent = 'indigo' | 'emerald'

const ACCENT = {
  indigo: { on: 'bg-indigo-600', soft: 'bg-indigo-200', ring: 'focus-visible:ring-indigo-500/40', chip: 'bg-indigo-50 text-indigo-600 ring-indigo-100' },
  emerald: { on: 'bg-emerald-600', soft: 'bg-emerald-200', ring: 'focus-visible:ring-emerald-500/40', chip: 'bg-emerald-50 text-emerald-600 ring-emerald-100' },
} as const

const SHORT_LOCK: Record<NonNullable<SwitchCell['lockedBy']>, string> = {
  PLATFORM: 'Plateforme',
  SCHOOL_LIMIT: 'Limite école',
  NOT_ADJUSTABLE: 'Plateforme seule',
}

export const cellKey = (c: Pick<SwitchCell, 'channel' | 'purpose'>) => `${c.channel}:${c.purpose}`

function stateHint(state: CellState, cell: SwitchCell): string {
  switch (state) {
    case 'on':
      return 'Envoi actif'
    case 'off':
      return 'Coupé à ce niveau'
    case 'inherited-off':
      return cell.purpose === 'ALL' ? 'Coupé à un niveau supérieur' : 'Allumé ici, mais coupé par l’interrupteur général du canal'
    case 'locked':
      return lockLabel(cell.lockedBy) ?? 'Verrouillé'
  }
}

/** Interrupteur unitaire : pastille accessible (role="switch") avec infobulle. */
function CellSwitch({
  cell,
  accent,
  readOnly,
  pending,
  onToggle,
  label,
}: {
  cell: SwitchCell
  accent: MatrixAccent
  readOnly?: boolean
  pending?: boolean
  onToggle?: (cell: SwitchCell) => void
  label: string
}) {
  const state = cellState(cell)
  const a = ACCENT[accent]
  const hint = stateHint(state, cell)

  if (state === 'locked') {
    return (
      <span className="group relative inline-flex flex-col items-center gap-1" tabIndex={0} aria-label={`${label} : ${hint}`}>
        <span
          className="flex h-6 w-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-400 ring-1 ring-inset ring-zinc-200"
          style={{ backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 4px, rgba(0,0,0,0.035) 4px 8px)' }}
        >
          <Lock className="h-3 w-3" aria-hidden />
        </span>
        <span className="text-[10px] font-medium leading-none text-zinc-400">{SHORT_LOCK[cell.lockedBy!]}</span>
        <Tooltip>{hint}</Tooltip>
      </span>
    )
  }

  const checked = cell.enabled
  const dimmed = state === 'inherited-off'
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={`${label} : ${hint}`}
        disabled={readOnly || pending}
        onClick={() => onToggle?.(cell)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200',
          'focus-visible:outline-none focus-visible:ring-4',
          a.ring,
          checked ? (dimmed ? a.soft : a.on) : 'bg-zinc-200',
          dimmed && 'outline-dashed outline-1 outline-offset-[-1px] outline-zinc-400',
          readOnly ? 'cursor-default opacity-80' : 'cursor-pointer hover:brightness-95',
          pending && 'cursor-wait',
        )}
      >
        <span
          className={cn(
            'flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200',
            checked ? 'translate-x-[22px]' : 'translate-x-0.5',
          )}
        >
          {pending && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" aria-hidden />}
        </span>
      </button>
      <Tooltip>{hint}</Tooltip>
    </span>
  )
}

function Tooltip({ children }: { children: React.ReactNode }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-max max-w-[220px] -translate-x-1/2 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-center text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 group-focus:opacity-100"
    >
      {children}
    </span>
  )
}

export function SwitchMatrix({
  grid,
  accent = 'indigo',
  readOnly,
  hideNotAdjustable,
  pendingKeys,
  onToggle,
}: {
  grid: SwitchGrid
  accent?: MatrixAccent
  readOnly?: boolean
  hideNotAdjustable?: boolean
  pendingKeys?: ReadonlySet<string>
  onToggle?: (cell: SwitchCell) => void
}) {
  const groups = buildRows(grid, { hideNotAdjustable })
  const summary = channelSummary(grid)
  const masters = masterCells(grid)
  const a = ACCENT[accent]

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-[44%] border-b border-zinc-200 bg-white px-5 py-4 text-left align-bottom">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Type de message</span>
            </th>
            {CHANNELS.map((ch) => {
              const Icon = CHANNEL_ICONS[ch.code]
              const s = summary.find((x) => x.channel === ch.code)!
              return (
                <th key={ch.code} scope="col" className="border-b border-zinc-200 bg-white px-3 py-4 text-center align-bottom">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl ring-1', s.master ? a.chip : 'bg-zinc-100 text-zinc-400 ring-zinc-200')}>
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="text-[13px] font-semibold text-zinc-900">{ch.label}</span>
                    <span className={cn('rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums', s.master ? 'bg-zinc-100 text-zinc-600' : 'bg-rose-50 text-rose-600')}>
                      {s.master ? `${s.active}/${s.total} actifs` : 'Canal coupé'}
                    </span>
                  </div>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          <tr className="bg-zinc-50/80">
            <th scope="row" className="sticky left-0 z-10 border-b border-zinc-200 bg-zinc-50 px-5 py-3.5 text-left">
              <p className="text-[13px] font-semibold text-zinc-900">Interrupteur général</p>
              <p className="text-xs font-normal text-zinc-500">Coupe le canal entier, tous types confondus</p>
            </th>
            {masters.map((cell) => (
              <td key={cell.channel} className="border-b border-zinc-200 px-3 py-3.5 text-center">
                <CellSwitch
                  cell={cell}
                  accent={accent}
                  readOnly={readOnly}
                  pending={pendingKeys?.has(cellKey(cell))}
                  onToggle={onToggle}
                  label={`${CHANNELS.find((c) => c.code === cell.channel)!.label} — tout le canal`}
                />
              </td>
            ))}
          </tr>

          {groups.map((group) => (
            <GroupRows key={group.title} title={group.title}>
              {group.rows.map((row) => (
                <tr key={row.purpose} className="group/row transition-colors hover:bg-zinc-50/70">
                  <th scope="row" className="sticky left-0 z-10 border-b border-zinc-100 bg-white px-5 py-3 text-left font-normal group-hover/row:bg-zinc-50">
                    <span className="text-[13px] font-medium text-zinc-800">{row.label}</span>
                    {row.warning && (
                      <span className="mt-1 flex w-fit items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200/70">
                        <AlertTriangle className="h-3 w-3" aria-hidden />
                        {row.warning}
                      </span>
                    )}
                  </th>
                  {row.cells.map((cell) => (
                    <td key={cell.channel} className="border-b border-zinc-100 px-3 py-3 text-center">
                      <CellSwitch
                        cell={cell}
                        accent={accent}
                        readOnly={readOnly}
                        pending={pendingKeys?.has(cellKey(cell))}
                        onToggle={onToggle}
                        label={`${row.label} — ${CHANNELS.find((c) => c.code === cell.channel)!.label}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </GroupRows>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function GroupRows({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <tr>
        <th colSpan={5} scope="colgroup" className="sticky left-0 border-b border-zinc-100 bg-white px-5 pb-2 pt-5 text-left">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{title}</span>
        </th>
      </tr>
      {children}
    </>
  )
}

/** Légende des états, à placer sous la grille. */
export function SwitchLegend({ accent = 'indigo' }: { accent?: MatrixAccent }) {
  const a = ACCENT[accent]
  const item = (swatch: React.ReactNode, text: string) => (
    <span className="inline-flex items-center gap-2">
      {swatch}
      {text}
    </span>
  )
  const pill = (cls: string, knobRight: boolean, extra?: string) => (
    <span className={cn('relative inline-flex h-3.5 w-6 items-center rounded-full', cls, extra)}>
      <span className={cn('h-2.5 w-2.5 rounded-full bg-white shadow', knobRight ? 'translate-x-[12px]' : 'translate-x-0.5')} />
    </span>
  )
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-500">
      {item(pill(a.on, true), 'Envoi actif')}
      {item(pill('bg-zinc-200', false), 'Coupé à ce niveau')}
      {item(pill(a.soft, true, 'outline-dashed outline-1 outline-offset-[-1px] outline-zinc-400'), 'Coupé par l’interrupteur général')}
      {item(
        <span className="flex h-3.5 w-6 items-center justify-center rounded-full bg-zinc-100 text-zinc-400 ring-1 ring-inset ring-zinc-200">
          <Lock className="h-2.5 w-2.5" />
        </span>,
        'Verrouillé par un niveau supérieur',
      )}
    </div>
  )
}
