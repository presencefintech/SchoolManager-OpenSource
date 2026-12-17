import type { LockReason, MessagePurpose, MessagingChannelCode, SwitchCell, SwitchGrid, SwitchToggleBody } from './types'

/** Modèle d'affichage de la grille des interrupteurs (sans React, testé à part). */

export const CHANNELS: readonly { code: MessagingChannelCode; label: string; hint: string }[] = [
  { code: 'SMS', label: 'SMS', hint: 'Débite le solde SMS' },
  { code: 'WHATSAPP', label: 'WhatsApp', hint: 'Messages modèles Meta' },
  { code: 'PUSH', label: 'Push', hint: 'Application mobile' },
  { code: 'EMAIL', label: 'E-mail', hint: 'Boîtes de réception' },
]

const FAMILIES: { title: string; purposes: MessagePurpose[] }[] = [
  { title: 'Présence', purposes: ['PRESENCE_ARRIVAL_EXIT', 'PRESENCE_END_OF_DAY', 'PRESENCE_ABSENCE', 'PRESENCE_OTHER', 'STAFF_ATTENDANCE'] },
  { title: 'Finance', purposes: ['PAYMENT_RECEIPT', 'DEBT_REMINDER', 'FINANCE_OTHER'] },
  { title: 'Vie de l’école', purposes: ['SCHOOL_MESSAGE', 'REPORTS'] },
  { title: 'Accès & sécurité', purposes: ['AUTH_CODE', 'ACCOUNT_ACCESS', 'SECURITY_SYSTEM'] },
  { title: 'Autres', purposes: ['OTHER'] },
]

export type CellState = 'on' | 'off' | 'inherited-off' | 'locked'

export type GridRow = { purpose: MessagePurpose; label: string; warning: string | null; cells: SwitchCell[] }
export type GridGroup = { title: string; rows: GridRow[] }

function cellOf(grid: SwitchGrid, channel: MessagingChannelCode, purpose: SwitchCell['purpose']): SwitchCell {
  return (
    grid.cells.find((c) => c.channel === channel && c.purpose === purpose) ?? {
      channel,
      purpose,
      enabled: true,
      effective: true,
      lockedBy: null,
    }
  )
}

export function buildRows(grid: SwitchGrid, opts: { hideNotAdjustable?: boolean } = {}): GridGroup[] {
  const known = new Map(grid.purposes.map((p) => [p.code, p]))
  return FAMILIES.map((family) => ({
    title: family.title,
    rows: family.purposes
      .filter((code) => known.has(code))
      .filter((code) => !(opts.hideNotAdjustable && !known.get(code)!.adminAdjustable))
      .map((code) => ({
        purpose: code,
        label: known.get(code)!.label,
        warning: purposeWarning(code),
        cells: CHANNELS.map((ch) => cellOf(grid, ch.code, code)),
      })),
  })).filter((g) => g.rows.length > 0)
}

/** Ligne « tout le canal » (interrupteurs généraux). */
export function masterCells(grid: SwitchGrid): SwitchCell[] {
  return CHANNELS.map((ch) => cellOf(grid, ch.code, 'ALL'))
}

export function cellState(cell: SwitchCell): CellState {
  if (cell.lockedBy) return 'locked'
  if (!cell.enabled) return 'off'
  return cell.effective ? 'on' : 'inherited-off'
}

export function lockLabel(reason: LockReason): string | null {
  switch (reason) {
    case 'PLATFORM':
      return 'Désactivé par la plateforme'
    case 'SCHOOL_LIMIT':
      return 'Désactivé par la plateforme pour cette école'
    case 'NOT_ADJUSTABLE':
      return 'Réglé par la plateforme uniquement'
    default:
      return null
  }
}

export function purposeWarning(purpose: SwitchCell['purpose']): string | null {
  return purpose === 'AUTH_CODE' ? 'Couper = plus de connexion par numéro' : null
}

export function toggleBody(grid: SwitchGrid, cell: SwitchCell): SwitchToggleBody {
  return { level: grid.level, schoolId: grid.schoolId, channel: cell.channel, purpose: cell.purpose, enabled: !cell.enabled }
}

/** Par canal : types qui partent réellement / total, et état de l'interrupteur général. */
export function channelSummary(grid: SwitchGrid): { channel: MessagingChannelCode; active: number; total: number; master: boolean }[] {
  return CHANNELS.map((ch) => {
    const typed = grid.purposes.map((p) => cellOf(grid, ch.code, p.code))
    const master = cellOf(grid, ch.code, 'ALL')
    return {
      channel: ch.code,
      active: typed.filter((c) => c.effective).length,
      total: typed.length,
      master: master.enabled && master.effective,
    }
  })
}

/** Applique localement la réponse du serveur (mise à jour optimiste confirmée). */
export function applyCell(grid: SwitchGrid, updated: SwitchCell): SwitchGrid {
  return {
    ...grid,
    cells: grid.cells.map((c) => (c.channel === updated.channel && c.purpose === updated.purpose ? updated : c)),
  }
}

export type Confirmation = { title: string; description: string; impact: string[]; confirmLabel: string }

/** Coupures lourdes de conséquences : demander confirmation avant d'écrire. */
export function confirmationFor(grid: SwitchGrid, cell: SwitchCell): Confirmation | null {
  if (!cell.enabled) return null // rallumer : jamais de confirmation
  const scope =
    grid.level === 'PLATFORM'
      ? 'pour toutes les écoles'
      : grid.level === 'SCHOOL_LIMIT'
        ? 'pour cette école, sans que son admin puisse le rallumer'
        : 'pour votre école'
  const channel = CHANNELS.find((c) => c.code === cell.channel)!.label

  if (cell.purpose === 'ALL') {
    const noun = cell.channel === 'EMAIL' ? 'tous les e-mails' : cell.channel === 'PUSH' ? 'toutes les notifications push' : `tous les ${channel}`
    return {
      title: `Couper ${noun} ?`,
      description: `Plus aucun message ne partira par ${channel}, quel que soit son type.`,
      impact: [
        `Effet immédiat (au plus 30 secondes) ${scope}.`,
        'Les messages bloqués ne seront pas renvoyés quand vous rallumerez.',
        'Les autres canaux continuent de fonctionner.',
      ],
      confirmLabel: `Couper ${channel}`,
    }
  }
  if (cell.purpose === 'AUTH_CODE') {
    return {
      title: `Couper les codes de connexion par ${channel} ?`,
      description: 'Les parents et le personnel qui se connectent avec leur numéro ne recevront plus leur code.',
      impact: [`Couper = plus de connexion par numéro ${scope}.`, 'À réserver à un incident (fraude, coût anormal).'],
      confirmLabel: 'Couper quand même',
    }
  }
  return null
}
