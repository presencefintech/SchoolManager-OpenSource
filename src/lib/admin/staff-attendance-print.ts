import type { StaffDayBoard } from '@/types/staff-attendance'
import { STAFF_DAY_STATUS_LABEL, formatDateFr, formatInstantHHMM } from './staff-attendance.utils'

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Ouvre une feuille de présence imprimable du jour — pour affichage/signature papier. */
export function openStaffDaySheetPrint(day: StaffDayBoard) {
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) return
  try {
    w.opener = null
  } catch {
    /* ignore */
  }

  const rows = [...day.staff]
    .sort((a, b) => `${a.lastName}${a.firstName}`.localeCompare(`${b.lastName}${b.firstName}`))
    .map(
      (s) => `<tr>
        <td>${esc(s.lastName)} ${esc(s.firstName)}</td>
        <td>${esc(s.jobTitle ?? '—')}</td>
        <td class="num">${esc(formatInstantHHMM(s.day.arrivalAt))}</td>
        <td class="num">${esc(formatInstantHHMM(s.day.departureAt))}</td>
        <td>${esc(STAFF_DAY_STATUS_LABEL[s.day.status])}</td>
        <td class="sign"></td>
      </tr>`,
    )
    .join('')

  w.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Feuille de présence — ${esc(formatDateFr(day.date))}</title>
<style>
  body{font-family:system-ui,sans-serif;padding:24px;color:#18181b;font-size:12px}
  h1{font-size:18px;margin:0 0 4px} .meta{color:#71717a;margin-bottom:16px}
  table{width:100%;border-collapse:collapse} th,td{border:1px solid #e4e4e7;padding:6px 8px;text-align:left}
  th{background:#f4f4f5;font-size:11px;text-transform:uppercase;letter-spacing:.03em}
  .num{text-align:right;font-variant-numeric:tabular-nums}
  .sign{width:140px}
  @media print{body{padding:12px}}
</style></head><body>
  <h1>Feuille de présence du personnel</h1>
  <p class="meta">${esc(formatDateFr(day.date))} · Générée le ${new Date().toLocaleString('fr-FR')}</p>
  <table>
    <thead><tr><th>Nom</th><th>Fonction</th><th>Arrivée</th><th>Départ</th><th>Statut</th><th>Signature</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body></html>`)
  w.document.close()
  w.focus()
  w.print()
}
