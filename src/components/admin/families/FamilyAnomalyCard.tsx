'use client'

import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import {
  CARD_HINT,
  SEVERITY_OF,
  cardTitle,
  formatPhone,
  type FamilyAnomaly,
  type Severity,
} from '@/lib/admin/families/family-anomalies'
import { cn } from '@/lib/utils'

export const SEVERITY_STYLE: Record<Severity, { border: string; dot: string; text: string; soft: string }> = {
  blocking: {
    border: 'border-l-red-500',
    dot: 'bg-red-500',
    text: 'text-red-700 dark:text-red-400',
    soft: 'bg-red-50 text-red-700 ring-red-100 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-900',
  },
  review: {
    border: 'border-l-amber-500',
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
    soft: 'bg-amber-50 text-amber-800 ring-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900',
  },
  info: {
    border: 'border-l-slate-400',
    dot: 'bg-slate-400',
    text: 'text-slate-600 dark:text-slate-400',
    soft: 'bg-slate-50 text-slate-700 ring-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800',
  },
}

type Props = { anomaly: FamilyAnomaly; onDismiss: (a: FamilyAnomaly) => void }

export function FamilyAnomalyCard({ anomaly, onDismiss }: Props) {
  const style = SEVERITY_STYLE[SEVERITY_OF[anomaly.code]]
  const dismissed = anomaly.dismissed

  return (
    <article
      className={cn(
        'rounded-2xl border border-line border-l-4 bg-surface p-4 shadow-sm transition-shadow hover:shadow-md',
        style.border,
        dismissed && 'opacity-70',
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">{cardTitle(anomaly)}</h3>
          <p className="mt-0.5 text-xs text-muted">{CARD_HINT[anomaly.code]}</p>
        </div>
        {dismissed ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-[11px] font-medium text-muted ring-1 ring-line">
            <CheckCircle2 size={12} /> Écarté : {dismissed.reason}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onDismiss(anomaly)}
            className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            C’est normal…
          </button>
        )}
      </div>

      {anomaly.students.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {anomaly.students.map((s) => (
            <li key={s.id}>
              <Link
                href={`/admin/students/${s.id}`}
                className="inline-flex items-center gap-1 rounded-lg bg-canvas px-2.5 py-1 text-xs font-semibold text-brand ring-1 ring-line transition-colors hover:bg-brand/10"
              >
                {s.name}
                {s.className && <span className="font-normal text-muted">· {s.className}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {anomaly.parents.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Parent{anomaly.parents.length > 1 ? 's' : ''} :{' '}
          {anomaly.parents.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ', '}
              <span className="font-medium text-ink">{p.name}</span> {formatPhone(p.phone)}
            </span>
          ))}
        </p>
      )}
    </article>
  )
}
