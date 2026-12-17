/**
 * Période de facturation des frais mensuels d'une année scolaire (mois de début / de fin).
 * Mêmes règles que le serveur : 1 à 12 mois, dans les deux années civiles de l'année scolaire.
 */

const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
]
const MONTHS_FR_SHORT = [
  'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
  'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
]

const MONTH_YEAR = /^(\d{4})-(0[1-9]|1[0-2])$/

export function formatMonthYear(monthYear: string, short = false): string {
  const m = MONTH_YEAR.exec(monthYear)
  if (!m) return monthYear
  const names = short ? MONTHS_FR_SHORT : MONTHS_FR
  return `${names[Number(m[2]) - 1]} ${m[1]}`
}

/** Années civiles d'une année scolaire « 2026-2027 » (repli : année courante et suivante). */
export function schoolYearSpan(label: string): [number, number] {
  const m = /(\d{4})\D+(\d{4})/.exec(label)
  if (m) return [Number(m[1]), Number(m[2])]
  const single = /(\d{4})/.exec(label)
  const start = single ? Number(single[1]) : new Date().getFullYear()
  return [start, start + 1]
}

/** Mois proposés : de janvier de la 1re année à décembre de la 2nde. */
export function billingMonthOptions(label: string): Array<{ value: string; label: string }> {
  const [first, last] = schoolYearSpan(label)
  const out: Array<{ value: string; label: string }> = []
  for (let y = first; y <= last; y++) {
    for (let mo = 1; mo <= 12; mo++) {
      const value = `${y}-${String(mo).padStart(2, '0')}`
      out.push({ value, label: formatMonthYear(value) })
    }
  }
  return out
}

/** Nombre de mois entre deux AAAA-MM inclus (0 si invalide ou inversé). */
export function billingMonthCount(start: string, end: string): number {
  const a = MONTH_YEAR.exec(start)
  const b = MONTH_YEAR.exec(end)
  if (!a || !b) return 0
  const n = (Number(b[1]) - Number(a[1])) * 12 + (Number(b[2]) - Number(a[2])) + 1
  return n > 0 ? n : 0
}

/** Message d'erreur si la période est invalide, sinon null. */
export function billingWindowError(start: string, end: string): string | null {
  const n = billingMonthCount(start, end)
  if (!MONTH_YEAR.test(start) || !MONTH_YEAR.test(end)) return 'Choisissez le mois de début et le mois de fin.'
  if (n === 0) return 'Le mois de fin doit être après le mois de début.'
  if (n > 12) return 'La période ne peut pas dépasser 12 mois.'
  return null
}
