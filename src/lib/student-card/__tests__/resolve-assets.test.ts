import { buildQrVector, directPhotoUrl, prepareStudentCardAssets } from '../resolve-assets'
import type { StudentCardData } from '@/types/student-card'

/** Matrice 3×3 : modules foncés en (0,0), (0,1) et (2,2). */
const DARK = new Set(['0,0', '0,1', '2,2'])

jest.mock('qrcode', () => ({
  __esModule: true,
  default: {
    create: () => ({
      modules: { size: 3, get: (row: number, col: number) => (DARK.has(`${row},${col}`) ? 1 : 0) },
    }),
  },
}))

const base = {
  studentId: 1,
  firstName: 'Grace',
  lastName: 'Kabongo',
  matricule: 'M-1',
  qrPayload: '{"v":1,"studentId":1}',
  schoolName: 'École',
  financialStatus: 'current',
} as StudentCardData

const PHOTO_URL = 'https://api.exemple.test/api/v1/storage/o/presence/a.jpg'
const FETCHED_DATA_URL = 'data:image/jpeg;base64,eA=='
const DIRECT_DATA_URL = 'data:image/jpeg;base64,direct'
const browserGlobals = global as unknown as Record<string, unknown>

function stubFetch(response: { ok: boolean; type?: string }) {
  const fetchMock = jest.fn(async () => ({
    ok: response.ok,
    blob: async () => new Blob(['x'], { type: response.type ?? 'image/jpeg' }),
  }))
  browserGlobals.fetch = fetchMock
  return fetchMock
}

/** Le navigateur décode uniquement les sources pour lesquelles `decodable` répond vrai. */
function stubImage(decodable: (src: string) => boolean) {
  browserGlobals.Image = class {
    src = ''
    crossOrigin: string | null = null
    naturalWidth = 400
    naturalHeight = 500
    async decode() {
      if (!decodable(this.src)) throw new Error('image illisible')
    }
  }
}

describe('prepareStudentCardAssets — photo', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    browserGlobals.document = {
      createElement: () => ({
        getContext: () => ({
          drawImage: () => undefined,
          fillRect: () => undefined,
          fillText: () => undefined,
          createLinearGradient: () => ({ addColorStop: () => undefined }),
        }),
        toDataURL: () => DIRECT_DATA_URL,
      }),
    }
    browserGlobals.FileReader = class {
      result = FETCHED_DATA_URL
      onload: (() => void) | null = null
      readAsDataURL() {
        this.onload?.()
      }
    }
    stubImage(() => true)
  })

  afterEach(() => {
    delete browserGlobals.document
    delete browserGlobals.FileReader
    delete browserGlobals.Image
    global.fetch = originalFetch
  })

  it('photo lisible : prête pour le PDF, affichée par son adresse comme sur le profil', async () => {
    stubFetch({ ok: true })
    const assets = await prepareStudentCardAssets({ ...base, photoUrl: PHOTO_URL })
    expect(assets.photoDisplaySrc).toBe(PHOTO_URL)
    expect(assets.photoSrc).toBe(FETCHED_DATA_URL)
    expect(assets.photoLoadFailed).toBe(false)
  })

  it('téléchargement illisible : repli sur le chargement direct, sans perdre la photo', async () => {
    stubFetch({ ok: true })
    stubImage((src) => src === PHOTO_URL)
    const assets = await prepareStudentCardAssets({ ...base, photoUrl: PHOTO_URL })
    expect(assets.photoSrc).toBe(DIRECT_DATA_URL)
    expect(assets.photoDisplaySrc).toBe(PHOTO_URL)
    expect(assets.photoLoadFailed).toBe(false)
  })

  it('téléchargement refusé : repli sur le chargement direct', async () => {
    stubFetch({ ok: false })
    const assets = await prepareStudentCardAssets({ ...base, photoUrl: PHOTO_URL })
    expect(assets.photoSrc).toBe(DIRECT_DATA_URL)
    expect(assets.photoLoadFailed).toBe(false)
  })

  it('type générique mais vraie image : acceptée', async () => {
    stubFetch({ ok: true, type: 'application/octet-stream' })
    const assets = await prepareStudentCardAssets({ ...base, photoUrl: PHOTO_URL })
    expect(assets.photoSrc).toBe(FETCHED_DATA_URL)
    expect(assets.photoLoadFailed).toBe(false)
  })

  it("aucun chemin ne fournit l'image : signalé, l'adresse reste tentée à l'écran", async () => {
    stubFetch({ ok: false })
    stubImage(() => false)
    const assets = await prepareStudentCardAssets({ ...base, photoUrl: PHOTO_URL })
    expect(assets.photoLoadFailed).toBe(true)
    expect(assets.photoDisplaySrc).toBe(PHOTO_URL)
  })

  it('élève sans photo : initiales normales, pas de signalement', async () => {
    const fetchMock = stubFetch({ ok: true })
    const assets = await prepareStudentCardAssets({ ...base, photoUrl: null })
    expect(assets.photoDisplaySrc).toBeNull()
    expect(assets.photoLoadFailed).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('logo illisible : retiré plutôt que affiché cassé', async () => {
    stubFetch({ ok: true })
    stubImage(() => false)
    const assets = await prepareStudentCardAssets({ ...base, schoolLogoUrl: PHOTO_URL })
    expect(assets.logoSrc).toBeNull()
  })

  it('le QR ne dépend plus du décodage des images', async () => {
    stubFetch({ ok: false })
    stubImage(() => false)
    const assets = await prepareStudentCardAssets({ ...base, photoUrl: PHOTO_URL })
    expect(assets.qrScannable).toBe(true)
    expect(assets.qr?.runs.length).toBeGreaterThan(0)
  })
})

describe('buildQrVector', () => {
  it('regroupe les modules foncés et ajoute la marge de silence', () => {
    expect(buildQrVector('x')).toEqual({
      size: 7,
      runs: [
        { x: 2, y: 2, width: 2 },
        { x: 4, y: 4, width: 1 },
      ],
    })
  })
})

describe('directPhotoUrl', () => {
  it("garde l'adresse absolue, comme sur le profil", () => {
    expect(directPhotoUrl(PHOTO_URL)).toBe(PHOTO_URL)
  })

  it('garde les aperçus locaux', () => {
    expect(directPhotoUrl('blob:abc')).toBe('blob:abc')
    expect(directPhotoUrl('data:image/png;base64,AA')).toBe('data:image/png;base64,AA')
  })
})
