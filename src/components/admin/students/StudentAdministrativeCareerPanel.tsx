'use client'

import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  FileBadge,
  Loader2,
  Printer,
  RefreshCw,
  Route,
  Download,
} from 'lucide-react'
import {
  studentOrientationApi,
  type LeavingCertificateData,
  type OrientationRecommendation,
} from '@/lib/admin/api/student-orientation.api'
import { getApiErrorMessage } from '@/lib/api/client'
import { triggerBlobDownload } from '@/lib/download-blob'
import { POPUP_BLOCKED_MESSAGE, openBlankWindow } from '@/lib/browser/open-window'
import { cn } from '@/lib/utils'
import {
  PROFILE_BTN_ICON, PROFILE_BTN_SECONDARY, ProfileCard, ProfileEmpty, ProfileIcon, ProfileNotice, ProfilePill,
} from './profile-ui'
import { useToast } from '@/providers/toast-provider'
import { useAuth } from '@/providers/auth-provider'
import { hasWebRole, type UserRole } from '@/types/auth'

type Props = {
  studentId: number
  studentName?: string
  schoolName?: string
}

const CYCLE_LABELS: Record<string, string> = {
  EDUCATION_BASE: 'Éducation de base',
  HUMANITES: 'Humanités',
  MATERNELLE: 'Maternelle',
  PRIMAIRE: 'Primaire',
  SECONDAIRE: 'Secondaire',
}

const PATHWAY_LABELS: Record<string, string> = {
  SCIENTIFIQUE: 'Scientifique',
  LITTERAIRE: 'Littéraire',
  TECHNIQUE: 'Technique',
  COMMERCIALE: 'Commerciale',
  PEDAGOGIQUE: 'Pédagogique',
  UNIVERSITE: 'Université',
  INPP: 'INPP',
  CENTRE_FORMATION: 'Centre de formation',
  AUTRE: 'Autre',
}

function canManageOrientation(role?: UserRole | null): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN' || hasWebRole(role, 'DIRECTOR')
}

function labelCycle(cycle?: string | null): string {
  if (!cycle) return '—'
  return CYCLE_LABELS[cycle] ?? cycle.replace(/_/g, ' ')
}

function labelPathway(code?: string | null): string {
  if (!code) return '—'
  return PATHWAY_LABELS[code] ?? code.replace(/_/g, ' ')
}

function fmtPct(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return `${Number(value).toFixed(1)} %`
}

function fmtDate(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('fr-FR')
}

function termLabel(term: string): string {
  const map: Record<string, string> = {
    T1: '1er trim.',
    T2: '2e trim.',
    T3: '3e trim.',
    S1: '1er sem.',
    S2: '2e sem.',
  }
  return map[term] ?? term
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildLeavingCertificateHtml(
  cert: LeavingCertificateData,
  schoolName: string,
): string {
  const cursusRows = cert.cursus
    .map(
      (t) =>
        `<tr>
          <td>${escapeHtml(t.academicYear)}</td>
          <td>${escapeHtml(termLabel(t.term))}</td>
          <td>${escapeHtml(t.className ?? '—')}</td>
          <td>${escapeHtml(t.optionName ?? '—')}</td>
          <td style="text-align:right">${escapeHtml(fmtPct(t.finalPercentage))}</td>
          <td style="text-align:right">${t.classRank != null ? `${t.classRank}${t.classSize != null ? ` / ${t.classSize}` : ''}` : '—'}</td>
          <td>${escapeHtml(t.decision ?? '—')}</td>
        </tr>`,
    )
    .join('')

  const checks = cert.certificationChecks
    .map(
      (c) =>
        `<li><strong>${escapeHtml(c.code)}</strong> — ${c.ok ? 'OK' : 'À surveiller'} : ${escapeHtml(c.detail)}</li>`,
    )
    .join('')

  const rationale = (cert.orientation.rationale ?? [])
    .map((r) => `<li>${escapeHtml(r)}</li>`)
    .join('')

  const dob = cert.student.dateOfBirth
    ? new Date(cert.student.dateOfBirth).toLocaleDateString('fr-FR')
    : '—'

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Certificat de fréquentation — ${escapeHtml(cert.student.fullName)}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: "Times New Roman", Georgia, serif; color: #18181b; font-size: 12pt; line-height: 1.45; }
    h1 { font-size: 16pt; text-align: center; margin: 0 0 4pt; text-transform: uppercase; letter-spacing: 0.04em; }
    h2 { font-size: 11pt; margin: 18pt 0 6pt; border-bottom: 1px solid #d4d4d8; padding-bottom: 3pt; }
    .header { text-align: center; margin-bottom: 18pt; }
    .school { font-size: 13pt; font-weight: 700; }
    .muted { color: #52525b; font-size: 10pt; }
    .meta { margin: 12pt 0; }
    .meta p { margin: 2pt 0; }
    table { width: 100%; border-collapse: collapse; font-size: 10pt; margin-top: 6pt; }
    th, td { border: 1px solid #a1a1aa; padding: 4pt 6pt; vertical-align: top; }
    th { background: #f4f4f5; text-align: left; font-size: 9pt; text-transform: uppercase; }
    ul { margin: 4pt 0 0 16pt; padding: 0; }
    .seal { margin-top: 22pt; font-size: 9pt; color: #3f3f46; word-break: break-all; }
    .footer { margin-top: 28pt; display: flex; justify-content: space-between; font-size: 10pt; }
    .sign { width: 40%; text-align: center; }
    .sign .line { margin-top: 42pt; border-top: 1px solid #18181b; padding-top: 4pt; }
    @media print { .no-print { display: none !important; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="school">${escapeHtml(schoolName)}</div>
    <p class="muted">République Démocratique du Congo</p>
    <h1>Certificat de fréquentation</h1>
    <p class="muted">Attestation de sortie / fin de cursus · Année ${escapeHtml(cert.academicYear)}</p>
  </div>

  <div class="meta">
    <p>Je soussigné(e), Directeur / Préfet des études, certifie que :</p>
    <p><strong>${escapeHtml(cert.student.fullName)}</strong></p>
    <p>Matricule : <strong>${escapeHtml(cert.student.matricule)}</strong></p>
    <p>Né(e) le ${escapeHtml(dob)}${cert.student.placeOfBirth ? ` à ${escapeHtml(cert.student.placeOfBirth)}` : ''}</p>
    <p>a fréquenté régulièrement cet établissement${cert.entryYear ? ` depuis ${escapeHtml(cert.entryYear)}` : ''}
      (cycle : ${escapeHtml(labelCycle(cert.currentCycle))}).</p>
    <p>Moyenne globale pluriannuelle : <strong>${escapeHtml(fmtPct(cert.globalAveragePercentage))}</strong></p>
    <p>Conduite moyenne : <strong>${cert.conductAverage != null ? `${cert.conductAverage}/20` : '—'}</strong>
      · Application : <strong>${cert.applicationAverage != null ? `${cert.applicationAverage}/20` : '—'}</strong></p>
  </div>

  <h2>Parcours scolaire</h2>
  <table>
    <thead>
      <tr>
        <th>Année</th><th>Période</th><th>Classe</th><th>Option</th>
        <th>%</th><th>Rang</th><th>Décision</th>
      </tr>
    </thead>
    <tbody>${cursusRows || '<tr><td colspan="7">Aucun trimestre archivé</td></tr>'}</tbody>
  </table>

  <h2>Orientation recommandée</h2>
  <p>Option / filière : <strong>${escapeHtml(cert.orientation.suggestedOption ?? 'Non déterminée')}</strong>
    (${escapeHtml(labelPathway(cert.orientation.suggestedPathway ?? cert.orientation.suggestedPathwayCode))})</p>
  <p>Poursuite : <strong>${escapeHtml(labelPathway(cert.orientation.postSecondaryPathway ?? cert.orientation.postSecondaryPathwayCode))}</strong>
    · Confiance : ${escapeHtml(confidenceDisplay(cert.orientation.confidence))}</p>
  ${rationale ? `<ul>${rationale}</ul>` : ''}

  <h2>Contrôles de certification</h2>
  <ul>${checks || '<li>Aucun contrôle</li>'}</ul>

  <div class="seal">
    <div>N° certificat : ${cert.certificateId} · UUID : ${escapeHtml(cert.uuid)}</div>
    <div>Statut : ${escapeHtml(cert.validationStatus)} · Émis le ${escapeHtml(fmtDate(cert.generatedAt))}</div>
    <div>Jeton de vérification : ${escapeHtml(cert.verifyToken)}</div>
    <div>Empreinte : ${escapeHtml(cert.securityHash)}</div>
  </div>

  <div class="footer">
    <div class="sign"><div class="line">Cachet de l'établissement</div></div>
    <div class="sign"><div class="line">Signature du Directeur / Préfet</div></div>
  </div>
</body>
</html>`
}

function openPrintWindow(html: string): void {
  const win = openBlankWindow('width=900,height=1000')
  if (!win) throw new Error(POPUP_BLOCKED_MESSAGE)
  win.document.open()
  win.document.write(html)
  win.document.close()
  win.focus()
  setTimeout(() => {
    win.print()
  }, 250)
}

function confidenceDisplay(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const pct = value <= 1 ? value * 100 : value
  return `${pct.toFixed(0)} %`
}

export function StudentAdministrativeCareerPanel({
  studentId,
  studentName,
  schoolName = 'Établissement scolaire',
}: Props) {
  const toast = useToast()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const canWrite = canManageOrientation(user?.role)
  const printAnchorRef = useRef<HTMLDivElement | null>(null)

  const [latestOrientation, setLatestOrientation] =
    useState<OrientationRecommendation | null>(null)
  const [certificate, setCertificate] = useState<LeavingCertificateData | null>(null)
  const [persistValidated, setPersistValidated] = useState(false)

  const queryKey = useMemo(
    () => ['admin', 'students', studentId, 'career-profile'] as const,
    [studentId],
  )

  const careerQuery = useQuery({
    queryKey,
    queryFn: () => studentOrientationApi.getCareerProfile(studentId),
    enabled: studentId > 0,
    staleTime: 30_000,
  })

  const orientMutation = useMutation({
    mutationFn: () => studentOrientationApi.generateOrientation(studentId),
    onSuccess: async (data) => {
      setLatestOrientation(data)
      toast.success('Orientation calculée', data.suggestedOption ?? 'Profil mis à jour')
      await queryClient.invalidateQueries({ queryKey })
    },
    onError: (err) => toast.error('Orientation impossible', getApiErrorMessage(err)),
  })

  const certMutation = useMutation({
    mutationFn: () =>
      studentOrientationApi.issueLeavingCertificate(studentId, { persistValidated }),
    onSuccess: async (data) => {
      setCertificate(data)
      toast.success(
        persistValidated ? 'Certificat validé' : 'Certificat généré (brouillon)',
        `N° ${data.certificateId}`,
      )
      await queryClient.invalidateQueries({ queryKey })
    },
    onError: (err) => toast.error('Certificat impossible', getApiErrorMessage(err)),
  })

  const history = careerQuery.data?.history
  const profile = careerQuery.data?.profile
  const discipline = careerQuery.data?.discipline
  const orientationView = latestOrientation
  const suggestedOption =
    orientationView?.suggestedOption ?? profile?.suggestedOption ?? null
  const suggestedPathway =
    orientationView?.suggestedPathway ??
    orientationView?.suggestedPathwayCode ??
    profile?.suggestedPathway ??
    profile?.suggestedPathwayCode ??
    null
  const confidence =
    orientationView?.confidence ?? profile?.orientationConfidence ?? null
  const currentCycle =
    orientationView?.currentCycle ?? profile?.currentCycle ?? null
  const rationale =
    orientationView?.rationale ??
    (profile?.metadata &&
    typeof profile.metadata === 'object' &&
    Array.isArray((profile.metadata as { rationale?: unknown }).rationale)
      ? ((profile.metadata as { rationale: string[] }).rationale)
      : [])

  function handlePrintCertificate() {
    if (!certificate) return
    try {
      openPrintWindow(buildLeavingCertificateHtml(certificate, schoolName))
    } catch (err) {
      toast.error('Impression impossible', getApiErrorMessage(err))
    }
  }

  function handleDownloadCertificate() {
    if (!certificate) return
    const html = buildLeavingCertificateHtml(certificate, schoolName)
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const safeMat = certificate.student.matricule.replace(/[^a-zA-Z0-9_-]/g, '_')
    triggerBlobDownload(blob, `certificat-frequentation-${safeMat}.html`)
    toast.success('Fichier téléchargé', 'Ouvrez-le puis imprimez en PDF si besoin.')
  }

  return (
    <ProfileCard
      id="administrative-career"
      icon={Briefcase}
      tone="indigo"
      title="Orientation & parcours"
      subtitle={`Fiche d’orientation, profil carrière et certificat de fréquentation${studentName ? ` — ${studentName}` : ''}`}
      bodyClassName="space-y-6"
      action={
        <button
          type="button"
          onClick={() => void careerQuery.refetch()}
          className={PROFILE_BTN_ICON}
          title="Actualiser"
          aria-label="Actualiser"
        >
          <RefreshCw size={14} className={careerQuery.isFetching ? 'animate-spin' : ''} />
        </button>
      }
    >

      {careerQuery.isLoading ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-zinc-100" />)}
          </div>
          <div className="h-28 animate-pulse rounded-xl bg-zinc-100" />
        </div>
      ) : careerQuery.isError ? (
        <ProfileNotice tone="red">
          {getApiErrorMessage(careerQuery.error) || 'Profil carrière indisponible.'}
        </ProfileNotice>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile
              label="Cycle actuel"
              value={labelCycle(currentCycle)}
            />
            <StatTile
              label="Option recommandée"
              value={suggestedOption ?? 'Non calculée'}
              emphasize
            />
            <StatTile
              label="Confiance"
              value={confidenceDisplay(confidence)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-zinc-50/70 px-4 py-3 ring-1 ring-zinc-200/70">
              <p className={SUBTITLE}>Filière</p>
              <p className="text-sm font-medium text-zinc-800">{labelPathway(suggestedPathway)}</p>
              {orientationView?.postSecondaryPathway || orientationView?.postSecondaryPathwayCode ? (
                <p className="text-xs text-zinc-500 mt-1">
                  Poursuite :{' '}
                  {labelPathway(
                    orientationView.postSecondaryPathway ??
                      orientationView.postSecondaryPathwayCode,
                  )}
                </p>
              ) : null}
              {profile?.entryYear ? (
                <p className="text-xs text-zinc-500 mt-1">Entrée : {profile.entryYear}</p>
              ) : null}
              {profile?.lastComputedAt ? (
                <p className="text-xs text-zinc-400 mt-1">
                  Dernier calcul : {fmtDate(profile.lastComputedAt)}
                </p>
              ) : null}
            </div>
            <div className="rounded-xl bg-zinc-50/70 px-4 py-3 ring-1 ring-zinc-200/70">
              <p className={SUBTITLE}>Discipline</p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[11px] text-zinc-500">Conduite</p>
                  <p className="text-base font-bold tabular-nums text-zinc-900">
                    {discipline?.averageConductNote != null ? `${discipline.averageConductNote}/20` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Application</p>
                  <p className="text-base font-bold tabular-nums text-zinc-900">
                    {discipline?.averageApplicationNote != null ? `${discipline.averageApplicationNote}/20` : '—'}
                  </p>
                </div>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                Absences : {discipline?.totalAbsences ?? 0}
                {discipline?.unjustifiedAbsences
                  ? ` (${discipline.unjustifiedAbsences} NJ)`
                  : ''}
                {' · '}
                Sanctions : {discipline?.sanctionCount ?? 0}
                {discipline?.unresolvedSanctionCount
                  ? ` (${discipline.unresolvedSanctionCount} ouvertes)`
                  : ''}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Moyenne globale : {fmtPct(history?.globalAveragePercentage)}
                {history?.yearsCovered?.length
                  ? ` · ${history.yearsCovered.length} année(s)`
                  : ''}
              </p>
            </div>
          </div>

          {rationale.length > 0 && (
            <div className="rounded-xl bg-indigo-50/50 px-4 py-3 ring-1 ring-indigo-100">
              <p className={cn(SUBTITLE, 'text-indigo-700/80')}>Recommandations</p>
              <ul className="space-y-1.5">
                {rationale.map((line, i) => (
                  <li key={`${i}-${line.slice(0, 24)}`} className="flex gap-2 text-sm text-indigo-950">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-indigo-500" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(orientationView?.clusterScores?.length ?? 0) > 0 && (
            <div>
              <p className={SUBTITLE}>Scores par filière</p>
              <div className="overflow-x-auto rounded-xl border border-zinc-200/70">
                <table className="w-full text-xs">
                  <thead className="bg-zinc-50/80 text-[11px] text-zinc-500 uppercase tracking-wide">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Option</th>
                      <th className="text-right px-3 py-2 font-medium">Score</th>
                      <th className="text-right px-3 py-2 font-medium">Moy.</th>
                      <th className="text-right px-3 py-2 font-medium">N</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-50">
                    {orientationView!.clusterScores.map((c) => (
                      <tr key={c.code}>
                        <td className="px-3 py-2 font-medium text-zinc-800">{c.optionLabel}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-zinc-700">
                          <span className="inline-flex items-center justify-end gap-2">
                            <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-zinc-100 sm:block">
                              <span className="block h-full rounded-full bg-indigo-400" style={{ width: `${Math.max(0, Math.min(100, c.score))}%` }} />
                            </span>
                            <span className="font-semibold">{c.score.toFixed(1)}</span>
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-zinc-700">
                          {fmtPct(c.averagePercentage)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-zinc-500">
                          {c.sampleCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div>
            <p className={SUBTITLE}>Historique d&apos;orientation (trimestres)</p>
            {!history?.terms?.length ? (
              <ProfileEmpty icon={Route} message="Aucun trimestre délibéré ou archivé" hint="L’historique apparaît après les délibérations." />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-zinc-200/70 max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-zinc-50 text-[11px] text-zinc-500 uppercase tracking-wide sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Année</th>
                      <th className="text-left px-3 py-2 font-medium">Pér.</th>
                      <th className="text-left px-3 py-2 font-medium">Classe</th>
                      <th className="text-left px-3 py-2 font-medium">Option</th>
                      <th className="text-right px-3 py-2 font-medium">%</th>
                      <th className="text-left px-3 py-2 font-medium">Décision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-50">
                    {history.terms.map((t, idx) => (
                      <tr key={`${t.academicYear}-${t.term}-${t.deliberationId ?? idx}`}>
                        <td className="px-3 py-2 text-zinc-800">{t.academicYear}</td>
                        <td className="px-3 py-2 text-zinc-600">{termLabel(t.term)}</td>
                        <td className="px-3 py-2 text-zinc-700">{t.className ?? '—'}</td>
                        <td className="px-3 py-2 text-zinc-700">{t.optionName ?? '—'}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-zinc-900">
                          {fmtPct(t.finalPercentage)}
                        </td>
                        <td className="px-3 py-2">
                          {t.decision ? <ProfilePill tone="indigo">{t.decision}</ProfilePill> : <span className="text-zinc-400">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={!canWrite || orientMutation.isPending}
              onClick={() => void orientMutation.mutateAsync()}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm',
                canWrite
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50'
                  : 'bg-zinc-100 text-zinc-400 cursor-not-allowed',
              )}
              title={
                canWrite
                  ? 'Recalcule et enregistre le profil carrière'
                  : 'Réservé Admin / Préfet'
              }
            >
              {orientMutation.isPending ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Route size={13} />
              )}
              Recalculer l&apos;orientation
            </button>
          </div>

          <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                  <ProfileIcon icon={FileBadge} tone="indigo" size="sm" />
                  Certificat de fréquentation
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Attestation de sortie officielle (document scellé).
                </p>
              </div>
              {canWrite && (
                <label className="inline-flex items-center gap-2 text-xs text-zinc-600">
                  <input
                    type="checkbox"
                    checked={persistValidated}
                    onChange={(e) => setPersistValidated(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Valider à l&apos;émission
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!canWrite || certMutation.isPending}
                onClick={() => void certMutation.mutateAsync()}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm',
                  canWrite
                    ? 'bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50'
                    : 'bg-zinc-100 text-zinc-400 cursor-not-allowed',
                )}
              >
                {certMutation.isPending ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <FileBadge size={13} />
                )}
                Générer le certificat
              </button>
              {certificate && (
                <>
                  <button
                    type="button"
                    onClick={handlePrintCertificate}
                    className={PROFILE_BTN_SECONDARY}
                  >
                    <Printer size={13} /> Imprimer
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCertificate}
                    className={PROFILE_BTN_SECONDARY}
                  >
                    <Download size={13} /> Télécharger
                  </button>
                </>
              )}
            </div>

            {certificate && (
              <div
                ref={printAnchorRef}
                className="rounded-xl border border-zinc-200/70 bg-white p-4 text-sm space-y-3 shadow-sm"
              >
                <p className="font-semibold text-zinc-900">
                  {certificate.student.fullName}{' '}
                  <span className="font-normal text-zinc-500">
                    · {certificate.student.matricule}
                  </span>
                </p>
                <p className="text-xs text-zinc-600">
                  Année {certificate.academicYear}
                  {' · '}
                  Statut{' '}
                  <span
                    className={cn(
                      'font-semibold',
                      certificate.validationStatus === 'VALIDATED'
                        ? 'text-emerald-700'
                        : 'text-amber-700',
                    )}
                  >
                    {certificate.validationStatus === 'VALIDATED' ? 'Validé' : certificate.validationStatus === 'DRAFT' ? 'Brouillon' : certificate.validationStatus}
                  </span>
                  {' · '}
                  N° {certificate.certificateId}
                </p>
                <p className="text-xs text-zinc-600">
                  Orientation : {certificate.orientation.suggestedOption ?? '—'}
                  {' · '}
                  Moyenne : {fmtPct(certificate.globalAveragePercentage)}
                </p>
                <ul className="grid gap-1.5 sm:grid-cols-2">
                  {certificate.certificationChecks.map((c) => (
                    <li
                      key={c.code}
                      className={cn(
                        'flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-xs ring-1',
                        c.ok ? 'bg-emerald-50/60 text-emerald-900 ring-emerald-100' : 'bg-amber-50/70 text-amber-900 ring-amber-100',
                      )}
                    >
                      {c.ok
                        ? <CheckCircle2 size={13} className="mt-px shrink-0 text-emerald-600" />
                        : <AlertTriangle size={13} className="mt-px shrink-0 text-amber-600" />}
                      <span className="min-w-0"><span className="font-semibold">{c.code}</span> — {c.detail}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[10px] text-zinc-400 break-all">
                  Vérif. {certificate.verifyToken}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </ProfileCard>
  )
}

const SUBTITLE = 'mb-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400'

function StatTile({
  label,
  value,
  emphasize,
}: {
  label: string
  value: string
  emphasize?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-xl px-4 py-3 ring-1',
        emphasize ? 'bg-indigo-50 ring-indigo-100' : 'bg-zinc-50/80 ring-zinc-200/70',
      )}
    >
      <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400 mb-0.5">{label}</p>
      <p
        className={cn(
          'text-base font-bold truncate',
          emphasize ? 'text-indigo-700' : 'text-zinc-900',
        )}
        title={value}
      >
        {value}
      </p>
    </div>
  )
}
