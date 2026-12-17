import QRCode from 'qrcode'
import type { StudentCardData } from '@/types/student-card'
import { resolveCardQrPayload } from './utils'
import { validateQrPayload } from './validate-qr'
import { directPhotoUrl, normalizeAssetUrl } from './asset-url'

/** QR vectoriel : aucune image à décoder, donc rien à tronquer à l'affichage ni à l'export. */
export interface QrVector {
  /** Côté en modules, marge de silence comprise */
  size: number
  /** Suites horizontales de modules foncés */
  runs: Array<{ x: number; y: number; width: number }>
}

export interface StudentCardAssets {
  /** Source utilisable par le PDF (data-URL vérifiée, ou initiales) */
  photoSrc: string
  /** Adresse d'origine, affichée comme sur le profil ; null si l'élève n'a pas de photo */
  photoDisplaySrc: string | null
  /** Photo renseignée mais impossible à préparer pour le PDF */
  photoLoadFailed: boolean
  qr: QrVector | null
  logoSrc: string | null
  qrScannable: boolean
  qrValidationReason?: string
}

function initialsFromName(firstName: string, lastName: string): string {
  const a = firstName.trim()[0] ?? ''
  const b = lastName.trim()[0] ?? ''
  return (a + b).toUpperCase() || '?'
}

function avatarHue(firstName: string, lastName: string): number {
  return `${firstName}${lastName}`.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360
}

/** Avatar initiales en PNG data-URL (même rendu aperçu / PDF) */
export function createInitialsAvatarDataUrl(firstName: string, lastName: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = 240
  canvas.height = 300
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const hue = avatarHue(firstName, lastName)
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
  grad.addColorStop(0, `hsl(${hue} 45% 88%)`)
  grad.addColorStop(1, `hsl(${hue} 55% 62%)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 96px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(initialsFromName(firstName, lastName), canvas.width / 2, canvas.height / 2)

  return canvas.toDataURL('image/png')
}

export { normalizeAssetUrl, directPhotoUrl }

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

const IMAGE_LOAD_TIMEOUT_MS = 15_000

/** Charge et décode réellement l'image : un type « image/* » ne garantit pas un fichier lisible. */
async function decodeImage(src: string, crossOrigin = false): Promise<HTMLImageElement | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const image = new Image()
    if (crossOrigin) image.crossOrigin = 'anonymous'
    image.src = src
    await Promise.race([
      image.decode(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('délai dépassé')), IMAGE_LOAD_TIMEOUT_MS)
      }),
    ])
    return image.naturalWidth > 0 ? image : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Télécharge l'image en data-URL, seulement si le navigateur sait la décoder. */
async function fetchDecodableDataUrl(url: string): Promise<string | null> {
  try {
    const resolved = normalizeAssetUrl(url)
    if (resolved.startsWith('data:')) return (await decodeImage(resolved)) ? resolved : null

    let response = await fetch(resolved, { credentials: 'include' }).catch(() => null)
    // URL absolue cross-origin : CORS refuse credentials + wildcard → nouvel essai sans cookies
    if (!response?.ok) response = await fetch(resolved, { credentials: 'omit' })
    if (!response.ok) return null

    const blob = await response.blob()
    // Anciens fichiers parfois stockés avec un type générique : c'est le décodage qui tranche
    const typed = blob.type.startsWith('image/') ? blob : new Blob([blob], { type: 'image/jpeg' })
    const dataUrl = await blobToDataUrl(typed)
    return (await decodeImage(dataUrl)) ? dataUrl : null
  } catch {
    return null
  }
}

/** Second chemin : l'adresse d'origine, chargée directement comme sur le profil. */
async function loadDirectDataUrl(url: string): Promise<string | null> {
  const direct = directPhotoUrl(url)
  if (direct.startsWith('data:')) return null
  const image = await decodeImage(direct, true)
  if (!image) return null
  try {
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0)
    return canvas.toDataURL('image/jpeg', 0.92)
  } catch {
    return null
  }
}

const QR_ERROR_LEVEL = 'H' as const
const QR_MARGIN_MODULES = 2

export function buildQrVector(payload: string): QrVector {
  const { modules } = QRCode.create(payload, { errorCorrectionLevel: QR_ERROR_LEVEL })
  const runs: QrVector['runs'] = []
  for (let row = 0; row < modules.size; row += 1) {
    let col = 0
    while (col < modules.size) {
      if (!modules.get(row, col)) {
        col += 1
        continue
      }
      const start = col
      while (col < modules.size && modules.get(row, col)) col += 1
      runs.push({ x: start + QR_MARGIN_MODULES, y: row + QR_MARGIN_MODULES, width: col - start })
    }
  }
  return { size: modules.size + QR_MARGIN_MODULES * 2, runs }
}

/**
 * Prépare la carte. Chaque ressource est vérifiée ici : une photo illisible sur un chemin
 * reste récupérable par l'autre, et ne s'affiche jamais comme une icône d'image cassée.
 */
export async function prepareStudentCardAssets(data: StudentCardData): Promise<StudentCardAssets> {
  const qrPayload = resolveCardQrPayload(data.studentId, data.matricule, data.qrPayload)
  const qrCheck = validateQrPayload(qrPayload)
  const photoUrl = data.photoUrl?.trim() || null
  const logoUrl = data.schoolLogoUrl?.trim() || null

  const [exportPhoto, logoSrc] = await Promise.all([
    photoUrl
      ? fetchDecodableDataUrl(photoUrl).then((found) => found ?? loadDirectDataUrl(photoUrl))
      : Promise.resolve(null),
    logoUrl ? fetchDecodableDataUrl(logoUrl) : Promise.resolve(null),
  ])
  const qr = qrCheck.scannable ? buildQrVector(qrPayload) : null

  return {
    photoSrc: exportPhoto ?? createInitialsAvatarDataUrl(data.firstName, data.lastName),
    photoDisplaySrc: photoUrl ? directPhotoUrl(photoUrl) : null,
    photoLoadFailed: Boolean(photoUrl) && !exportPhoto,
    logoSrc,
    qr,
    qrScannable: qrCheck.scannable && qr !== null,
    qrValidationReason: qrCheck.reason,
  }
}
