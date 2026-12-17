'use client'

import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Save, RefreshCw, RotateCcw, Settings2, Palette, CalendarRange, Coins, ShieldCheck, ScanLine, BellRing,
  Clock, Lock, LogIn, LogOut, MapPin, Bell, Wallet, FileText, UserX, Timer, Globe2, WifiOff,
  CheckCircle2, AlertTriangle, Hand, QrCode, Nfc, ScanFace, Fingerprint, Satellite, Copy, Radar, Eye, CloudOff, SlidersHorizontal,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  SETTINGS_CARD, SETTINGS_INPUT, SETTINGS_LABEL, SettingsCard, SettingsField, SettingsToggleRow,
} from '@/components/admin/settings/settings-ui'
import { SchoolBrandingSettings } from '@/components/admin/settings/SchoolBrandingSettings'
import { FinanceCurrencySettings } from '@/components/admin/settings/FinanceCurrencySettings'
import { FeeBillingWindowSettings } from '@/components/admin/settings/FeeBillingWindowSettings'
import { SchoolMessagingSettings } from '@/components/admin/settings/SchoolMessagingSettings'
import { SchoolMessagingSwitches } from '@/components/admin/settings/SchoolMessagingSwitches'
import { StaffAccessSettings } from '@/components/admin/settings/StaffAccessSettings'
import { SchoolAcademicSettings } from '@/components/admin/settings/SchoolAcademicSettings'
import { useAttendanceSettings, useUpdateAttendanceSettings } from '@/lib/hooks/use-admin'
import {
  buildPatch,
  geofenceError,
  settingsToForm,
  type AttendanceFormState,
} from '@/lib/admin/attendance-settings-patch'
import type {
  AttendanceMethods,
  AttendanceScheduleSettings,
} from '@/types/admin'

function scheduleToMinutes(s: Pick<AttendanceScheduleSettings, 'startHour' | 'startMinute' | 'endHour' | 'endMinute'>) {
  return {
    start: s.startHour * 60 + s.startMinute,
    end: s.endHour * 60 + s.endMinute,
  }
}


type SettingsTab = 'identite' | 'annee' | 'devise' | 'acces' | 'pointage' | 'notifications' | 'envois'

const SETTINGS_TABS: { id: SettingsTab; label: string; description: string; icon: React.ElementType }[] = [
  { id: 'identite', label: 'Identité & visuels', description: 'Logo, coordonnées, documents PDF et thème du badge scolaire.', icon: Palette },
  { id: 'annee', label: 'Année & calendrier', description: 'Année en cours, trimestres et mois facturés pour les frais mensuels.', icon: CalendarRange },
  { id: 'devise', label: 'Devise & comptabilité', description: 'Devise d’affichage et tolérance de change des rapports.', icon: Coins },
  { id: 'acces', label: 'Accès & rôles', description: 'Ce que chaque rôle du personnel peut voir et faire, et les exceptions par personne.', icon: ShieldCheck },
  { id: 'pointage', label: 'Pointage & horaires', description: 'Modes de pointage, fenêtre de scan, contrôles et zone GPS.', icon: ScanLine },
  { id: 'notifications', label: 'Notifications & automatisation', description: 'Messages aux parents, absences automatiques et canaux d’envoi.', icon: BellRing },
  { id: 'envois', label: 'Envois', description: 'Ce qui part par SMS, WhatsApp, push et e-mail, type par type.', icon: SlidersHorizontal },
]

const METHOD_ICONS: Record<keyof AttendanceMethods, React.ElementType> = {
  manual: Hand,
  qrCode: QrCode,
  rfid: Nfc,
  facialRecognition: ScanFace,
  fingerprint: Fingerprint,
}

type ValidationToggleKey = 'requireGPS' | 'dualQrRequired' | 'enforceSchoolGeofence' | 'requireLiveness' | 'allowOffline'

const VALIDATION_RULES: { key: ValidationToggleKey; label: string; description?: string; icon: React.ElementType }[] = [
  { key: 'requireGPS', label: 'GPS requis', icon: Satellite },
  { key: 'dualQrRequired', label: 'Double QR obligatoire', description: 'Élève + établissement', icon: Copy },
  { key: 'enforceSchoolGeofence', label: 'Zone GPS de l’école', description: 'Refuse un pointage hors du périmètre', icon: Radar },
  { key: 'requireLiveness', label: 'Détection de vivacité', description: 'Vérifie qu’il s’agit d’une personne réelle', icon: Eye },
  { key: 'allowOffline', label: 'Mode hors ligne autorisé', icon: CloudOff },
]

/** Fuseaux proposés en un clic ; tout autre fuseau reste saisissable. */
const TIMEZONE_CHOICES = [
  { value: 'Africa/Kinshasa', label: 'Kinshasa', offset: 'UTC+1' },
  { value: 'Africa/Lubumbashi', label: 'Lubumbashi', offset: 'UTC+2' },
]

/** « HH:MM » → heures et minutes (null si invalide). */
function parseTime(value: string): { h: number; m: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (!match) return null
  return { h: Number(match[1]), m: Number(match[2]) }
}

function NumberField({
  label,
  value,
  onChange,
  hint,
  min,
  max,
  step,
  inputMode,
}: {
  label: string
  value: string | number
  onChange: (v: string) => void
  hint?: string
  min?: number
  max?: number
  step?: string
  inputMode?: 'decimal' | 'numeric'
}) {
  return (
    <SettingsField label={label} hint={hint}>
      <input
        type="text"
        inputMode={inputMode ?? (step === 'any' ? 'decimal' : 'numeric')}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(e.target.value)}
        className={cn(SETTINGS_INPUT, 'tabular-nums')}
      />
    </SettingsField>
  )
}

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

const METHOD_LABELS: Record<keyof AttendanceMethods, string> = {
  manual: 'Manuel (admin / enseignant)',
  qrCode: 'QR code',
  rfid: 'RFID / NFC',
  facialRecognition: 'Reconnaissance faciale',
  fingerprint: 'Empreinte digitale',
}

export default function SettingsPage() {
  const { data: settings, isLoading, refetch } = useAttendanceSettings()
  const updateSettings = useUpdateAttendanceSettings()

  const [form, setForm] = useState<AttendanceFormState | null>(null)
  const [dirty, setDirty] = useState(false)
  const [clientError, setClientError] = useState('')

  useEffect(() => {
    if (settings && !dirty) {
      setForm(settingsToForm(settings))
    }
  }, [settings, dirty])

  const patch = useMemo(() => {
    if (!settings || !form) return null
    return buildPatch(settings, form)
  }, [settings, form])

  const scheduleInvalid = useMemo(() => {
    if (!form) return false
    const { start, end } = scheduleToMinutes(form.scheduleSettings)
    return end <= start
  }, [form])

  const geoMessage = settings && form ? geofenceError(settings, form) : ''
  const hasPatch = patch != null && Object.keys(patch).length > 0
  const canSave =
    dirty &&
    hasPatch &&
    !geoMessage &&
    !(scheduleInvalid && patch?.scheduleSettings != null)

  const handleSave = () => {
    if (!patch || Object.keys(patch).length === 0) return
    if (geoMessage) {
      setClientError(geoMessage)
      return
    }
    if (scheduleInvalid && patch.scheduleSettings) {
      setClientError('La fin de fenêtre doit être après le début.')
      return
    }
    setClientError('')
    updateSettings.mutate(patch, {
      onSuccess: () => {
        setDirty(false)
        void refetch()
      },
    })
  }

  const handleReset = () => {
    if (settings) {
      setForm(settingsToForm(settings))
      setDirty(false)
      setClientError('')
    }
  }

  const updateForm = (updater: (prev: AttendanceFormState) => AttendanceFormState) => {
    setDirty(true)
    setClientError('')
    setForm((prev) => (prev ? updater(prev) : prev))
  }

  const updateSchedule = <K extends keyof AttendanceScheduleSettings>(
    key: K,
    value: AttendanceScheduleSettings[K],
  ) => {
    updateForm((f) => ({
      ...f,
      scheduleSettings: { ...f.scheduleSettings, [key]: value },
    }))
  }

  const [tab, setTab] = useState<SettingsTab>('identite')
  // Confirmation d'enregistrement affichée quelques secondes dans la barre du bas.
  const [savedFlash, setSavedFlash] = useState(false)
  useEffect(() => {
    if (!updateSettings.isSuccess) return
    setSavedFlash(true)
    const t = window.setTimeout(() => setSavedFlash(false), 4000)
    return () => window.clearTimeout(t)
  }, [updateSettings.isSuccess, updateSettings.submittedAt])
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.replace('#', '')
      if (SETTINGS_TABS.some((t) => t.id === h)) setTab(h as SettingsTab)
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
  }, [])
  function selectTab(next: SettingsTab) {
    setTab(next)
    window.history.replaceState(null, '', `#${next}`)
  }

  const attendanceTab = tab === 'pointage' || tab === 'notifications'
  const activeTab = SETTINGS_TABS.find((t) => t.id === tab) ?? SETTINGS_TABS[0]

  const attendanceLoading = (
    <div className={cn(SETTINGS_CARD, 'p-10 text-center')}>
      <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-zinc-300" />
      <p className="text-sm text-zinc-500">Chargement des paramètres…</p>
    </div>
  )

  return (
    <div className="min-h-full bg-gradient-to-b from-emerald-50/40 via-zinc-50 to-zinc-100/80 pb-24">
      {/* ── Bandeau ─────────────────────────────────────────────────────── */}
      <motion.div
        className="relative overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-500 text-white"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-teal-300/25 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '18px 18px' }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <Settings2 className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-100">Administration</p>
                <h1 className="mt-0.5 text-3xl font-bold tracking-tight">Paramètres de l’école</h1>
                <p className="mt-1 text-sm text-emerald-50/90">
                  Identité, année scolaire, finance, accès du personnel, pointage et notifications
                </p>
              </div>
            </div>
            {dirty && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-50 ring-1 ring-amber-200/40">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                Pointage : modifications non enregistrées
              </span>
            )}
          </div>
        </div>
      </motion.div>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* ── Onglets ───────────────────────────────────────────────────── */}
        <nav
          role="tablist"
          aria-label="Sections des paramètres"
          className="sticky top-0 z-20 flex gap-1 overflow-x-auto rounded-2xl border border-zinc-200/70 bg-white/90 p-1 shadow-sm backdrop-blur"
        >
          {SETTINGS_TABS.map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(t.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all',
                  active
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm'
                    : 'text-zinc-600 hover:bg-emerald-50/60 hover:text-emerald-800',
                )}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </button>
            )
          })}
        </nav>

        <div className="flex items-start gap-3 px-1">
          <activeTab.icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">{activeTab.label}</h2>
            <p className="text-sm text-zinc-500">{activeTab.description}</p>
          </div>
        </div>

        {tab === 'identite' && <SchoolBrandingSettings />}

        {tab === 'annee' && (
          <div className="space-y-6">
            <SchoolAcademicSettings />
            <FeeBillingWindowSettings />
          </div>
        )}

        {tab === 'devise' && <FinanceCurrencySettings />}

        {tab === 'acces' && <StaffAccessSettings />}
        {tab === 'envois' && <SchoolMessagingSwitches />}

        {tab === 'pointage' && (
          isLoading || !form ? attendanceLoading : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <SettingsCard
                icon={ScanLine}
                title="Modes de pointage"
                description="Au moins un mode doit rester actif."
              >
                <div className="divide-y divide-zinc-100">
                  {(Object.keys(METHOD_LABELS) as (keyof AttendanceMethods)[]).map((key) => (
                    <SettingsToggleRow
                      key={key}
                      icon={METHOD_ICONS[key]}
                      label={METHOD_LABELS[key]}
                      checked={form.methods[key]}
                      onChange={(v) =>
                        updateForm((f) => ({ ...f, methods: { ...f.methods, [key]: v } }))
                      }
                    />
                  ))}
                  <SettingsToggleRow
                    icon={WifiOff}
                    label="Synchronisation hors ligne"
                    description="Autoriser l'enregistrement différé côté mobile"
                    checked={form.offlineSyncEnabled}
                    onChange={(v) => updateForm((f) => ({ ...f, offlineSyncEnabled: v }))}
                  />
                </div>
              </SettingsCard>

              <SettingsCard
                icon={Clock}
                tone="sky"
                title="Horaires de scan"
                description="Fenêtre pendant laquelle les élèves sont pointés"
                action={
                  <span className="rounded-full bg-sky-50 px-2.5 py-1 font-mono text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
                    {pad2(form.scheduleSettings.startHour)}:{pad2(form.scheduleSettings.startMinute)}
                    {' → '}
                    {pad2(form.scheduleSettings.endHour)}:{pad2(form.scheduleSettings.endMinute)}
                  </span>
                }
              >
                <div className="grid grid-cols-2 gap-4">
                  <SettingsField label="Ouverture">
                    <input
                      type="time"
                      value={`${pad2(form.scheduleSettings.startHour)}:${pad2(form.scheduleSettings.startMinute)}`}
                      onChange={(e) => {
                        const t = parseTime(e.target.value)
                        if (!t) return
                        updateSchedule('startHour', t.h)
                        updateSchedule('startMinute', t.m)
                      }}
                      className={cn(SETTINGS_INPUT, 'font-mono tabular-nums')}
                    />
                  </SettingsField>
                  <SettingsField label="Fermeture">
                    <input
                      type="time"
                      value={`${pad2(form.scheduleSettings.endHour)}:${pad2(form.scheduleSettings.endMinute)}`}
                      onChange={(e) => {
                        const t = parseTime(e.target.value)
                        if (!t) return
                        updateSchedule('endHour', t.h)
                        updateSchedule('endMinute', t.m)
                      }}
                      className={cn(SETTINGS_INPUT, 'font-mono tabular-nums', scheduleInvalid && 'border-red-300 ring-2 ring-red-200')}
                    />
                  </SettingsField>
                  <div className="col-span-2">
                    <NumberField
                      label="Tolérance retard (minutes)"
                      value={form.scheduleSettings.lateToleranceMinutes}
                      min={0}
                      max={240}
                      onChange={(v) => updateSchedule('lateToleranceMinutes', Number(v))}
                      hint="Après cette durée, le pointage est marqué en retard."
                    />
                  </div>
                </div>
                {scheduleInvalid && (
                  <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 ring-1 ring-red-100">
                    La fin de fenêtre doit être après le début.
                  </p>
                )}
                <div className="mt-4 divide-y divide-zinc-100 border-t border-zinc-100 pt-4">
                  <SettingsToggleRow
                    icon={Lock}
                    label="Fenêtre stricte"
                    description="Les enseignants ne pourront pointer qu'entre l'ouverture et la fermeture."
                    checked={form.scheduleSettings.scanWindowStrict}
                    onChange={(v) => updateSchedule('scanWindowStrict', v)}
                  />
                  <SettingsToggleRow
                    icon={LogOut}
                    label="Autoriser le scan de sortie"
                    description="Un second scan le même jour enregistre la sortie et peut notifier les parents."
                    checked={form.scheduleSettings.exitScanEnabled}
                    onChange={(v) => updateSchedule('exitScanEnabled', v)}
                  />
                </div>
              </SettingsCard>

              <SettingsCard
                icon={ShieldCheck}
                tone="violet"
                title="Règles de validation"
                description="Contrôles appliqués à chaque pointage"
              >
                <div className="divide-y divide-zinc-100">
                  {VALIDATION_RULES.map(({ key, label, description, icon }) => (
                    <SettingsToggleRow
                      key={key}
                      icon={icon}
                      label={label}
                      description={description}
                      checked={form.validationRules[key]}
                      onChange={(v) =>
                        updateForm((f) => ({
                          ...f,
                          validationRules: { ...f.validationRules, [key]: v },
                        }))
                      }
                    />
                  ))}
                </div>
                <div className="mt-4 border-t border-zinc-100 pt-4">
                  <NumberField
                    label="Écart d’horloge max (secondes)"
                    value={Math.round(form.validationRules.maxClockSkewMs / 1000)}
                    onChange={(v) =>
                      updateForm((f) => ({
                        ...f,
                        validationRules: {
                          ...f.validationRules,
                          maxClockSkewMs: (Number(v) || Math.round(f.validationRules.maxClockSkewMs / 1000)) * 1000,
                        },
                      }))
                    }
                    hint="Tolérance entre l’heure de l’appareil et celle du serveur"
                  />
                </div>
              </SettingsCard>

              <SettingsCard
                icon={MapPin}
                tone="teal"
                title="Zone GPS de l’établissement"
                description="Périmètre autorisé pour le pointage sur place"
                action={
                  settings?.geofence?.configured ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Configurée
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                      <AlertTriangle className="h-3.5 w-3.5" /> À configurer
                    </span>
                  )
                }
              >
                <div className="grid grid-cols-2 gap-4">
                  <NumberField
                    label="Latitude"
                    value={form.geofenceLat}
                    step="any"
                    inputMode="decimal"
                    onChange={(v) => updateForm((f) => ({ ...f, geofenceLat: v }))}
                    hint="Ex. -4,3276 (Kinshasa)"
                  />
                  <NumberField
                    label="Longitude"
                    value={form.geofenceLng}
                    step="any"
                    inputMode="decimal"
                    onChange={(v) => updateForm((f) => ({ ...f, geofenceLng: v }))}
                    hint="Ex. 15,3136 (Kinshasa)"
                  />
                  <div className="col-span-2">
                    <NumberField
                      label="Rayon (km)"
                      value={form.geofenceRadiusKm}
                      step="any"
                      inputMode="decimal"
                      onChange={(v) => updateForm((f) => ({ ...f, geofenceRadiusKm: v }))}
                      hint="0,2 km par défaut"
                    />
                  </div>
                </div>
                {geoMessage && (
                  <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 ring-1 ring-red-100">{geoMessage}</p>
                )}
                {settings && !settings.geofence?.configured && !geoMessage && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
                    Zone GPS non configurée — nécessaire pour le pointage sur place.
                  </p>
                )}
              </SettingsCard>
            </div>
          )
        )}

        {tab === 'notifications' && (
          <div className="space-y-6">
            {isLoading || !form ? attendanceLoading : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <SettingsCard
                  icon={Bell}
                  tone="amber"
                  title="Notifications aux parents"
                  description="Messages envoyés automatiquement selon les pointages"
                >
                  <div className="divide-y divide-zinc-100">
                    <SettingsToggleRow
                      icon={LogIn}
                      label="Notifier à l'arrivée"
                      description="Push / in-app quand l'élève est pointé à l'arrivée"
                      checked={form.notificationSettings.parentPresenceNotificationsEnabled}
                      onChange={(v) =>
                        updateForm((f) => ({
                          ...f,
                          notificationSettings: { ...f.notificationSettings, parentPresenceNotificationsEnabled: v },
                        }))
                      }
                    />
                    <SettingsToggleRow
                      icon={LogOut}
                      label="Notifier à la sortie / fin de journée"
                      description="Sortie, ou notification automatique après la fermeture s’il n’y a pas de second scan"
                      checked={form.notificationSettings.parentDepartureNotificationsEnabled}
                      onChange={(v) =>
                        updateForm((f) => ({
                          ...f,
                          notificationSettings: { ...f.notificationSettings, parentDepartureNotificationsEnabled: v },
                        }))
                      }
                    />
                    <SettingsToggleRow
                      icon={Wallet}
                      label="Indicateur frais scolaires au guichet"
                      description="Mention discrète sur la carte de confirmation — ne bloque jamais l’entrée"
                      checked={form.notificationSettings.gateFinanceDisplayEnabled}
                      onChange={(v) =>
                        updateForm((f) => ({
                          ...f,
                          notificationSettings: { ...f.notificationSettings, gateFinanceDisplayEnabled: v },
                        }))
                      }
                    />
                    <SettingsToggleRow
                      icon={FileText}
                      label="Rapport de ponctualité quotidien"
                      description="PDF + e-mail à la direction chaque matin (≈ 09:00)"
                      checked={form.notificationSettings.dailyPunctualityReportEnabled}
                      onChange={(v) =>
                        updateForm((f) => ({
                          ...f,
                          notificationSettings: { ...f.notificationSettings, dailyPunctualityReportEnabled: v },
                        }))
                      }
                    />
                  </div>
                  {form.notificationSettings.dailyPunctualityReportEnabled && (
                    <SettingsField
                      className="mt-4 border-t border-zinc-100 pt-4"
                      label="Destinataires e-mail supplémentaires"
                      hint="Séparés par des virgules"
                    >
                      <input
                        type="text"
                        value={(form.notificationSettings.dailyPunctualityReportEmails ?? []).join(', ')}
                        onChange={(e) =>
                          updateForm((f) => ({
                            ...f,
                            notificationSettings: {
                              ...f.notificationSettings,
                              dailyPunctualityReportEmails: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            },
                          }))
                        }
                        placeholder="ex. direction@ecole.cd, etudes@ecole.cd"
                        className={SETTINGS_INPUT}
                      />
                    </SettingsField>
                  )}
                </SettingsCard>

                <SettingsCard
                  icon={UserX}
                  tone="rose"
                  title="Absences automatiques"
                  description="Élèves non pointés marqués absents après l’heure limite"
                >
                  <SettingsToggleRow
                    icon={Timer}
                    label="Marquer absent après l’heure limite"
                    description="Traitement automatique toutes les 15 minutes"
                    checked={form.absenceSettings.autoMarkEnabled}
                    onChange={(v) =>
                      updateForm((f) => ({
                        ...f,
                        absenceSettings: { ...f.absenceSettings, autoMarkEnabled: v },
                      }))
                    }
                  />
                  <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4">
                    <SettingsField label="Heure limite">
                      <input
                        type="time"
                        value={`${pad2(form.absenceSettings.cutoffHour)}:${pad2(form.absenceSettings.cutoffMinute)}`}
                        onChange={(e) => {
                          const t = parseTime(e.target.value)
                          if (!t) return
                          updateForm((f) => ({
                            ...f,
                            absenceSettings: { ...f.absenceSettings, cutoffHour: t.h, cutoffMinute: t.m },
                          }))
                        }}
                        className={cn(SETTINGS_INPUT, 'max-w-[10rem] font-mono tabular-nums')}
                      />
                    </SettingsField>
                    <div>
                      <span className={SETTINGS_LABEL}>Fuseau horaire</span>
                      <div className="flex flex-wrap gap-2">
                        {TIMEZONE_CHOICES.map((tz) => {
                          const selected = form.absenceSettings.timezone === tz.value
                          return (
                            <button
                              key={tz.value}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                updateForm((f) => ({
                                  ...f,
                                  absenceSettings: { ...f.absenceSettings, timezone: tz.value },
                                }))
                              }
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium ring-1 transition-colors',
                                selected
                                  ? 'bg-emerald-600 text-white ring-emerald-600 shadow-sm'
                                  : 'bg-white text-zinc-700 ring-zinc-200 hover:bg-emerald-50 hover:ring-emerald-200',
                              )}
                            >
                              <Globe2 className="h-3.5 w-3.5" />
                              {tz.label}
                              <span className={cn('font-mono text-[10px]', selected ? 'text-emerald-100' : 'text-zinc-400')}>{tz.offset}</span>
                            </button>
                          )
                        })}
                      </div>
                      <input
                        type="text"
                        aria-label="Autre fuseau horaire"
                        value={form.absenceSettings.timezone}
                        onChange={(e) =>
                          updateForm((f) => ({
                            ...f,
                            absenceSettings: { ...f.absenceSettings, timezone: e.target.value },
                          }))
                        }
                        placeholder="Autre (ex. Africa/Kinshasa)"
                        className={cn(SETTINGS_INPUT, 'mt-2 font-mono text-xs')}
                      />
                    </div>
                  </div>
                </SettingsCard>
              </div>
            )}

            <SchoolMessagingSettings />
          </div>
        )}
      </div>

      {/* ── Barre d'enregistrement du pointage ─────────────────────────── */}
      {attendanceTab && form && (dirty || clientError || updateSettings.isError || savedFlash) && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 px-4">
          <div className="pointer-events-auto mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white/95 px-4 py-3 shadow-lg ring-1 ring-black/5 backdrop-blur">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              {clientError || geoMessage ? (
                <>
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                  <span className="text-red-700">{clientError || geoMessage}</span>
                </>
              ) : updateSettings.isError ? (
                <>
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                  <span className="text-red-700">Erreur lors de la sauvegarde</span>
                </>
              ) : dirty ? (
                <>
                  <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                  <span className="font-medium text-zinc-800">Modifications non enregistrées</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="text-emerald-800">Paramètres sauvegardés</span>
                </>
              )}
            </div>
            <div className="flex gap-2">
              {dirty && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Annuler
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={!canSave || updateSettings.isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {updateSettings.isPending ? 'Sauvegarde…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
