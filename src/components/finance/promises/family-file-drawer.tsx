'use client'

import { useEffect, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Phone,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useFamilyFile } from '@/lib/finance/hooks/use-payment-promises'
import {
  PAYMENT_METHOD_LABEL,
  REMINDER_KIND_LABEL,
  REMINDER_STATUS_LABEL,
  WAIVER_STATE_LABEL,
  WAIVER_STATE_TONE,
  dueLabel,
  familyFacts,
  familyHeading,
  familyVerdict,
  formatDateTimeDay,
  formatMoney,
  waiverAdvice,
  type VerdictTone,
} from '@/lib/finance/family-file'
import {
  PROMISE_STATUS_LABEL,
  PROMISE_STATUS_TONE,
  formatIsoDay,
  formatUsd,
  promiseErrorMessage,
} from '@/lib/finance/payment-promises'
import type { FamilyFile } from '@/types/finance'
import { cn } from '@/lib/utils'

const VERDICT_STYLE: Record<VerdictTone, { box: string; icon: React.ElementType; iconCls: string }> = {
  danger: { box: 'border-red-200 bg-red-50', icon: ShieldAlert, iconCls: 'text-red-600' },
  waiver: { box: 'border-violet-200 bg-violet-50', icon: ShieldCheck, iconCls: 'text-violet-600' },
  ok: { box: 'border-emerald-200 bg-emerald-50', icon: CheckCircle2, iconCls: 'text-emerald-600' },
  neutral: { box: 'border-zinc-200 bg-zinc-50', icon: User, iconCls: 'text-zinc-500' },
}

const PROMISE_DOT: Record<string, string> = {
  ACTIVE: 'bg-sky-500',
  KEPT: 'bg-emerald-500',
  BROKEN: 'bg-red-500',
  LAPSED: 'bg-amber-400',
  CANCELLED: 'bg-zinc-300',
  REPLACED: 'bg-zinc-300',
}

function Section({
  icon: Icon,
  title,
  aside,
  children,
}: {
  icon: React.ElementType
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          <Icon size={14} className="text-zinc-400" />
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-zinc-200 px-3 py-3 text-center text-xs text-zinc-400">{children}</p>
}

function FeeList({ fees, todayIso }: { fees: FamilyFile['children'][number]['fees']; todayIso: string }) {
  if (fees.length === 0) return <p className="px-3 py-2.5 text-sm text-emerald-700">À jour, rien à payer.</p>
  return (
    <ul className="divide-y divide-zinc-100">
      {fees.map((fee, i) => {
        const due = dueLabel(fee.dueDate, todayIso)
        return (
          <li key={`${fee.label}-${fee.dueDate}-${i}`} className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm text-zinc-800">{fee.label}</p>
              <p className={cn('text-xs', due.late ? 'font-medium text-red-600' : 'text-zinc-400')}>{due.text}</p>
            </div>
            <span className="shrink-0 text-sm font-medium tabular-nums text-zinc-900">{formatUsd(fee.amountUsd)}</span>
          </li>
        )
      })}
    </ul>
  )
}

function Debts({ file, single }: { file: FamilyFile; single: boolean }) {
  if (single) {
    const only = file.children[0]
    return (
      <div className="overflow-hidden rounded-xl border border-zinc-200">
        {only?.underMoratorium && (
          <p className="border-b border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800">Moratoire actif sur cet élève.</p>
        )}
        <FeeList fees={only?.fees ?? []} todayIso={file.todayIso} />
      </div>
    )
  }
  return (
    <div className="space-y-2">
      {file.children.map((c) => (
        <details key={c.id} open={c.openUsd > 0} className="group overflow-hidden rounded-xl border border-zinc-200">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-zinc-50/70 px-3 py-2.5 hover:bg-zinc-50">
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-zinc-900">{c.name}</span>
              <span className="text-xs text-zinc-400">
                {c.className ?? 'Classe non renseignée'}
                {c.underMoratorium && <span className="ml-1.5 text-amber-700">· moratoire actif</span>}
              </span>
            </span>
            <span className={cn('shrink-0 text-sm font-semibold tabular-nums', c.openUsd > 0 ? 'text-zinc-900' : 'text-emerald-700')}>
              {c.openUsd > 0 ? formatUsd(c.openUsd) : 'À jour'}
            </span>
          </summary>
          {c.openUsd > 0 && <FeeList fees={c.fees} todayIso={file.todayIso} />}
        </details>
      ))}
    </div>
  )
}

function Promises({ file, single }: { file: FamilyFile; single: boolean }) {
  if (file.promises.length === 0) return <Empty>Aucune promesse sur les 24 derniers mois.</Empty>
  const names = new Map(file.children.map((c) => [c.id, c.name]))
  return (
    <ol className="relative space-y-3 border-l border-zinc-200 pl-5">
      {file.promises.map((p) => {
        const covered = p.studentIds.map((id) => names.get(id)).filter(Boolean)
        return (
          <li key={p.id} className="relative">
            <span className={cn('absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white', PROMISE_DOT[p.status])} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-zinc-900">Promis pour le {formatIsoDay(p.promisedDate)}</span>
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1', PROMISE_STATUS_TONE[p.status])}>
                {PROMISE_STATUS_LABEL[p.status]}
              </span>
            </div>
            <p className="text-xs text-zinc-500">
              {p.amountUsd != null ? formatUsd(p.amountUsd) : `Tout le solde (${formatUsd(p.coveredBalanceUsd)})`}
              {' · '}
              {p.source === 'PARENT' ? 'depuis l’app parent' : `au guichet${p.createdBy ? ` par ${p.createdBy}` : ''}`}
              {' · le '}
              {formatDateTimeDay(p.createdAt)}
            </p>
            {!single && covered.length > 0 && covered.length < file.children.length && (
              <p className="text-xs text-zinc-400">Pour : {covered.join(', ')}</p>
            )}
            {p.closeReason && <p className="mt-0.5 text-xs text-zinc-500">Motif : {p.closeReason}</p>}
            {p.note && <p className="mt-0.5 text-xs italic text-zinc-500">« {p.note} »</p>}
          </li>
        )
      })}
    </ol>
  )
}

function Waivers({ file }: { file: FamilyFile }) {
  if (file.waivers.length === 0) return <Empty>Aucune dérogation accordée à cette famille.</Empty>
  return (
    <ul className="space-y-2">
      {file.waivers.map((w) => (
        <li key={w.id} className="rounded-xl border border-zinc-200 px-3 py-2.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm text-zinc-800">{w.reason}</p>
            <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1', WAIVER_STATE_TONE[w.state])}>
              {WAIVER_STATE_LABEL[w.state]}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Accordée le {formatDateTimeDay(w.createdAt)}
            {w.grantedBy ? ` par ${w.grantedBy}` : ''}
            {w.state === 'VALID' && ` · valable jusqu’au ${formatDateTimeDay(w.validUntil)}`}
            {w.state === 'EXPIRED' && ` · expirée le ${formatDateTimeDay(w.validUntil)} sans être utilisée`}
            {w.state === 'USED' && w.usedAt && ` · utilisée le ${formatDateTimeDay(w.usedAt)}`}
          </p>
        </li>
      ))}
    </ul>
  )
}

function Payments({ file, single }: { file: FamilyFile; single: boolean }) {
  if (file.payments.length === 0) return <Empty>Aucun paiement confirmé.</Empty>
  const names = new Map(file.children.map((c) => [c.id, c.name]))
  return (
    <ul className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200">
      {file.payments.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm text-zinc-800">{formatDateTimeDay(p.paidAt)}</p>
            <p className="truncate text-xs text-zinc-400">
              {PAYMENT_METHOD_LABEL[p.method] ?? p.method}
              {!single && names.get(p.studentId) ? ` · ${names.get(p.studentId)}` : ''}
            </p>
          </div>
          <span className="shrink-0 text-sm font-medium tabular-nums text-emerald-700">{formatMoney(p.amount, p.currency)}</span>
        </li>
      ))}
    </ul>
  )
}

function Reminders({ file }: { file: FamilyFile }) {
  if (file.reminders.length === 0) return <Empty>Aucune relance sur les 90 derniers jours.</Empty>
  return (
    <ul className="space-y-1.5">
      {file.reminders.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 truncate text-zinc-700">
            <span className="tabular-nums text-zinc-400">{formatDateTimeDay(r.createdAt)}</span> · {REMINDER_KIND_LABEL[r.kind] ?? r.kind}
          </span>
          <span className={cn('shrink-0 text-xs', r.status === 'RELEASED' ? 'text-zinc-400' : 'text-zinc-600')}>
            {REMINDER_STATUS_LABEL[r.status] ?? r.status}
          </span>
        </li>
      ))}
    </ul>
  )
}

function DecisionBar({
  file,
  onGrantWaiver,
}: {
  file: FamilyFile
  onGrantWaiver: () => void
}) {
  const advice = waiverAdvice(file)
  const text: Record<typeof advice, string> = {
    NEEDED: 'Le parent est bloqué : une dérogation lui permet de déclarer une promesse de plus depuis l’app.',
    NOT_NEEDED: 'Pas nécessaire pour l’instant : la famille peut encore promettre depuis l’app.',
    ALREADY_VALID: 'Une dérogation est déjà valable : inutile d’en accorder une autre.',
    NO_PARENT: 'Sans compte parent, une dérogation n’a pas d’effet : enregistrez la promesse au guichet.',
  }
  const showButton = advice === 'NEEDED' || advice === 'NOT_NEEDED'
  return (
    <div className="flex flex-col gap-3 border-t border-zinc-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-zinc-500">{text[advice]}</p>
      {showButton && (
        <button
          type="button"
          onClick={onGrantWaiver}
          className={cn(
            'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium',
            advice === 'NEEDED'
              ? 'bg-violet-600 text-white hover:bg-violet-700'
              : 'border border-violet-200 bg-white text-violet-700 hover:bg-violet-50',
          )}
        >
          <ShieldCheck size={15} />
          Accorder une dérogation
        </button>
      )}
    </div>
  )
}

/**
 * Dossier famille : tout ce qu'il faut voir avant d'accepter une promesse ou d'accorder une dérogation.
 * Mise en page dédiée au parent à un seul enfant (titre = l'enfant, frais à plat).
 */
export function FamilyFileDrawer({
  studentId,
  canWaive,
  suspended = false,
  onClose,
  onGrantWaiver,
}: {
  studentId: number | null
  canWaive: boolean
  /** Une fenêtre est ouverte par-dessus : Échap la ferme elle, pas le dossier. */
  suspended?: boolean
  onClose: () => void
  onGrantWaiver: (family: { studentId: number; label: string }) => void
}) {
  const open = studentId != null
  const { data: file, isLoading, error } = useFamilyFile(studentId)

  useEffect(() => {
    if (!open || suspended) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, suspended, onClose])

  if (!open) return null

  const heading = file ? familyHeading(file) : null
  const verdict = file ? familyVerdict(file) : null
  const VerdictIcon = verdict ? VERDICT_STYLE[verdict.tone].icon : null

  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/30 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label="Dossier famille"
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
      >
        <header className="flex items-start gap-3 border-b border-zinc-100 px-5 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            {heading && !heading.single ? <Users size={20} /> : <User size={20} />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">Dossier famille</p>
            <h2 className="truncate text-lg font-semibold text-zinc-900">{heading?.title ?? 'Chargement…'}</h2>
            {heading?.subtitle && <p className="text-sm text-zinc-500">{heading.subtitle}</p>}
            {file?.contact && (
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500">
                <span>{file.contact.isParentAccount ? 'Parent' : 'Contact d’urgence'} : {file.contact.name}</span>
                {file.contact.phone && (
                  <a href={`tel:${file.contact.phone}`} className="inline-flex items-center gap-1 text-emerald-700 hover:underline">
                    <Phone size={11} />
                    {file.contact.phone}
                  </a>
                )}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-50 hover:text-zinc-600" aria-label="Fermer le dossier">
            <X size={20} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-24 text-sm text-zinc-400">
              <Loader2 size={16} className="animate-spin" />
              Chargement du dossier…
            </div>
          ) : error || !file || !verdict || !heading || !VerdictIcon ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {error ? promiseErrorMessage(error) : 'Dossier indisponible.'}
            </div>
          ) : (
            <>
              <div className={cn('rounded-xl border px-4 py-3', VERDICT_STYLE[verdict.tone].box)}>
                <div className="flex items-start gap-2.5">
                  <VerdictIcon size={18} className={cn('mt-0.5 shrink-0', VERDICT_STYLE[verdict.tone].iconCls)} />
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">{verdict.title}</p>
                    <p className="text-xs text-zinc-600">{verdict.detail}</p>
                  </div>
                </div>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {familyFacts(file).map((fact) => (
                    <li key={fact} className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-medium text-zinc-600 ring-1 ring-zinc-200">
                      {fact}
                    </li>
                  ))}
                </ul>
                {!file.summary.promisesEnabled && (
                  <p className="mt-2 text-[11px] text-zinc-500">Les promesses de paiement ne sont pas encore activées pour l’école.</p>
                )}
              </div>

              <Section
                icon={Wallet}
                title="Ce qui est dû"
                aside={
                  <span className={cn('text-sm font-semibold tabular-nums', file.summary.openUsd > 0 ? 'text-zinc-900' : 'text-emerald-700')}>
                    {file.summary.openUsd > 0 ? formatUsd(file.summary.openUsd) : 'À jour'}
                  </span>
                }
              >
                <Debts file={file} single={heading.single} />
              </Section>

              <Section icon={CalendarClock} title="Promesses (24 mois)">
                <Promises file={file} single={heading.single} />
              </Section>

              <Section icon={ShieldCheck} title="Dérogations">
                <Waivers file={file} />
              </Section>

              <div className="grid gap-6 lg:grid-cols-2">
                <Section icon={Receipt} title="Derniers paiements">
                  <Payments file={file} single={heading.single} />
                </Section>
                <Section icon={BellRing} title="Relances (90 jours)">
                  <Reminders file={file} />
                </Section>
              </div>
            </>
          )}
        </div>

        {file && heading && canWaive && file.summary.promisesEnabled && (
          <DecisionBar
            file={file}
            onGrantWaiver={() =>
              onGrantWaiver({
                studentId: studentId as number,
                label: heading.subtitle && !heading.single ? `${heading.title} · ${heading.subtitle}` : heading.title,
              })
            }
          />
        )}
      </motion.aside>
    </div>
  )
}
