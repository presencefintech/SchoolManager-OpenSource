export type ReminderChannel = 'whatsapp' | 'sms'

export type DeskReminderFilterRow = {
  studentName: string
  parentName: string | null
  className: string | null
  whatsappUrl: string | null
  smsUrl?: string | null
}

export function deskReminderShareUrl(digest: string | null | undefined): string | null {
  const text = digest?.trim()
  if (!text) return null
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

export function formatReminderDay(iso: string | null | undefined): string | null {
  if (!iso) return null
  const [year, month, day] = iso.split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
  })
}

export function filterDeskReminderRows<T extends DeskReminderFilterRow>(
  rows: T[],
  query: string,
  onlyMissingPhone: boolean,
): T[] {
  const needle = query.trim().toLowerCase()
  return rows.filter((row) => {
    if (onlyMissingPhone && (row.whatsappUrl || row.smsUrl)) return false
    if (!needle) return true
    return [row.studentName, row.parentName, row.className].some((value) =>
      value?.toLowerCase().includes(needle),
    )
  })
}

/** File d'un clic : l'API si elle est branchée, sinon les liens un par un. */
export function planBulkReminders<T extends { whatsappUrl: string | null }>(
  rows: T[],
  messagingReady: boolean,
): { mode: 'api' | 'queue'; reachable: T[]; missingPhone: T[] } {
  const reachable = rows.filter((row) => Boolean(row.whatsappUrl))
  const missingPhone = rows.filter((row) => !row.whatsappUrl)
  return {
    mode: messagingReady ? 'api' : 'queue',
    reachable,
    missingPhone,
  }
}

export type SelectableReminder = {
  studentId: number
  whatsappUrl: string | null
  smsUrl?: string | null
  preferredChannel?: ReminderChannel | null
}

/** Coche ou décoche toutes les lignes visibles (filtre courant). */
export function toggleVisibleSelection(visibleIds: readonly number[], selected: ReadonlySet<number>): Set<number> {
  const next = new Set(selected)
  const allOn = visibleIds.length > 0 && visibleIds.every((id) => next.has(id))
  if (allOn) {
    for (const id of visibleIds) next.delete(id)
    return next
  }
  for (const id of visibleIds) next.add(id)
  return next
}

export function planSelectedReminders<T extends SelectableReminder>(
  rows: readonly T[],
  selectedIds: ReadonlySet<number>,
  channelOverride: ReadonlyMap<number, ReminderChannel>,
): {
  reachable: Array<{ row: T; channel: ReminderChannel; url: string }>
  missingPhone: T[]
} {
  const reachable: Array<{ row: T; channel: ReminderChannel; url: string }> = []
  const missingPhone: T[] = []
  for (const row of rows) {
    if (!selectedIds.has(row.studentId)) continue
    const preferred = channelOverride.get(row.studentId) ?? row.preferredChannel ?? 'whatsapp'
    const channel: ReminderChannel = preferred === 'sms' ? 'sms' : 'whatsapp'
    const url = channel === 'sms' ? row.smsUrl ?? null : row.whatsappUrl
    if (!url) {
      missingPhone.push(row)
      continue
    }
    reachable.push({ row, channel, url })
  }
  return { reachable, missingPhone }
}

/** Ce que le serveur dit de la famille d'une ligne (liste guichet) ; absent d'un backend plus ancien. */
export type ReminderHistoryRow = {
  capReached?: boolean
  remindersLast30Days?: number
  lastReminderAt?: string | null
  promiseActive?: { id: number; promisedDate: string } | null
}

export type ReminderPressureTone = 'calm' | 'warn' | 'cap'

const DAY_MS = 24 * 60 * 60 * 1000

function sinceLabel(iso: string, now: Date): string {
  const days = Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / DAY_MS))
  if (days === 0) return 'aujourd’hui'
  if (days === 1) return 'hier'
  return `il y a ${days} jours`
}

/**
 * Relances déjà reçues par la famille : « 3 relances / 30 j · dernière il y a 2 jours ».
 * `warn` à une relance du plafond, `cap` plafond atteint. `null` si le serveur ne renvoie rien.
 */
export function reminderPressure(
  row: ReminderHistoryRow,
  maxPer30Days: number | null | undefined,
  now = new Date(),
): { label: string; tone: ReminderPressureTone } | null {
  if (row.remindersLast30Days == null) return null
  const used = row.remindersLast30Days
  const count = used === 0 ? 'Aucune relance sur 30 j' : `${used} relance${used > 1 ? 's' : ''} / 30 j`
  const last = row.lastReminderAt ? `dernière ${sinceLabel(row.lastReminderAt, now)}` : 'jamais relancée'
  const label = used === 0 && !row.lastReminderAt ? 'Jamais relancée' : `${count} · ${last}`
  if (row.capReached) return { label: `Plafond atteint · ${label}`, tone: 'cap' }
  if (maxPer30Days != null && used >= maxPer30Days - 1 && used > 0) return { label, tone: 'warn' }
  return { label, tone: 'calm' }
}

/** Avertissement avant un envoi groupé : familles au plafond ou en promesse. `null` si rien à signaler. */
export function bulkReminderWarning(rows: readonly ReminderHistoryRow[]): string | null {
  const capped = rows.filter((row) => row.capReached).length
  const promised = rows.filter((row) => row.promiseActive).length
  if (capped === 0 && promised === 0) return null
  const parts = [
    capped ? `${capped} famille${capped > 1 ? 's ont' : ' a'} déjà atteint le plafond de relances (l’envoi comptera quand même)` : null,
    promised ? `${promised} famille${promised > 1 ? 's ont' : ' a'} une promesse de paiement en cours` : null,
  ].filter(Boolean)
  return `${parts.join(' ; ')}.\n\nEnvoyer quand même ?`
}
