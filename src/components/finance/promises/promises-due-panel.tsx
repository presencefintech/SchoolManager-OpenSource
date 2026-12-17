'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowRight, CalendarClock, CheckCircle2, FolderOpen, Phone } from 'lucide-react'
import { FamilyFileDrawer } from '@/components/finance/promises/family-file-drawer'
import { WaiverDialog } from '@/components/finance/promises/waiver-dialog'
import { useAuth } from '@/providers/auth-provider'
import { isManagerRole } from '@/types/auth'
import { fadeUp } from '@/lib/animations'
import { usePaymentPromises } from '@/lib/finance/hooks/use-payment-promises'
import {
  addDaysIso,
  dueInfo,
  formatIsoDay,
  formatUsd,
  promisesDueSoon,
  todayIso,
  type DueTone,
} from '@/lib/finance/payment-promises'
import type { PaymentPromise } from '@/types/finance'
import { cn } from '@/lib/utils'

const MAX_ROWS = 6

const DUE_CHIP: Record<DueTone, string> = {
  late: 'bg-red-50 text-red-700 ring-red-100',
  today: 'bg-amber-50 text-amber-700 ring-amber-100',
  soon: 'bg-sky-50 text-sky-700 ring-sky-100',
  later: 'bg-zinc-50 text-zinc-600 ring-zinc-100',
}

const DUE_DOT: Record<DueTone, string> = {
  late: 'bg-red-500',
  today: 'bg-amber-500',
  soon: 'bg-sky-400',
  later: 'bg-zinc-300',
}

function familyLine(p: PaymentPromise): { name: string; detail: string | null } {
  const [first, ...rest] = p.students
  if (!first) return { name: `Famille ${p.familyKey}`, detail: null }
  if (rest.length === 0) return { name: first.name, detail: first.className }
  return { name: first.name, detail: `et ${rest.length} autre${rest.length > 1 ? 's' : ''} enfant${rest.length > 1 ? 's' : ''}` }
}

/**
 * Tableau de bord : familles à appeler aujourd'hui, avant que la promesse soit déclarée non tenue.
 * Absent quand il n'y a rien à suivre, que les promesses sont coupées ou que l'appel échoue.
 */
export function PromisesDuePanel() {
  const { user } = useAuth()
  const canWaive = isManagerRole(user?.role)
  const today = todayIso()
  const { data } = usePaymentPromises()

  const [fileStudentId, setFileStudentId] = useState<number | null>(null)
  const [waiverFor, setWaiverFor] = useState<{ studentId: number; label: string } | undefined>(undefined)
  const [notice, setNotice] = useState<string | null>(null)

  const due = useMemo(() => promisesDueSoon(data ?? [], today), [data, today])
  const tomorrow = addDaysIso(today, 1)
  const counts = useMemo(
    () => ({
      late: due.filter((p) => p.promisedDate < today).length,
      today: due.filter((p) => p.promisedDate === today).length,
      tomorrow: due.filter((p) => p.promisedDate === tomorrow).length,
    }),
    [due, today, tomorrow],
  )

  if (due.length === 0) return null

  const summary = [
    counts.late ? `${counts.late} dépassée${counts.late > 1 ? 's' : ''}` : null,
    counts.today ? `${counts.today} aujourd’hui` : null,
    counts.tomorrow ? `${counts.tomorrow} demain` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <motion.section
      variants={fadeUp}
      initial="hidden"
      animate="show"
      aria-labelledby="promises-due-title"
      className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.06)]"
    >
      <div className="flex flex-col gap-2 border-b border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-100">
            <CalendarClock size={16} />
          </span>
          <div>
            <h3 id="promises-due-title" className="text-sm font-semibold text-zinc-900">
              Promesses à échéance
            </h3>
            <p className="text-xs text-zinc-500">{summary} · appelez la famille avant la clôture</p>
          </div>
        </div>
        <Link
          href="/finances/relances/promesses"
          className="inline-flex items-center gap-1 self-start text-xs font-medium text-emerald-700 hover:underline sm:self-auto"
        >
          Voir toutes les promesses
          <ArrowRight size={13} />
        </Link>
      </div>

      {notice && (
        <p role="status" className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50 px-5 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 size={15} />
          {notice}
        </p>
      )}

      <ul className="divide-y divide-zinc-100">
        {due.slice(0, MAX_ROWS).map((p) => {
          const info = dueInfo(p, today)
          const tone = info?.tone ?? 'later'
          const family = familyLine(p)
          return (
            <li key={p.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', DUE_DOT[tone])} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900">
                    {family.name}
                    {family.detail && <span className="ml-1.5 text-xs font-normal text-zinc-400">{family.detail}</span>}
                  </p>
                  <p className="text-xs text-zinc-500">
                    Promis pour le {formatIsoDay(p.promisedDate)} ·{' '}
                    {p.amountUsd != null ? formatUsd(p.amountUsd) : `tout le solde (${formatUsd(p.coveredBalanceUsd)})`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-5 sm:pl-0">
                {info && (
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1', DUE_CHIP[tone])}>{info.label}</span>
                )}
                {p.parent?.phone && (
                  <a
                    href={`tel:${p.parent.phone}`}
                    title={`Appeler ${p.parent.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    <Phone size={12} />
                    {p.parent.phone}
                  </a>
                )}
                {p.students[0] && (
                  <button
                    type="button"
                    onClick={() => setFileStudentId(p.students[0].id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    <FolderOpen size={12} />
                    Dossier
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {due.length > MAX_ROWS && (
        <Link
          href="/finances/relances/promesses"
          className="block border-t border-zinc-100 px-5 py-2.5 text-center text-xs font-medium text-zinc-600 hover:bg-zinc-50"
        >
          + {due.length - MAX_ROWS} autre{due.length - MAX_ROWS > 1 ? 's' : ''} promesse{due.length - MAX_ROWS > 1 ? 's' : ''} à suivre
        </Link>
      )}

      <FamilyFileDrawer
        studentId={fileStudentId}
        canWaive={canWaive}
        suspended={waiverFor !== undefined}
        onClose={() => setFileStudentId(null)}
        onGrantWaiver={(family) => setWaiverFor(family)}
      />
      <WaiverDialog
        open={waiverFor !== undefined}
        family={waiverFor ?? null}
        onClose={() => setWaiverFor(undefined)}
        onGranted={(waiver) => {
          setWaiverFor(undefined)
          setNotice(`Dérogation accordée jusqu’au ${formatIsoDay(waiver.validUntil.slice(0, 10))}.`)
        }}
      />
    </motion.section>
  )
}
