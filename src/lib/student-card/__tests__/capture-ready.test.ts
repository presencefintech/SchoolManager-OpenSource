import { waitForImages, withHtml2CanvasBaselineFix } from '../capture-ready'

describe('waitForImages', () => {
  it("ne bloque pas l'export sur une image déjà en échec", async () => {
    const broken = {
      complete: true,
      naturalWidth: 0,
      decode: async () => {
        throw new Error('image illisible')
      },
    }
    const root = { querySelectorAll: () => [broken] } as unknown as HTMLElement

    await expect(
      Promise.race([
        waitForImages(root).then(() => 'terminé'),
        new Promise((resolve) => setTimeout(() => resolve('bloqué'), 50)),
      ]),
    ).resolves.toBe('terminé')
  })
})

type FakeStyle = { textContent: string; remove: () => void }

/** Document minimal : suit les <style> présents dans le head. */
function installFakeDocument() {
  const styles: FakeStyle[] = []
  ;(global as unknown as { document: unknown }).document = {
    createElement: () => {
      const style: FakeStyle = {
        textContent: '',
        remove: () => {
          styles.splice(styles.indexOf(style), 1)
        },
      }
      return style
    },
    head: { appendChild: (style: FakeStyle) => styles.push(style) },
  }
  return styles
}

describe('withHtml2CanvasBaselineFix', () => {
  afterEach(() => {
    delete (global as unknown as { document?: unknown }).document
  })

  it("cible uniquement l'image de mesure de html2canvas pendant la capture", async () => {
    const styles = installFakeDocument()

    const during = await withHtml2CanvasBaselineFix(async () => styles.map((s) => s.textContent))

    expect(during).toEqual(['body > div[style*="visibility: hidden"] > img { display: inline !important; }'])
  })

  it('retire le style après la capture et renvoie son résultat', async () => {
    const styles = installFakeDocument()

    await expect(withHtml2CanvasBaselineFix(async () => 'canvas')).resolves.toBe('canvas')

    expect(styles).toHaveLength(0)
  })

  it("retire le style même en cas d'erreur", async () => {
    const styles = installFakeDocument()

    await expect(
      withHtml2CanvasBaselineFix(async () => {
        throw new Error('capture impossible')
      }),
    ).rejects.toThrow('capture impossible')

    expect(styles).toHaveLength(0)
  })
})
