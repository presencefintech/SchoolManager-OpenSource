import { CARD_EXPORT_SCALE } from './card-layout'

export async function waitForDocumentFonts(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }
}

export async function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'))
  await Promise.all(
    images.map(async (img) => {
      // Déjà chargée, ou déjà en échec : onload ne se déclenchera plus
      if (img.complete) return
      if (typeof img.decode === 'function') {
        try {
          await img.decode()
          return
        } catch {
          /* fallback onload */
        }
      }
      await new Promise<void>((resolve) => {
        img.onload = () => resolve()
        img.onerror = () => resolve()
      })
    }),
  )
}

export async function waitForCardLayout(root: HTMLElement): Promise<void> {
  await waitForDocumentFonts()
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
  await waitForImages(root)
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

/**
 * html2canvas mesure la ligne de base du texte avec une image placée dans le document principal
 * (pas dans sa copie : `onclone` n'y peut rien). Le `img { display: block }` de Tailwind fausse
 * cette mesure : le texte descend et se fait couper par son cadre.
 */
const HTML2CANVAS_BASELINE_FIX_CSS =
  'body > div[style*="visibility: hidden"] > img { display: inline !important; }'

export async function withHtml2CanvasBaselineFix<T>(capture: () => Promise<T>): Promise<T> {
  const style = document.createElement('style')
  style.textContent = HTML2CANVAS_BASELINE_FIX_CSS
  document.head.appendChild(style)
  try {
    return await capture()
  } finally {
    style.remove()
  }
}

export function findStudentCardElement(
  source?: HTMLElement | null,
): HTMLElement | null {
  if (!source) return null
  if (source.classList.contains('student-card')) return source
  return source.querySelector<HTMLElement>('.student-card')
}

export { CARD_EXPORT_SCALE }
