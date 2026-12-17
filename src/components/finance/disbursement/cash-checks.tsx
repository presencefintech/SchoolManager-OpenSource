'use client'

import { useState } from 'react'
import { CheckCircle2, ClipboardCheck, Gavel, Loader2, Scale } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/api/client'
import { canDecideCashCheck, formatAmount, validateCashCount, varianceLabel } from '@/lib/finance/disbursements/disbursement.utils'
import { useAuth } from '@/providers/auth-provider'
import type { CashCheckDecision, CashCheckDTO } from '@/lib/finance/disbursements/types'
import { useDecideCashCheck, useOpenSessionsForCheck, useRecordCashCheck } from '@/lib/hooks/use-disbursements'
import { Sheet } from './disbursement-actions'
import { DD_BTN_PRIMARY, DD_CARD, DD_INPUT, DD_LABEL, Notice, SectionTitle, fmtDate } from './ui'

export const DECISION_LABELS: Record<CashCheckDecision, { label: string; hint: string }> = {
  JUSTIFIED: { label: 'Erreur expliquée', hint: 'Sans faute du caissier (erreur de rendu, oubli d’enregistrement…).' },
  CASHIER_LIABLE: { label: 'À la charge du caissier', hint: 'Le caissier doit compenser l’écart.' },
  OTHER: { label: 'Autre décision', hint: 'Précisez dans le motif.' },
}

/** Comptage physique d'une caisse ouverte : le système calcule le théorique et l'écart. */
export function CashCheckRecorder({ onRecorded }: { onRecorded?: (c: CashCheckDTO) => void }) {
  const sessions = useOpenSessionsForCheck()
  const record = useRecordCashCheck()
  const [sessionId, setSessionId] = useState<number | null>(null)
  const [usd, setUsd] = useState('')
  const [cdf, setCdf] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CashCheckDTO | null>(null)

  async function save() {
    setError(null)
    if (!sessionId) return setError('Choisissez la caisse contrôlée.')
    const count = validateCashCount(usd, cdf)
    if (!count.ok) return setError(count.error)
    try {
      const c = await record.mutateAsync({ cashSessionId: sessionId, countedUsd: count.usd, countedCdf: count.cdf, note: note.trim() || null })
      setResult(c)
      setUsd('')
      setCdf('')
      setNote('')
      onRecorded?.(c)
    } catch (e) {
      setError(getApiErrorMessage(e))
    }
  }

  return (
    <section className={cn(DD_CARD, 'p-5 sm:p-6')}>
      <SectionTitle title="Contrôler une caisse maintenant" hint="Comptez l’argent physiquement présent. Le système calcule ce qu’il devrait y avoir. Aucune opération n’est modifiée." />
      <div className="space-y-4">
        <div>
          <p className={DD_LABEL}>Caisse ouverte</p>
          {sessions.isLoading ? (
            <div className="h-11 animate-pulse rounded-xl bg-zinc-100" />
          ) : (sessions.data ?? []).length === 0 ? (
            <Notice tone="zinc">Aucune caisse ouverte en ce moment.</Notice>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {(sessions.data ?? []).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSessionId(s.id)}
                  aria-pressed={sessionId === s.id}
                  className={cn(
                    'rounded-xl border px-3.5 py-3 text-left transition',
                    sessionId === s.id ? 'border-emerald-500 bg-emerald-50/60 ring-4 ring-emerald-500/10' : 'border-zinc-200 hover:bg-zinc-50',
                  )}
                >
                  <span className="block text-sm font-semibold text-zinc-900">{s.cashierName}</span>
                  <span className="block text-xs text-zinc-500">
                    {s.deskName ? `${s.deskName} · ` : ''}ouverte {fmtDate(s.openedAt)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={DD_LABEL}>Compté en dollars ($) *</label>
            <input inputMode="decimal" className={cn(DD_INPUT, 'tabular-nums')} value={usd} onChange={(e) => setUsd(e.target.value.replace(/[^\d.,\s]/g, ''))} placeholder="Ex. 0" />
          </div>
          <div>
            <label className={DD_LABEL}>Compté en francs (FC) *</label>
            <input inputMode="decimal" className={cn(DD_INPUT, 'tabular-nums')} value={cdf} onChange={(e) => setCdf(e.target.value.replace(/[^\d.,\s]/g, ''))} placeholder="Ex. 0" />
          </div>
          <p className="text-xs text-zinc-500 sm:col-span-2">Comptez les deux tiroirs, même vides : tapez 0 s’il n’y a rien.</p>
        </div>
        <div>
          <label className={DD_LABEL}>Observation (facultatif)</label>
          <input className={DD_INPUT} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Ex. contrôle en présence du caissier" />
        </div>
        {error && <Notice tone="rose">{error}</Notice>}
        <button type="button" onClick={save} disabled={record.isPending} className={DD_BTN_PRIMARY}>
          {record.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />} Enregistrer le contrôle
        </button>

        {result && (
          <div className={cn('rounded-xl border p-4', result.status === 'NO_VARIANCE' ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60')}>
            <p className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              {result.status === 'NO_VARIANCE' ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Scale className="h-4 w-4 text-amber-600" />}
              {result.status === 'NO_VARIANCE' ? 'Caisse conforme.' : 'Écart constaté : il reste ouvert jusqu’à la décision du promoteur ou de l’admin.'}
            </p>
            <CheckFigures c={result} />
          </div>
        )}
      </div>
    </section>
  )
}

function CheckFigures({ c }: { c: CashCheckDTO }) {
  const rows = [
    { cur: 'USD' as const, expected: c.expectedUsd, counted: c.countedUsd, variance: c.varianceUsd },
    { cur: 'CDF' as const, expected: c.expectedCdf, counted: c.countedCdf, variance: c.varianceCdf },
  ]
  return (
    <table className="mt-3 w-full text-sm">
      <thead>
        <tr className="text-left text-[11px] uppercase tracking-wider text-zinc-400">
          <th className="py-1 font-semibold">Devise</th>
          <th className="py-1 text-right font-semibold">Théorique</th>
          <th className="py-1 text-right font-semibold">Compté</th>
          <th className="py-1 text-right font-semibold">Écart</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.cur} className="border-t border-zinc-200/70">
            <td className="py-1.5 font-medium text-zinc-700">{r.cur === 'USD' ? 'Dollars' : 'Francs'}</td>
            <td className="py-1.5 text-right tabular-nums">{formatAmount(r.expected, r.cur)}</td>
            <td className="py-1.5 text-right tabular-nums">{formatAmount(r.counted, r.cur)}</td>
            <td className={cn('py-1.5 text-right font-semibold tabular-nums', r.variance < 0 ? 'text-rose-600' : r.variance > 0 ? 'text-amber-600' : 'text-emerald-600')}>
              {varianceLabel(r.variance, r.cur)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Historique des contrôles ; bouton « Décider » sur les écarts ouverts si autorisé. */
export function CashCheckList({ rows }: { rows: CashCheckDTO[] }) {
  const { user } = useAuth()
  const [deciding, setDeciding] = useState<CashCheckDTO | null>(null)
  if (rows.length === 0) return <p className="px-5 py-10 text-center text-sm text-zinc-400">Aucun contrôle enregistré.</p>
  return (
    <>
      <ul className="divide-y divide-zinc-100">
        {rows.map((c) => (
          <li key={c.id} className="px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  Caisse #{c.cashSessionId} · {fmtDate(c.createdAt)}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {varianceLabel(c.varianceUsd, 'USD')} · {varianceLabel(c.varianceCdf, 'CDF')}
                </p>
                {c.note && <p className="mt-1 text-xs text-zinc-500">« {c.note} »</p>}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
                    c.status === 'NO_VARIANCE' && 'bg-emerald-50 text-emerald-700 ring-emerald-200',
                    c.status === 'OPEN' && 'bg-amber-50 text-amber-700 ring-amber-200',
                    c.status === 'RESOLVED' && 'bg-zinc-100 text-zinc-600 ring-zinc-200',
                  )}
                >
                  {c.status === 'NO_VARIANCE' ? 'Conforme' : c.status === 'OPEN' ? 'Écart à décider' : 'Écart traité'}
                </span>
                {canDecideCashCheck(c, user?.role, user?.id) && (
                  <button type="button" onClick={() => setDeciding(c)} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800">
                    <Gavel className="h-3.5 w-3.5" /> Décider
                  </button>
                )}
              </div>
            </div>
            {c.status === 'OPEN' && (user?.role === 'ADMIN' || user?.role === 'PROMOTER') && c.countedById === user?.id && (
              <p className="mt-2 text-xs text-zinc-500">Vous avez fait ce contrôle : le promoteur ou un autre admin décide de l’écart.</p>
            )}
            {c.status === 'RESOLVED' && c.decision && (
              <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
                <strong>{DECISION_LABELS[c.decision].label}</strong> — {c.decisionNote} <span className="text-zinc-400">({fmtDate(c.decidedAt)})</span>
              </p>
            )}
          </li>
        ))}
      </ul>
      {deciding && <DecideSheet check={deciding} onClose={() => setDeciding(null)} />}
    </>
  )
}

function DecideSheet({ check, onClose }: { check: CashCheckDTO; onClose: () => void }) {
  const decide = useDecideCashCheck()
  const [decision, setDecision] = useState<CashCheckDecision>('JUSTIFIED')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <Sheet open title="Décision sur l’écart de caisse" onClose={() => !decide.isPending && onClose()}>
      <div className="space-y-3">
        <div className="rounded-xl bg-zinc-50 px-4 py-3">
          <CheckFigures c={check} />
        </div>
        <div className="space-y-2">
          {(Object.keys(DECISION_LABELS) as CashCheckDecision[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setDecision(k)}
              aria-pressed={decision === k}
              className={cn('w-full rounded-xl border px-3.5 py-2.5 text-left transition', decision === k ? 'border-emerald-500 bg-emerald-50/60' : 'border-zinc-200 hover:bg-zinc-50')}
            >
              <span className="block text-sm font-semibold text-zinc-900">{DECISION_LABELS[k].label}</span>
              <span className="block text-xs text-zinc-500">{DECISION_LABELS[k].hint}</span>
            </button>
          ))}
        </div>
        <textarea rows={3} className={DD_INPUT} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Motif de la décision (obligatoire)" maxLength={500} />
        {error && <Notice tone="rose">{error}</Notice>}
        <button
          type="button"
          disabled={decide.isPending || !note.trim()}
          onClick={async () => {
            setError(null)
            try {
              await decide.mutateAsync({ id: check.id, decision, note: note.trim() })
              onClose()
            } catch (e) {
              setError(getApiErrorMessage(e))
            }
          }}
          className={cn(DD_BTN_PRIMARY, 'w-full py-3')}
        >
          {decide.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer la décision
        </button>
      </div>
    </Sheet>
  )
}
