'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertOctagon, AlertTriangle, ArrowLeft, ArrowRight, CalendarCheck, Check, CheckCircle2, ChevronRight,
  Clock, GraduationCap, HeartPulse, Info, Loader2, Lock, Merge, RefreshCw, Search, ShieldAlert, Sparkles, Users, Wallet,
} from 'lucide-react'
import { useClassDetail, useClassMergeCandidates, useClassMergePreview, useMergeClass } from '@/lib/hooks/use-admin'
import { getApiErrorMessage } from '@/lib/api/client'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { cn } from '@/lib/utils'
import {
  WARNING_TITLES, canMergeClasses, classifyMergeError, confirmationMatches, groupConflicts, groupCounts,
  rankMergeCandidates, reunionLines, reunionTotal, type CountGroup, type MergeCandidate,
} from '@/lib/academic/class-merge.util'
import type { ClassDetail, ClassMergePlan, ClassMergeResult, ClassMergeSide } from '@/types/admin'

type Step = 'choose' | 'review' | 'done'

const STEPS: { id: Step; label: string }[] = [
  { id: 'choose', label: 'Classe gardée' },
  { id: 'review', label: 'Vérification' },
  { id: 'done', label: 'Terminé' },
]

const GROUP_ICONS: Record<CountGroup['id'], typeof Users> = {
  pupils: Users, attendance: CalendarCheck, grades: GraduationCap, fees: Wallet, timetable: Clock, 'school-life': HeartPulse,
}

const fade = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.22, ease: 'easeOut' as const } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.15 } },
}

const card = 'bg-white rounded-2xl border border-zinc-100 shadow-sm'

type SourceInfo = ClassDetail & { section?: { name?: string }; option?: { name?: string }; maxStudents?: number | null }

function sectionOf(c: SourceInfo) { return c.sectionName ?? c.section?.name ?? '—' }
function optionOf(c: SourceInfo) { return c.optionName ?? c.option?.name ?? '—' }

// ─────────────────────────────────────────────────────────────────────────────

export function ClassMergeWizard({ sourceId }: { sourceId: number }) {
  const { user } = useAuth()
  const allowed = canMergeClasses(user?.role)
  const { data: detail, isLoading } = useClassDetail(sourceId)
  const source = detail as SourceInfo | undefined

  const [step, setStep] = useState<Step>('choose')
  const [targetId, setTargetId] = useState<number | null>(null)
  const [result, setResult] = useState<ClassMergeResult | null>(null)
  const [resultPlan, setResultPlan] = useState<ClassMergePlan | null>(null)

  if (!allowed) return <Forbidden sourceId={sourceId} />
  if (isLoading) return <PageShell sourceId={sourceId}><SkeletonBlock /></PageShell>
  if (!source) return <PageShell sourceId={sourceId}><Empty title="Classe introuvable" /></PageShell>

  return (
    <PageShell sourceId={sourceId} sourceName={source.name}>
      <Stepper current={step} />
      <AnimatePresence mode="wait">
        {step === 'choose' && (
          <motion.div key="choose" {...fade}>
            <ChooseTarget
              source={source}
              selected={targetId}
              onSelect={setTargetId}
              onNext={() => setStep('review')}
            />
          </motion.div>
        )}
        {step === 'review' && targetId && (
          <motion.div key="review" {...fade}>
            <Review
              source={source}
              targetId={targetId}
              onBack={() => setStep('choose')}
              onDone={(res, plan) => { setResult(res); setResultPlan(plan); setStep('done') }}
            />
          </motion.div>
        )}
        {step === 'done' && result && resultPlan && (
          <motion.div key="done" {...fade}>
            <Done result={result} plan={resultPlan} />
          </motion.div>
        )}
      </AnimatePresence>
    </PageShell>
  )
}

// ── Mise en page ─────────────────────────────────────────────────────────────

function PageShell({ sourceId, sourceName, children }: { sourceId: number; sourceName?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50/50">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <nav aria-label="Fil d’Ariane" className="flex items-center gap-1.5 text-xs text-zinc-400">
          <Link href="/admin/classes" className="hover:text-zinc-700">Classes</Link>
          <ChevronRight size={12} />
          <Link href={`/admin/classes/${sourceId}`} className="hover:text-zinc-700">{sourceName ?? `Classe #${sourceId}`}</Link>
          <ChevronRight size={12} />
          <span className="text-zinc-600">Fusionner</span>
        </nav>
        <header className="flex items-start gap-4">
          <Link href={`/admin/classes/${sourceId}`} className="mt-1 p-2 rounded-xl hover:bg-zinc-100 text-zinc-400" aria-label="Retour à la classe">
            <ArrowLeft size={16} />
          </Link>
          <div className="flex-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center"><Merge size={16} className="text-violet-600" /></div>
              <h1 className="text-2xl font-bold text-zinc-900">Fusionner deux classes</h1>
            </div>
            <p className="text-sm text-zinc-500 mt-1.5 max-w-3xl">
              Pour une classe saisie deux fois. Toute l’histoire de {sourceName ? <strong className="text-zinc-700">« {sourceName} »</strong> : 'cette classe'} passe
              dans la classe gardée : élèves, présences, notes, frais, emploi du temps. Elle est ensuite désactivée, jamais effacée, et l’opération est tracée dans l’audit.
            </p>
          </div>
        </header>
        {children}
      </div>
    </div>
  )
}

function Stepper({ current }: { current: Step }) {
  const index = STEPS.findIndex((s) => s.id === current)
  return (
    <ol className="flex items-center gap-2 flex-wrap" aria-label="Étapes">
      {STEPS.map((s, i) => {
        const done = i < index
        const active = i === index
        return (
          <li key={s.id} className="flex items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span className={cn(
              'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold transition-colors',
              done && 'bg-emerald-600 text-white',
              active && 'bg-zinc-900 text-white',
              !done && !active && 'bg-zinc-100 text-zinc-400',
            )}>
              {done ? <Check size={12} /> : i + 1}
            </span>
            <span className={cn('text-xs font-medium', active ? 'text-zinc-900' : 'text-zinc-400 hidden sm:inline')}>{s.label}</span>
            {i < STEPS.length - 1 && <span className={cn('w-5 sm:w-10 h-px mx-1', done ? 'bg-emerald-300' : 'bg-zinc-200')} />}
          </li>
        )
      })}
    </ol>
  )
}

// ── Étape 1 : choisir la classe gardée ──────────────────────────────────────

function ChooseTarget({ source, selected, onSelect, onNext }: {
  source: SourceInfo
  selected: number | null
  onSelect: (id: number) => void
  onNext: () => void
}) {
  const { data: classes = [], isLoading, error } = useClassMergeCandidates(source.sectionId, source.optionId, source.academicYear)
  const [query, setQuery] = useState('')
  const ranked = useMemo(
    () => rankMergeCandidates({ id: source.id, name: source.name, sectionName: sectionOf(source), optionName: optionOf(source) }, classes),
    [source, classes],
  )
  const visible = ranked.filter((r) => !query.trim() || r.cls.name.toLowerCase().includes(query.trim().toLowerCase()))

  // Présélection du doublon certain, s'il est unique.
  useEffect(() => {
    if (selected != null) return
    const identical = ranked.filter((r) => r.match === 'identical')
    if (identical.length === 1) onSelect(identical[0].cls.id)
  }, [ranked, selected, onSelect])

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
      <section className={cn(card, 'overflow-hidden')}>
        <div className="px-5 py-4 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Quelle classe garder ?</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Classes actives de {sectionOf(source)} · {optionOf(source)}{source.academicYear ? `, ${source.academicYear}` : ''}.
            </p>
          </div>
          <label className="relative">
            <span className="sr-only">Rechercher une classe</span>
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher…"
              className="pl-8 pr-3 py-1.5 rounded-lg border border-zinc-200 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </label>
        </div>

        {isLoading && <div className="p-5"><SkeletonBlock rows={3} /></div>}
        {error && <p className="m-5 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{getApiErrorMessage(error)}</p>}
        {!isLoading && !error && ranked.length === 0 && (
          <Empty
            title="Aucune autre classe dans cette section et cette option"
            hint="Une fusion se fait entre deux classes de la même année, section et option. Reclassez d’abord l’une d’elles depuis la page Structure si besoin."
            action={<Link href="/admin/structure" className="text-xs font-medium text-emerald-700 hover:underline">Ouvrir la structure</Link>}
          />
        )}

        <ul role="radiogroup" aria-label="Classe gardée" className="divide-y divide-zinc-50">
          {visible.map((r) => <CandidateRow key={r.cls.id} candidate={r} selected={selected === r.cls.id} onSelect={() => onSelect(r.cls.id)} />)}
        </ul>
        {ranked.length > 0 && visible.length === 0 && <p className="px-5 py-6 text-sm text-zinc-400 text-center">Aucune classe ne correspond.</p>}
      </section>

      <aside className="space-y-4 lg:sticky lg:top-6">
        <SideCard title="Classe absorbée" tone="source">
          <p className="text-base font-semibold text-zinc-900">{source.name}</p>
          <p className="text-xs text-zinc-500">{sectionOf(source)} · {optionOf(source)} · {source.academicYear ?? '—'}</p>
          <p className="text-xs text-zinc-500 mt-2 flex items-center gap-1.5"><Users size={12} /> {source.studentCount ?? (source as { _count?: { students?: number } })._count?.students ?? 0} élève(s) actif(s)</p>
        </SideCard>
        <div className={cn(card, 'p-4 text-xs text-zinc-500 space-y-2')}>
          <p className="flex gap-2"><Info size={13} className="text-zinc-400 flex-shrink-0 mt-0.5" /> Gardez de préférence la classe la plus complète : son nom, son titulaire, sa capacité et ses réglages sont conservés.</p>
          <p className="flex gap-2"><ShieldAlert size={13} className="text-zinc-400 flex-shrink-0 mt-0.5" /> Rien n’est modifié à cette étape. L’étape suivante est une simulation complète.</p>
        </div>
        <button
          type="button"
          onClick={onNext}
          disabled={!selected}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 text-sm text-white font-medium hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Vérifier la fusion <ArrowRight size={14} />
        </button>
      </aside>
    </div>
  )
}

function CandidateRow({ candidate, selected, onSelect }: { candidate: MergeCandidate; selected: boolean; onSelect: () => void }) {
  const c = candidate.cls
  return (
    <li>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className={cn(
          'w-full text-left px-5 py-3.5 flex items-center gap-4 transition-colors focus:outline-none focus-visible:bg-zinc-50',
          selected ? 'bg-emerald-50/60' : 'hover:bg-zinc-50/70',
        )}
      >
        <span className={cn(
          'w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0',
          selected ? 'border-emerald-600' : 'border-zinc-300',
        )}>
          {selected && <span className="w-2 h-2 rounded-full bg-emerald-600" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-zinc-900">{c.name}</span>
            {candidate.match === 'identical' && <Badge tone="violet"><Sparkles size={10} /> Doublon probable</Badge>}
            {candidate.match === 'similar' && <Badge tone="zinc">Nom proche</Badge>}
          </span>
          <span className="block text-xs text-zinc-500 mt-0.5">
            {c.teacherName ? `Titulaire : ${c.teacherName}` : 'Sans titulaire'}
          </span>
        </span>
        <span className="text-right flex-shrink-0">
          <span className="block text-sm font-semibold text-zinc-800 tabular-nums">{c.studentCount ?? 0}</span>
          <span className="block text-[11px] text-zinc-400">élève(s){c.capacity ? ` / ${c.capacity}` : ''}</span>
        </span>
      </button>
    </li>
  )
}

// ── Étape 2 : vérification et confirmation ──────────────────────────────────

function Review({ source, targetId, onBack, onDone }: {
  source: SourceInfo
  targetId: number
  onBack: () => void
  onDone: (result: ClassMergeResult, plan: ClassMergePlan) => void
}) {
  const toast = useToast()
  const preview = useClassMergePreview(source.id, targetId)
  const merge = useMergeClass()
  const plan = preview.data
  const [typed, setTyped] = useState('')
  const [ackIrreversible, setAckIrreversible] = useState(false)
  const [ackBulletins, setAckBulletins] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'amber' | 'red'; text: string } | null>(null)

  const deliberated = plan?.warnings.filter((w) => w.kind === 'deliberatedTerm') ?? []
  const otherWarnings = plan?.warnings.filter((w) => w.kind !== 'deliberatedTerm') ?? []
  const conflicts = plan ? groupConflicts(plan.conflicts) : []
  const groups = plan ? groupCounts(plan.counts) : []
  const reunions = plan ? reunionLines(plan.reunions) : []
  const nothingToMove = groups.every((g) => g.total === 0)

  const ready = !!plan && plan.canMerge && !preview.isFetching
  const confirmed = ready && ackIrreversible && (deliberated.length === 0 || ackBulletins) && confirmationMatches(typed, plan.source.name)

  function resetConfirmation() { setTyped(''); setAckIrreversible(false); setAckBulletins(false) }

  async function refresh() {
    setNotice(null)
    resetConfirmation()
    await preview.refetch()
  }

  async function submit() {
    if (!plan || !confirmed) return
    setNotice(null)
    try {
      const res = await merge.mutateAsync({ sourceId: plan.source.id, targetId: plan.target.id, previewHash: plan.previewHash })
      toast.success('Fusion effectuée', `« ${plan.source.name} » est maintenant dans « ${plan.target.name} ».`)
      onDone(res, plan)
    } catch (err) {
      const kind = classifyMergeError(err)
      resetConfirmation()
      if (kind === 'stale') {
        setNotice({ tone: 'amber', text: 'Les données ont changé depuis la vérification (un appel, une note ou un frais a été saisi). La simulation vient d’être recalculée : relisez-la avant de confirmer à nouveau.' })
        void preview.refetch()
      } else if (kind === 'conflict') {
        setNotice({ tone: 'amber', text: 'Un nouveau point bloquant est apparu entre-temps. La simulation a été recalculée.' })
        void preview.refetch()
      } else {
        setNotice({ tone: 'red', text: `La fusion n’a pas été faite : ${getApiErrorMessage(err)} Aucune donnée n’a été modifiée.` })
      }
    }
  }

  return (
    <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
      <div className="space-y-5 min-w-0">
        {preview.isLoading && <div className={cn(card, 'p-6')}><SkeletonBlock rows={5} label="Simulation de la fusion…" /></div>}
        {preview.error && !plan && (
          <div className={cn(card, 'p-6 space-y-3')}>
            <p className="text-sm text-red-600">{getApiErrorMessage(preview.error)}</p>
            <button type="button" onClick={onBack} className="text-xs font-medium text-zinc-600 hover:underline">Choisir une autre classe</button>
          </div>
        )}

        {plan && (
          <>
            <Pair source={plan.source} target={plan.target} />

            {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

            <StatusBanner plan={plan} fetching={preview.isFetching} onRefresh={refresh} />

            {conflicts.length > 0 && (
              <section className={cn(card, 'overflow-hidden border-red-100')} aria-labelledby="merge-conflicts">
                <h3 id="merge-conflicts" className="px-5 py-3 border-b border-red-100 bg-red-50/60 text-sm font-semibold text-red-800 flex items-center gap-2">
                  <AlertOctagon size={15} /> À corriger avant de fusionner
                </h3>
                <ul className="divide-y divide-zinc-50">
                  {conflicts.map((c) => (
                    <li key={c.kind} className="px-5 py-4">
                      <p className="text-sm font-medium text-zinc-900">{c.title}</p>
                      <ul className="mt-1.5 space-y-1">
                        {c.labels.map((l) => <li key={l} className="text-xs text-zinc-600 pl-3 border-l-2 border-red-200">{l}</li>)}
                      </ul>
                      <p className="text-xs text-zinc-500 mt-2 flex gap-1.5"><Info size={12} className="flex-shrink-0 mt-0.5 text-zinc-400" />{c.fix}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {deliberated.length > 0 && (
              <section className={cn(card, 'p-5 border-amber-100 bg-amber-50/40')} aria-labelledby="merge-bulletins">
                <h3 id="merge-bulletins" className="text-sm font-semibold text-amber-900 flex items-center gap-2"><Lock size={14} /> Bulletins déjà remis</h3>
                <ul className="mt-2 space-y-1">
                  {deliberated.map((w) => <li key={w.label} className="text-xs text-amber-900">{w.label}</li>)}
                </ul>
                <p className="text-xs text-amber-800/80 mt-2">
                  Les rangs et effectifs imprimés restent ceux remis aux parents. Un bulletin régénéré après la fusion calculerait le rang sur la classe fusionnée.
                </p>
              </section>
            )}

            <section className={card} aria-labelledby="merge-volumes">
              <div className="px-5 py-3 border-b border-zinc-100 flex items-center justify-between">
                <h3 id="merge-volumes" className="text-sm font-semibold text-zinc-900">Ce qui passe dans « {plan.target.name} »</h3>
                {nothingToMove && <span className="text-xs text-zinc-400">Classe vide : rien à déplacer</span>}
              </div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-px bg-zinc-100">
                {groups.map((g) => <VolumeTile key={g.id} group={g} />)}
              </div>
            </section>

            {reunionTotal(plan.reunions) > 0 && (
              <section className={cn(card, 'p-5')} aria-labelledby="merge-reunions">
                <h3 id="merge-reunions" className="text-sm font-semibold text-zinc-900 flex items-center gap-2"><Sparkles size={14} className="text-violet-500" /> Doublons réunis automatiquement</h3>
                <p className="text-xs text-zinc-500 mt-0.5">Strictement identiques des deux côtés : la version de « {plan.target.name} » est gardée, l’autre est désactivée.</p>
                <div className="mt-3 grid sm:grid-cols-2 gap-4">
                  {reunions.map((g) => (
                    <div key={g.section}>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">{g.section}</p>
                      <ul className="mt-1 space-y-0.5">{g.items.map((i) => <li key={i} className="text-xs text-zinc-700">{i}</li>)}</ul>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {otherWarnings.length > 0 && (
              <section className={cn(card, 'p-5')} aria-labelledby="merge-warnings">
                <h3 id="merge-warnings" className="text-sm font-semibold text-zinc-900 flex items-center gap-2"><AlertTriangle size={14} className="text-amber-500" /> À savoir</h3>
                <ul className="mt-2 space-y-2">
                  {otherWarnings.map((w) => (
                    <li key={w.label} className="text-xs text-zinc-600"><span className="font-medium text-zinc-800">{WARNING_TITLES[w.kind]} — </span>{w.label}</li>
                  ))}
                </ul>
              </section>
            )}

            <section className={cn(card, 'p-5 text-xs text-zinc-500 space-y-1.5')}>
              <p className="font-medium text-zinc-700">Ce qui ne change pas</p>
              <p>Aucun montant dû ni aucun paiement n’est modifié. Les reçus et l’historique des paiements restent identiques.</p>
              <p>Chaque élève garde ses notes et ses présences ; les bulletins déjà remis restent la référence.</p>
            </section>
          </>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6">
        {plan && (
          <div className={cn(card, 'p-5 space-y-4')}>
            <h3 className="text-sm font-semibold text-zinc-900">Confirmer la fusion</h3>
            <fieldset disabled={!ready || merge.isPending} className="space-y-3 disabled:opacity-50">
              <Check2 checked={ackIrreversible} onChange={setAckIrreversible}>
                « {plan.source.name} » sera désactivée et renommée. Il n’y a pas de bouton pour annuler : une reconstitution manuelle reste possible grâce à l’audit.
              </Check2>
              {deliberated.length > 0 && (
                <Check2 checked={ackBulletins} onChange={setAckBulletins}>
                  Les bulletins déjà remis ne seront pas régénérés.
                </Check2>
              )}
              <div>
                <label htmlFor="merge-confirm-name" className="block text-xs text-zinc-500 mb-1">
                  Pour confirmer, tapez le nom de la classe absorbée&nbsp;: <strong className="text-zinc-800 select-all">{plan.source.name}</strong>
                </label>
                <input
                  id="merge-confirm-name"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-300"
                />
              </div>
            </fieldset>
            <button
              type="button"
              onClick={submit}
              disabled={!confirmed || merge.isPending}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 text-sm text-white font-medium hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {merge.isPending ? <><Loader2 size={14} className="animate-spin" /> Fusion en cours…</> : <><Merge size={14} /> Fusionner définitivement</>}
            </button>
            {merge.isPending && <p className="text-[11px] text-zinc-400 text-center">Ne fermez pas la page. Tout est fait en une seule fois : soit tout passe, soit rien ne change.</p>}
            {!ready && !preview.isFetching && plan && !plan.canMerge && (
              <p className="text-[11px] text-zinc-400">Corrigez les points bloquants puis relancez la vérification.</p>
            )}
          </div>
        )}
        <button type="button" onClick={onBack} disabled={merge.isPending} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-white disabled:opacity-40">
          <ArrowLeft size={14} /> Choisir une autre classe
        </button>
      </aside>
    </div>
  )
}

function Pair({ source, target }: { source: ClassMergeSide; target: ClassMergeSide }) {
  const total = source.activeStudents + target.activeStudents
  const over = target.maxStudents != null && total > target.maxStudents
  return (
    <div className="grid sm:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
      <SideCard title="Absorbée puis désactivée" tone="source">
        <ClassFacts side={source} />
      </SideCard>
      <div className="flex sm:flex-col items-center justify-center text-zinc-300"><ArrowRight size={20} className="hidden sm:block" /></div>
      <SideCard title="Gardée" tone="target">
        <ClassFacts side={target} />
        <div className="mt-3">
          <div className="flex justify-between text-[11px] text-zinc-500">
            <span>Après fusion</span>
            <span className={cn('tabular-nums font-medium', over ? 'text-amber-700' : 'text-zinc-700')}>
              {total} élève(s){target.maxStudents != null ? ` / ${target.maxStudents}` : ''}
            </span>
          </div>
          {target.maxStudents != null && (
            <div className="mt-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
              <div className={cn('h-full rounded-full', over ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${Math.min(100, (total / Math.max(1, target.maxStudents)) * 100)}%` }} />
            </div>
          )}
        </div>
      </SideCard>
    </div>
  )
}

function ClassFacts({ side }: { side: ClassMergeSide }) {
  return (
    <>
      <p className="text-base font-semibold text-zinc-900 flex items-center gap-2">
        {side.name}
        {side.isLocked && <Lock size={12} className="text-zinc-400" aria-label="Verrouillée" />}
        {!side.isActive && <Badge tone="zinc">Inactive</Badge>}
      </p>
      <p className="text-xs text-zinc-500">{side.section} · {side.option} · {side.academicYear ?? '—'}</p>
      <p className="text-xs text-zinc-500 mt-2 flex items-center gap-1.5"><Users size={12} /> {side.activeStudents} élève(s) actif(s)</p>
      <p className="text-xs text-zinc-500 flex items-center gap-1.5"><GraduationCap size={12} /> {side.teacher ?? 'Sans titulaire'}</p>
    </>
  )
}

function StatusBanner({ plan, fetching, onRefresh }: { plan: ClassMergePlan; fetching: boolean; onRefresh: () => void }) {
  const blocking = plan.conflicts.length
  return (
    <div className={cn(
      'rounded-2xl px-5 py-4 flex items-center gap-3 border',
      blocking ? 'bg-red-50 border-red-100' : 'bg-emerald-50 border-emerald-100',
    )} role="status" aria-live="polite">
      {blocking
        ? <AlertOctagon size={18} className="text-red-600 flex-shrink-0" />
        : <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />}
      <div className="flex-1">
        <p className={cn('text-sm font-semibold', blocking ? 'text-red-800' : 'text-emerald-800')}>
          {blocking ? `${blocking} point${blocking > 1 ? 's' : ''} bloque${blocking > 1 ? 'nt' : ''} la fusion` : 'Prête à fusionner'}
        </p>
        <p className={cn('text-xs', blocking ? 'text-red-700/80' : 'text-emerald-700/80')}>
          {blocking ? 'Rien ne sera modifié tant qu’ils ne sont pas corrigés.' : 'Simulation complète sur les données actuelles, sans rien modifier.'}
        </p>
      </div>
      <button type="button" onClick={onRefresh} disabled={fetching} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/80 border border-zinc-200 text-xs text-zinc-600 hover:bg-white disabled:opacity-50">
        <RefreshCw size={12} className={cn(fetching && 'animate-spin')} /> {fetching ? 'Vérification…' : 'Revérifier'}
      </button>
    </div>
  )
}

function VolumeTile({ group }: { group: CountGroup }) {
  const Icon = GROUP_ICONS[group.id]
  const items = group.items.filter((i) => i.count > 0)
  return (
    <div className="bg-white p-4">
      <p className="flex items-center gap-2 text-xs font-medium text-zinc-500">
        <Icon size={13} className={group.total ? 'text-zinc-500' : 'text-zinc-300'} /> {group.title}
      </p>
      {items.length === 0 ? (
        <p className="text-xs text-zinc-300 mt-2">Rien</p>
      ) : (
        <ul className="mt-2 space-y-0.5">
          {items.map((i) => (
            <li key={i.key} className="flex items-baseline justify-between gap-3 text-xs">
              <span className="text-zinc-600">{i.label}</span>
              <span className="font-semibold text-zinc-900 tabular-nums">{i.count.toLocaleString('fr-FR')}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ── Étape 3 : terminé ────────────────────────────────────────────────────────

function Done({ result, plan }: { result: ClassMergeResult; plan: ClassMergePlan }) {
  const moved = groupCounts(result.moved as ClassMergePlan['counts']).filter((g) => g.total > 0)
  // `deletedAttendanceSheets` détaille les feuilles déjà comptées dans `attendanceSheets`.
  const reunited = Object.entries(result.reunited)
    .filter(([k]) => k !== 'deletedAttendanceSheets')
    .reduce((s, [, n]) => s + n, 0)
  const payments = result.repointed.paymentFees ?? 0
  return (
    <div className={cn(card, 'p-8 max-w-3xl')}>
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 flex items-center justify-center flex-shrink-0"><CheckCircle2 size={22} className="text-emerald-600" /></div>
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">Fusion effectuée</h2>
          <p className="text-sm text-zinc-500 mt-0.5">
            L’historique de « {plan.source.name} » est maintenant dans <strong className="text-zinc-800">« {plan.target.name} »</strong>.
            L’ancienne classe s’appelle désormais « {result.sourceRenamedTo} » et est désactivée.
          </p>
        </div>
      </div>
      <dl className="mt-6 grid sm:grid-cols-3 gap-3">
        {moved.map((g) => (
          <div key={g.id} className="rounded-xl bg-zinc-50 px-4 py-3">
            <dt className="text-[11px] text-zinc-500">{g.title}</dt>
            <dd className="text-sm font-semibold text-zinc-900 tabular-nums">{g.total.toLocaleString('fr-FR')} élément(s)</dd>
          </div>
        ))}
        {reunited > 0 && (
          <div className="rounded-xl bg-violet-50 px-4 py-3">
            <dt className="text-[11px] text-violet-700">Doublons réunis</dt>
            <dd className="text-sm font-semibold text-violet-900 tabular-nums">{reunited}</dd>
          </div>
        )}
        {payments > 0 && (
          <div className="rounded-xl bg-emerald-50 px-4 py-3">
            <dt className="text-[11px] text-emerald-700">Paiements reportés (montants inchangés)</dt>
            <dd className="text-sm font-semibold text-emerald-900 tabular-nums">{payments}</dd>
          </div>
        )}
      </dl>
      <p className="text-xs text-zinc-400 mt-5">Trace d’audit n° {result.auditLogId} — classe gardée, onglet Audit.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={`/admin/classes/${plan.target.id}`} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 text-sm text-white font-medium hover:bg-zinc-800">
          Ouvrir « {plan.target.name} » <ArrowRight size={14} />
        </Link>
        <Link href="/admin/classes" className="px-4 py-2 rounded-xl border border-zinc-200 text-sm text-zinc-600 hover:bg-zinc-50">Retour aux classes</Link>
      </div>
    </div>
  )
}

// ── Petits éléments ──────────────────────────────────────────────────────────

function SideCard({ title, tone, children }: { title: string; tone: 'source' | 'target'; children: React.ReactNode }) {
  return (
    <div className={cn(card, 'p-4 relative overflow-hidden')}>
      <span className={cn('absolute left-0 top-0 bottom-0 w-1', tone === 'source' ? 'bg-zinc-300' : 'bg-emerald-500')} />
      <p className={cn('text-[11px] font-semibold uppercase tracking-wide mb-1.5', tone === 'source' ? 'text-zinc-400' : 'text-emerald-700')}>{title}</p>
      {children}
    </div>
  )
}

function Badge({ tone, children }: { tone: 'violet' | 'zinc'; children: React.ReactNode }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md',
      tone === 'violet' ? 'bg-violet-50 text-violet-700' : 'bg-zinc-100 text-zinc-500',
    )}>{children}</span>
  )
}

function Check2({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2.5 text-xs text-zinc-700 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 accent-red-600" />
      <span>{children}</span>
    </label>
  )
}

function Notice({ tone, children }: { tone: 'amber' | 'red'; children: React.ReactNode }) {
  return (
    <div role="alert" className={cn(
      'rounded-xl px-4 py-3 text-xs flex gap-2 border',
      tone === 'amber' ? 'bg-amber-50 border-amber-100 text-amber-900' : 'bg-red-50 border-red-100 text-red-800',
    )}>
      <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" /> <span>{children}</span>
    </div>
  )
}

function Empty({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <Merge size={28} className="mx-auto text-zinc-300 mb-3" />
      <p className="text-sm font-medium text-zinc-700">{title}</p>
      {hint && <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

function SkeletonBlock({ rows = 4, label }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {label && <p className="flex items-center gap-2 text-sm text-zinc-500"><Loader2 size={14} className="animate-spin" /> {label}</p>}
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="h-10 rounded-xl bg-zinc-100 animate-pulse" />)}
    </div>
  )
}

function Forbidden({ sourceId }: { sourceId: number }) {
  return (
    <PageShell sourceId={sourceId}>
      <div className={cn(card, 'p-8 max-w-xl')}>
        <ShieldAlert size={24} className="text-zinc-400" />
        <h2 className="text-base font-semibold text-zinc-900 mt-3">Réservé aux administrateurs</h2>
        <p className="text-sm text-zinc-500 mt-1">La fusion de classes touche aux notes, aux présences et aux frais : seul un administrateur de l’école peut la lancer.</p>
      </div>
    </PageShell>
  )
}
