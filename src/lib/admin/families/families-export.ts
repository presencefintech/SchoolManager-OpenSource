/**
 * « Familles à vérifier » — export CSV et PDF de la liste chargée (côté navigateur).
 * Une ligne par signalement, dans l'ordre des onglets ; les écartés ne figurent que
 * s'ils sont affichés à l'écran.
 */
import { jsPDF } from 'jspdf'
import { exportRowsToCsv } from '@/lib/finance/export-csv'
import { triggerBlobDownload } from '@/lib/download-blob'
import {
  ANOMALY_CODES,
  CARD_HINT,
  SEVERITY_OF,
  TAB_LABEL,
  cardTitle,
  formatPhone,
  type FamilyAnomaly,
  type Severity,
} from '@/lib/admin/families/family-anomalies'

export const SEVERITY_LABEL: Record<Severity, string> = {
  blocking: 'Bloque les SMS',
  review: 'À vérifier',
  info: 'Format du numéro',
}

export type FamilyExportRow = {
  Gravité: string
  Type: string
  Signalement: string
  Explication: string
  Élèves: string
  Parents: string
  Statut: string
}

function studentLabel(s: FamilyAnomaly['students'][number]): string {
  return s.className ? `${s.name} (${s.className})` : s.name
}

function parentLabel(p: FamilyAnomaly['parents'][number]): string {
  const phone = formatPhone(p.phone)
  return phone ? `${p.name} ${phone}` : p.name
}

/** Lignes d'export, triées dans l'ordre des onglets (ordre du serveur conservé à l'intérieur). */
export function familyExportRows(items: FamilyAnomaly[]): FamilyExportRow[] {
  const rank = (a: FamilyAnomaly) => ANOMALY_CODES.indexOf(a.code)
  return [...items]
    .map((a, i) => ({ a, i }))
    .sort((x, y) => rank(x.a) - rank(y.a) || x.i - y.i)
    .map(({ a }) => ({
      Gravité: SEVERITY_LABEL[SEVERITY_OF[a.code]],
      Type: TAB_LABEL[a.code],
      Signalement: cardTitle(a),
      Explication: CARD_HINT[a.code],
      Élèves: a.students.map(studentLabel).join(' ; '),
      Parents: a.parents.map(parentLabel).join(' ; '),
      Statut: a.dismissed ? `Écarté : ${a.dismissed.reason}` : 'À traiter',
    }))
}

export function familiesExportFilename(ext: 'csv' | 'pdf', now = new Date()): string {
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return `familles-a-verifier-${d}.${ext}`
}

export function exportFamiliesCsv(items: FamilyAnomaly[]): void {
  exportRowsToCsv(familyExportRows(items), familiesExportFilename('csv'))
}

/** Les polices standard de jsPDF ne couvrent que le latin-1 : on remplace le reste. */
export function pdfSafe(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\xff]/g, '')
}

const MARGIN = 36
const LINE = 10
const CELL_PAD = 4

const COLUMNS: { key: keyof FamilyExportRow; title: string; weight: number }[] = [
  { key: 'Signalement', title: 'Signalement', weight: 2.2 },
  { key: 'Élèves', title: 'Élèves', weight: 2.6 },
  { key: 'Parents', title: 'Parents', weight: 2.2 },
  { key: 'Statut', title: 'Statut', weight: 1.2 },
]

/** PDF A4 paysage : un bloc par type de signalement, tableau paginé. */
export function buildFamiliesPdf(items: FamilyAnomaly[], now = new Date()): Blob {
  const rows = familyExportRows(items)
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  const pageW = pdf.internal.pageSize.getWidth()
  const pageH = pdf.internal.pageSize.getHeight()
  const usable = pageW - MARGIN * 2
  const total = COLUMNS.reduce((s, c) => s + c.weight, 0)
  const widths = COLUMNS.map((c) => (c.weight / total) * usable)
  const xs = widths.map((_, i) => MARGIN + widths.slice(0, i).reduce((s, w) => s + w, 0))

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(14)
  pdf.text(pdfSafe('Familles à vérifier'), MARGIN, MARGIN)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  pdf.setTextColor(113, 113, 122)
  pdf.text(
    pdfSafe(`Généré le ${now.toLocaleString('fr-FR')} · ${rows.length} signalement${rows.length > 1 ? 's' : ''}`),
    MARGIN,
    MARGIN + 14,
  )
  pdf.setTextColor(0, 0, 0)

  let y = MARGIN + 34

  const ensure = (h: number) => {
    if (y + h > pageH - MARGIN) {
      pdf.addPage()
      y = MARGIN
      return true
    }
    return false
  }

  const tableHeader = () => {
    pdf.setFillColor(244, 244, 245)
    pdf.rect(MARGIN, y, usable, 16, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(8)
    COLUMNS.forEach((c, i) => pdf.text(pdfSafe(c.title.toUpperCase()), xs[i] + CELL_PAD, y + 11))
    pdf.setFont('helvetica', 'normal')
    y += 16
  }

  if (rows.length === 0) {
    pdf.setFontSize(10)
    pdf.text(pdfSafe('Aucun signalement.'), MARGIN, y)
  }

  let currentType: string | null = null
  for (const row of rows) {
    if (row.Type !== currentType) {
      currentType = row.Type
      // Titre + en-tête + au moins une ligne sur la même page.
      ensure(6 + 26 + 16 + LINE * 3 + CELL_PAD * 2)
      y += 6
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(10)
      pdf.text(pdfSafe(`${row.Type} · ${row.Gravité}`), MARGIN, y + 8)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      pdf.setTextColor(113, 113, 122)
      pdf.text(pdfSafe(row.Explication), MARGIN, y + 19)
      pdf.setTextColor(0, 0, 0)
      y += 26
      tableHeader()
    }

    pdf.setFontSize(8)
    const cells = COLUMNS.map((c, i) =>
      row[c.key]
        .split(' ; ')
        .flatMap((part) => pdf.splitTextToSize(pdfSafe(part), widths[i] - CELL_PAD * 2) as string[]),
    )
    const h = Math.max(...cells.map((l) => l.length)) * LINE + CELL_PAD * 2
    if (ensure(h)) tableHeader()
    cells.forEach((lines, i) => pdf.text(lines, xs[i] + CELL_PAD, y + CELL_PAD + 7))
    pdf.setDrawColor(228, 228, 231)
    pdf.line(MARGIN, y + h, MARGIN + usable, y + h)
    y += h
  }

  const pages = pdf.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p)
    pdf.setFontSize(8)
    pdf.setTextColor(113, 113, 122)
    pdf.text(`${p} / ${pages}`, pageW - MARGIN, pageH - 16, { align: 'right' })
  }

  return pdf.output('blob')
}

export function exportFamiliesPdf(items: FamilyAnomaly[]): void {
  triggerBlobDownload(buildFamiliesPdf(items), familiesExportFilename('pdf'))
}
