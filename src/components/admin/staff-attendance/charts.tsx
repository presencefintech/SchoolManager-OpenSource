'use client'

import {
  PieChart, Pie, Cell, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer,
} from 'recharts'
import type { StaffDayCounts, StaffDayStatus, StaffReportRow } from '@/types/staff-attendance'

/**
 * Palette validée (dataviz skill — node scripts/validate_palette.js, --mode light) :
 * 6 slots, ordre fixe, pairlist adjacente PASS (worst CVD ΔE 7.8, secondary encoding =
 * légende avec libellés visibles, jamais la couleur seule). Dérivée des tons Tailwind déjà
 * utilisés partout ailleurs dans ce module (badges, calendrier) pour rester cohérente.
 */
const STATUS_CHART_COLOR: Partial<Record<StaffDayStatus, string>> = {
  PRESENT: '#059669',
  LATE: '#f59e0b',
  ABSENT: '#dc2626',
  ON_LEAVE: '#4f46e5',
  ON_MISSION: '#0284c7',
  REST: '#9333ea',
}

const STATUS_CHART_LABEL: Partial<Record<StaffDayStatus, string>> = {
  PRESENT: 'Présents',
  LATE: 'Retards',
  ABSENT: 'Absents',
  ON_LEAVE: 'Congés',
  ON_MISSION: 'Missions',
  REST: 'Repos',
}

/** Ordre fixe (jamais recalculé par valeur) — c'est lui qui garantit la séparation CVD. */
const STATUS_ORDER: StaffDayStatus[] = ['PRESENT', 'LATE', 'ABSENT', 'ON_LEAVE', 'ON_MISSION', 'REST']

function ChartTooltip({
  active,
  payload,
  unit = 'employé(s)',
}: {
  active?: boolean
  payload?: Array<{ value: number; name?: string; payload?: { name?: string } }>
  unit?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-slate-800/95 text-white rounded-lg px-3 py-2 shadow-lg text-xs border border-slate-700/50">
      <p className="text-slate-300 mb-0.5">{payload[0].payload?.name ?? payload[0].name}</p>
      <p className="font-bold tabular-nums">
        {payload[0].value.toLocaleString('fr-FR')} {unit}
      </p>
    </div>
  )
}

/** Donut des statuts du jour — onglet Jour. Centre : taux de présence (présents+missions / total pointable). */
export function StaffDayStatusDonut({ counts }: { counts: StaffDayCounts }) {
  const data = STATUS_ORDER
    .map((status) => ({ status, name: STATUS_CHART_LABEL[status] as string, value: counts[status] ?? 0, color: STATUS_CHART_COLOR[status] as string }))
    .filter((d) => d.value > 0)

  const total = data.reduce((acc, d) => acc + d.value, 0)
  const present = (counts.PRESENT ?? 0) + (counts.ON_MISSION ?? 0)
  const trackable = total - (counts.REST ?? 0)
  const rate = trackable > 0 ? Math.round((present / trackable) * 100) : 0

  if (data.length === 0) {
    return <p className="text-sm text-zinc-400 text-center py-10">Aucune donnée pour ce jour</p>
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-36 h-36">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={44} outerRadius={66} paddingAngle={3} dataKey="value" strokeWidth={0}>
              {data.map((d) => <Cell key={d.status} fill={d.color} />)}
            </Pie>
            <RechartsTooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-lg font-bold text-zinc-900 tabular-nums">{rate}%</span>
          <span className="text-[9px] text-zinc-400 uppercase tracking-wide">présence</span>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 mt-3">
        {data.map((d) => (
          <div key={d.status} className="flex items-center gap-1.5 text-xs text-zinc-600">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
            {d.name} <span className="font-semibold tabular-nums">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const REPORT_SERIES = [
  { key: 'present' as const, label: 'Présents', color: STATUS_CHART_COLOR.PRESENT as string },
  { key: 'late' as const, label: 'Retards', color: STATUS_CHART_COLOR.LATE as string },
  { key: 'absent' as const, label: 'Absents', color: STATUS_CHART_COLOR.ABSENT as string },
]

/** Comparaison Présents / Retards / Absents par employé sur le mois — onglet Rapport. Barres horizontales : noms longs. */
export function StaffMonthlyComparisonChart({ rows }: { rows: StaffReportRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-zinc-400 text-center py-10">Aucun employé actif</p>
  }

  const data = rows.map((r) => ({
    name: `${r.firstName} ${r.lastName}`,
    present: r.totals.present,
    late: r.totals.late,
    absent: r.totals.absent,
  }))
  const rowHeight = 30
  const height = Math.max(120, data.length * rowHeight + 20)

  return (
    <div>
      <div className="flex items-center gap-4 mb-2 px-1">
        {REPORT_SERIES.map((s) => (
          <div key={s.key} className="flex items-center gap-1.5 text-xs text-zinc-600">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
            {s.label}
          </div>
        ))}
      </div>
      <div className="max-h-[26rem] overflow-y-auto">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap={10}>
            <CartesianGrid strokeDasharray="1 0" stroke="#f4f4f5" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 10, fill: '#a1a1aa' }} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={120}
              tick={{ fontSize: 11, fill: '#52525b' }}
              tickLine={false}
              axisLine={false}
              interval={0}
            />
            <RechartsTooltip
              cursor={{ fill: '#fafafa' }}
              contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              formatter={(value: number, key: string) => [value, REPORT_SERIES.find((s) => s.key === key)?.label ?? key]}
            />
            {REPORT_SERIES.map((s) => (
              <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[0, 4, 4, 0]} maxBarSize={14} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export interface MonthlyTrendPoint {
  month: string
  label: string
  present: number
  late: number
  absent: number
}

/** Tendance mois par mois (totaux école, tous employés) — mêmes 3 couleurs validées que le rapport mensuel. */
export function StaffMonthlyTrendChart({ points }: { points: MonthlyTrendPoint[] }) {
  const hasData = points.some((p) => p.present > 0 || p.late > 0 || p.absent > 0)

  return (
    <div>
      <div className="flex items-center gap-4 mb-2 px-1">
        {REPORT_SERIES.map((s) => (
          <div key={s.key} className="flex items-center gap-1.5 text-xs text-zinc-600">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
            {s.label}
          </div>
        ))}
      </div>
      {!hasData && (
        <p className="text-xs text-zinc-400 text-center py-10">Pas encore assez d'historique pour une tendance.</p>
      )}
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#a1a1aa' }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 10, fill: '#a1a1aa' }} tickLine={false} axisLine={false} allowDecimals={false} />
          <RechartsTooltip
            contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
            formatter={(value: number, key: string) => [value, REPORT_SERIES.find((s) => s.key === key)?.label ?? key]}
          />
          {REPORT_SERIES.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={2}
              dot={{ r: 4, fill: s.color, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
