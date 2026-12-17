import { EMPTY_QUEUE, type SheetQueue } from './sheet.utils'

/**
 * Notes pas encore envoyées, gardées dans le navigateur : elles survivent à une coupure de réseau,
 * à un rechargement de la page ou à une fermeture du navigateur.
 *
 * La clé contient l'utilisateur : sur l'ordinateur partagé de l'école, un enseignant ne voit ni
 * n'envoie jamais les notes en attente d'un autre.
 */

const PREFIX = 'cahier-de-cotes:v1'

export type QueuePage = { userId: number; classId: number; subjectId: number; gradingPeriodId: number }

export function queueKey(p: QueuePage): string {
  return `${PREFIX}:${p.userId}:${p.classId}:${p.subjectId}:${p.gradingPeriodId}`
}

function isQueue(v: unknown): v is Omit<SheetQueue, 'versions'> & { versions?: SheetQueue['versions'] } {
  const q = v as SheetQueue
  return !!q && Array.isArray(q.columns) && Array.isArray(q.cells) && Array.isArray(q.rejected)
}

export function loadQueue(p: QueuePage): SheetQueue {
  if (typeof window === 'undefined') return EMPTY_QUEUE
  try {
    const raw = window.localStorage.getItem(queueKey(p))
    if (!raw) return EMPTY_QUEUE
    const parsed: unknown = JSON.parse(raw)
    return isQueue(parsed) ? { ...parsed, versions: parsed.versions ?? {} } : EMPTY_QUEUE
  } catch {
    return EMPTY_QUEUE
  }
}

/** Retourne false si le navigateur refuse d'écrire (stockage plein ou bloqué). */
export function saveQueue(p: QueuePage, q: SheetQueue): boolean {
  if (typeof window === 'undefined') return false
  try {
    const key = queueKey(p)
    // Les versions ne servent que tant que des notes attendent : la grille rechargée les porte ensuite.
    if (q.columns.length === 0 && q.cells.length === 0 && q.rejected.length === 0) {
      window.localStorage.removeItem(key)
    } else {
      window.localStorage.setItem(key, JSON.stringify(q))
    }
    return true
  } catch {
    return false
  }
}
