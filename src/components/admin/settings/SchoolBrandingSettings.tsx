'use client'

import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle, Building2, Check, ChevronDown, FileText, CreditCard as IdCardIcon, ImagePlus, Loader2, Mail, MapPin,
  Palette, Phone, RotateCcw, Save, UserRound,
} from 'lucide-react'
import { useSchoolBranding, useUpdateSchoolBranding } from '@/lib/hooks/use-admin'
import { adminFilesApi } from '@/lib/admin/api/files.api'
import { getApiErrorMessage } from '@/lib/api/client'
import type { SchoolBranding } from '@/types/admin'
import {
  SCHOOL_CARD_THEME_PRESETS,
  themeFromPreset,
  resolveCardTheme,
  type SchoolCardTheme,
  type SchoolCardThemePreset,
} from '@/lib/student-card/card-theme'
import { cn } from '@/lib/utils'
import { SETTINGS_CARD, SETTINGS_INPUT, SETTINGS_LABEL, SettingsCard, SettingsField } from './settings-ui'

function resolveLogoPreviewUrl(logoUrl: string | null | undefined): string | null {
  if (!logoUrl?.trim()) return null
  if (logoUrl.startsWith('data:') || /^https?:\/\//i.test(logoUrl)) return logoUrl
  if (logoUrl.startsWith('/uploads/')) return `/api${logoUrl}`
  return logoUrl
}

const PRESET_KEYS = Object.keys(SCHOOL_CARD_THEME_PRESETS) as SchoolCardThemePreset[]

export function SchoolBrandingSettings() {
  const { data: branding, isLoading, isError, error, refetch } = useSchoolBranding()
  const updateBranding = useUpdateSchoolBranding()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState<Partial<SchoolBranding>>({})
  const [cardTheme, setCardTheme] = useState<SchoolCardTheme>(themeFromPreset('teal'))
  const [dirty, setDirty] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  useEffect(() => {
    if (branding && !dirty) {
      setForm({
        ...branding,
        documentAccentColorOverride: branding.documentAccentColorOverride,
      })
      setCardTheme(resolveCardTheme(branding.cardTheme))
    }
  }, [branding, dirty])

  const previewUrl = resolveLogoPreviewUrl(form.logoUrl)
  const loadError = isError ? getApiErrorMessage(error) : null

  async function handleLogoChange(file: File | null) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setUploadError('Format non supporté — utilisez PNG, JPG ou WebP.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Fichier trop volumineux — max 5 Mo.')
      return
    }

    setUploading(true)
    setUploadError(null)
    try {
      const uploaded = await adminFilesApi.upload(file, { folder: 'branding' })
      if (!uploaded.url) {
        throw new Error('URL du logo introuvable après upload.')
      }
      setDirty(true)
      setForm((current) => ({ ...current, logoUrl: uploaded.url }))
    } catch (err) {
      setUploadError(getApiErrorMessage(err))
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function applyPreset(preset: SchoolCardThemePreset) {
    setDirty(true)
    setCardTheme(themeFromPreset(preset))
  }

  function handleSave() {
    updateBranding.mutate(
      {
        address: form.address?.trim() || null,
        phone: form.phone?.trim() || null,
        email: form.email?.trim() || null,
        slogan: form.slogan?.trim() || null,
        devise: form.devise?.trim() || null,
        documentAccentColor: form.documentAccentColorOverride?.trim() || null,
        legalFooter: form.legalFooter?.trim() || null,
        city: form.city?.trim() || null,
        logoUrl: form.logoUrl ?? null,
        cardTheme,
      },
      { onSuccess: () => setDirty(false) },
    )
  }

  if (isLoading) {
    return (
      <div className={cn(SETTINGS_CARD, 'p-10 text-center')}>
        <Loader2 size={20} className="mx-auto mb-2 animate-spin text-zinc-300" />
        <p className="text-sm text-zinc-500">Chargement de l&apos;identité…</p>
      </div>
    )
  }

  const edit = (patch: Partial<SchoolBranding>) => {
    setDirty(true)
    setForm((current) => ({ ...current, ...patch }))
  }
  const accent = form.documentAccentColorOverride ?? branding?.documentAccentColor ?? cardTheme.headerTo

  return (
    <div className="space-y-6">
      {loadError ? (
        <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p>Impossible de charger l&apos;identité : {loadError}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-medium text-red-900 underline underline-offset-2"
            >
              Réessayer
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
        {/* ── Colonne formulaire ─────────────────────────────────────────── */}
        <div className="space-y-6 lg:col-span-3">
          <SettingsCard
            icon={Building2}
            title="Identité de l’établissement"
            description="Logo et coordonnées — repris sur les badges, reçus, rapports PDF, fiches d’inscription, attestations et e-mails."
          >
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading || updateBranding.isPending || !!loadError}
                  className="group relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 disabled:opacity-50"
                >
                  {previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewUrl} alt="Logo école" className="max-h-full max-w-full object-contain p-3" />
                  ) : uploading ? (
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-zinc-400 group-hover:text-emerald-600">
                      <ImagePlus size={24} />
                      <span className="text-[11px] font-semibold">Ajouter le logo</span>
                    </div>
                  )}
                  {previewUrl && !uploading && (
                    <span className="absolute inset-x-0 bottom-0 bg-zinc-900/60 py-1 text-center text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                      Changer
                    </span>
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleLogoChange(e.target.files?.[0] ?? null)}
                />
                <p className="mt-2 max-w-[8rem] text-[11px] text-zinc-400">PNG, JPG ou WebP · 5 Mo max</p>
                {uploadError ? <p className="mt-1 max-w-[9rem] text-[11px] text-red-600">{uploadError}</p> : null}
              </div>

              <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
                <SettingsField label="Nom de l’école" className="sm:col-span-2" hint="Modifiable par le support Presence">
                  <input
                    type="text"
                    value={form.name ?? ''}
                    readOnly
                    placeholder={loadError ? '—' : 'Chargement…'}
                    className={cn(SETTINGS_INPUT, 'bg-zinc-50 text-zinc-500')}
                  />
                </SettingsField>
                <SettingsField label="Adresse" className="sm:col-span-2">
                  <textarea
                    value={form.address ?? ''}
                    onChange={(e) => edit({ address: e.target.value })}
                    rows={2}
                    placeholder="Avenue ..., Commune, Ville"
                    disabled={!!loadError}
                    className={cn(SETTINGS_INPUT, 'resize-none')}
                  />
                </SettingsField>
                <SettingsField label={<span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> Ville</span>}>
                  <input
                    type="text"
                    value={form.city ?? ''}
                    onChange={(e) => edit({ city: e.target.value })}
                    disabled={!!loadError}
                    className={SETTINGS_INPUT}
                  />
                </SettingsField>
                <SettingsField label={<span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> Téléphone</span>}>
                  <input
                    type="text"
                    value={form.phone ?? ''}
                    onChange={(e) => edit({ phone: e.target.value })}
                    disabled={!!loadError}
                    className={SETTINGS_INPUT}
                  />
                </SettingsField>
                <SettingsField label={<span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> E-mail de contact</span>} className="sm:col-span-2">
                  <input
                    type="email"
                    value={form.email ?? ''}
                    onChange={(e) => edit({ email: e.target.value })}
                    placeholder="contact@ecole.cd"
                    disabled={!!loadError}
                    className={SETTINGS_INPUT}
                  />
                </SettingsField>
                <SettingsField label="Slogan" hint="Phrase courte — reçus, e-mails, rapports.">
                  <input
                    type="text"
                    value={form.slogan ?? ''}
                    onChange={(e) => edit({ slogan: e.target.value })}
                    placeholder="Excellence et discipline"
                    maxLength={120}
                    disabled={!!loadError}
                    className={SETTINGS_INPUT}
                  />
                </SettingsField>
                <SettingsField label="Devise scolaire" hint="Valeur de l’école — badges et en-têtes.">
                  <input
                    type="text"
                    value={form.devise ?? ''}
                    onChange={(e) => edit({ devise: e.target.value })}
                    placeholder="Savoir — Travail — Progrès"
                    maxLength={160}
                    disabled={!!loadError}
                    className={SETTINGS_INPUT}
                  />
                </SettingsField>
              </div>
            </div>
            {([form.address, form.city].some((v) => v?.trim()) || branding?.addressLine) ? (
              <p className="mt-4 rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-500 ring-1 ring-zinc-200/70">
                En-tête des documents :{' '}
                <span className="font-medium text-zinc-800">
                  {[form.address?.trim(), form.city?.trim()].filter(Boolean).join(', ') || branding?.addressLine}
                </span>
              </p>
            ) : null}
          </SettingsCard>

          <SettingsCard
            icon={FileText}
            tone="indigo"
            title="Documents PDF & reçus"
            description="Couleur d’accent et pied de page des reçus, rapports, fiches d’inscription et attestations (hors badge CR80)."
          >
            <div className="space-y-4">
              <div>
                <span className={SETTINGS_LABEL}>Couleur d’accent des documents</span>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-xl ring-1 ring-zinc-200" style={{ backgroundColor: accent }}>
                    <input
                      type="color"
                      value={accent}
                      disabled={!!loadError}
                      onChange={(e) => edit({ documentAccentColorOverride: e.target.value.toLowerCase() })}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      aria-label="Choisir la couleur d’accent"
                    />
                  </label>
                  <input
                    type="text"
                    value={form.documentAccentColorOverride ?? ''}
                    placeholder={`Défaut : ${cardTheme.headerTo}`}
                    disabled={!!loadError}
                    onChange={(e) => edit({ documentAccentColorOverride: e.target.value })}
                    className={cn(SETTINGS_INPUT, 'w-40 font-mono text-xs')}
                  />
                  <button
                    type="button"
                    disabled={!!loadError}
                    onClick={() => edit({ documentAccentColorOverride: null })}
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Couleur du thème
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Vide = couleur du thème du badge (<span className="font-mono">{branding?.documentAccentColor ?? cardTheme.headerTo}</span>).
                </p>
              </div>
              <SettingsField
                label="Pied de page légal"
                hint="En bas des reçus, rapports Z, synthèses, registres d’appel, fiches d’inscription et attestations."
              >
                <textarea
                  value={form.legalFooter ?? ''}
                  onChange={(e) => edit({ legalFooter: e.target.value })}
                  rows={3}
                  maxLength={500}
                  placeholder="Ex. École X — RCCM… · document officiel · ne pas modifier."
                  disabled={!!loadError}
                  className={cn(SETTINGS_INPUT, 'resize-none')}
                />
              </SettingsField>
              {/* Mini aperçu d'un en-tête de reçu */}
              <div className="overflow-hidden rounded-xl border border-zinc-200">
                <div className="h-1.5" style={{ backgroundColor: accent }} />
                <div className="flex items-center justify-between gap-3 bg-white px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold uppercase tracking-wide" style={{ color: accent }}>
                      {form.name || 'Votre établissement'}
                    </p>
                    <p className="truncate text-[10px] text-zinc-500">
                      {[form.address?.trim(), form.city?.trim()].filter(Boolean).join(', ') || 'Adresse'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold text-white" style={{ backgroundColor: accent }}>
                    REÇU
                  </span>
                </div>
                {form.legalFooter?.trim() && (
                  <p className="truncate border-t border-zinc-100 bg-zinc-50 px-4 py-1.5 text-[9px] text-zinc-500">{form.legalFooter}</p>
                )}
              </div>
            </div>
          </SettingsCard>
        </div>

        {/* ── Colonne aperçu badge ───────────────────────────────────────── */}
        <div className="lg:col-span-2 lg:sticky lg:top-20">
          <SettingsCard
            icon={IdCardIcon}
            tone="teal"
            title="Badge scolaire (CR80)"
            description="Thème appliqué à l’aperçu, au PDF téléchargé et aux feuilles A4."
          >
            {/* Aperçu au format carte bancaire 85,6 × 54 mm */}
            <div className="rounded-2xl bg-gradient-to-br from-zinc-100 to-zinc-50 p-4 ring-1 ring-zinc-200/70">
              <div
                className="relative mx-auto aspect-[85.6/54] w-full max-w-[320px] overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-black/10"
              >
                <div
                  className="flex h-[34%] items-center gap-2 px-3"
                  style={{ background: `linear-gradient(115deg, ${cardTheme.headerFrom}, ${cardTheme.headerTo})` }}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/90 ring-1" style={{ ['--tw-ring-color' as string]: cardTheme.accent }}>
                    {previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={previewUrl} alt="" className="h-full w-full object-contain p-0.5" />
                    ) : (
                      <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-bold uppercase tracking-wide text-white">
                      {form.name || 'Votre établissement'}
                    </p>
                    <p className="truncate text-[8px] italic text-white/85">
                      {form.devise ? `« ${form.devise} »` : form.slogan || 'Badge scolaire'}
                    </p>
                  </div>
                </div>
                <div className="flex h-[66%] gap-3 px-3 py-2.5">
                  <div className="aspect-[3/4] h-full shrink-0 rounded-md bg-zinc-100 ring-2" style={{ ['--tw-ring-color' as string]: cardTheme.accent }}>
                    <div className="flex h-full items-center justify-center text-zinc-300">
                      <UserRound className="h-6 w-6" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1 pt-0.5">
                    <div className="h-2 w-4/5 rounded bg-zinc-800/80" />
                    <div className="h-1.5 w-3/5 rounded bg-zinc-300" />
                    <div className="h-1.5 w-2/5 rounded bg-zinc-300" />
                    <span className="mt-1 inline-block rounded px-1.5 py-px text-[8px] font-bold" style={{ backgroundColor: cardTheme.accentSoft, color: cardTheme.ink }}>
                      7ème EB GEN
                    </span>
                  </div>
                  <div className="grid h-12 w-12 shrink-0 grid-cols-4 gap-px self-end rounded-sm bg-white p-0.5 ring-1 ring-zinc-200">
                    {Array.from({ length: 16 }).map((_, i) => (
                      <span key={i} className={cn('rounded-[1px]', [0, 1, 3, 4, 6, 9, 10, 12, 13, 15].includes(i) ? 'bg-zinc-800' : 'bg-transparent')} />
                    ))}
                  </div>
                </div>
                <span
                  className="absolute bottom-0 left-0 right-0 h-1"
                  style={{ backgroundColor: cardTheme.accent }}
                  aria-hidden
                />
              </div>
              <p className="mt-2 text-center text-[10px] text-zinc-400">Aperçu indicatif · format 85,6 × 54 mm</p>
            </div>

            <div className="mt-5">
              <span className={SETTINGS_LABEL}>Thème</span>
              <div className="grid grid-cols-3 gap-2">
                {PRESET_KEYS.map((key) => {
                  const preset = SCHOOL_CARD_THEME_PRESETS[key]
                  const selected = cardTheme.preset === key
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!!loadError}
                      onClick={() => applyPreset(key)}
                      aria-pressed={selected}
                      className={cn(
                        'relative rounded-xl border p-2 text-left transition-all disabled:opacity-50',
                        selected
                          ? 'border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-200'
                          : 'border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm',
                      )}
                    >
                      {selected && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <div
                        className="mb-1.5 h-6 rounded-md"
                        style={{ background: `linear-gradient(115deg, ${preset.headerFrom}, ${preset.headerTo})` }}
                      />
                      <p className="truncate text-[11px] font-semibold text-zinc-800">{preset.label}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            <details className="group mt-4 rounded-xl border border-zinc-200 px-3 py-2">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-medium text-zinc-700">
                <Palette className="h-4 w-4 text-zinc-400" />
                Couleurs personnalisées
                <ChevronDown className="ml-auto h-4 w-4 text-zinc-400 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-3">
                {(
                  [
                    ['headerFrom', 'En-tête (début)'],
                    ['headerTo', 'En-tête (fin)'],
                    ['accent', 'Accent'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center gap-3">
                    <label className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg ring-1 ring-zinc-200" style={{ backgroundColor: cardTheme[key] }}>
                      <input
                        type="color"
                        value={cardTheme[key]}
                        disabled={!!loadError}
                        onChange={(e) => {
                          setDirty(true)
                          setCardTheme((t) => ({ ...t, [key]: e.target.value }))
                        }}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        aria-label={label}
                      />
                    </label>
                    <span className="w-28 shrink-0 text-xs text-zinc-600">{label}</span>
                    <input
                      type="text"
                      value={cardTheme[key]}
                      disabled={!!loadError}
                      onChange={(e) => {
                        const v = e.target.value.trim()
                        if (/^#[0-9a-fA-F]{6}$/.test(v)) {
                          setDirty(true)
                          setCardTheme((t) => ({ ...t, [key]: v.toLowerCase() }))
                        }
                      }}
                      className={cn(SETTINGS_INPUT, 'min-w-0 font-mono text-xs')}
                    />
                  </div>
                ))}
              </div>
            </details>
          </SettingsCard>
        </div>
      </div>

      {/* ── Barre d'enregistrement de l'identité ───────────────────────── */}
      {dirty && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 px-4">
          <div className="pointer-events-auto mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white/95 px-4 py-3 shadow-lg ring-1 ring-black/5 backdrop-blur">
            <span className="flex items-center gap-2 text-sm font-medium text-zinc-800">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Identité : modifications non enregistrées
            </span>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={!dirty || updateBranding.isPending || uploading || !!loadError}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              {updateBranding.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Enregistrer l&apos;identité
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
