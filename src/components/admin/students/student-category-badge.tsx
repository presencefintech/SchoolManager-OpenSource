'use client'

import { useCallback } from 'react'
import { Sparkles, Tag, UserCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useStudentCategoryUsage, useStudentProfileCategories } from '@/lib/hooks/admin/fee-creation'

const STANDARD = 'STANDARD'
const NEW_CODES = new Set(['NOUVEAU', 'NEW', 'NEW_STUDENT', 'NOUVEL', 'NOUVELLE'])

/** Tons doux (fond -50, bordure -200, texte -800) : contraste AA sur fond blanc. */
const EXTRA_TONES = [
  'bg-amber-50 text-amber-800 ring-amber-200',
  'bg-teal-50 text-teal-800 ring-teal-200',
  'bg-rose-50 text-rose-800 ring-rose-200',
  'bg-indigo-50 text-indigo-800 ring-indigo-200',
]

function toneFor(code: string): { cls: string; icon: typeof Tag } {
  const key = code.trim().toUpperCase()
  if (key === STANDARD) return { cls: 'bg-sky-50 text-sky-800 ring-sky-200', icon: UserCheck }
  if (NEW_CODES.has(key)) return { cls: 'bg-violet-50 text-violet-800 ring-violet-200', icon: Sparkles }
  const hash = [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  return { cls: EXTRA_TONES[hash % EXTRA_TONES.length], icon: Tag }
}

/**
 * Faut-il afficher la catégorie d'élève (Ancien, Nouveau…) ? Oui seulement si l'école
 * utilise des catégories (tarif ou élève hors catégorie par défaut). `labelFor` donne le
 * libellé à afficher, avec le nom réel de la catégorie par défaut (ex. « Ancien »).
 */
export function useStudentCategoryDisplay() {
  const usage = useStudentCategoryUsage()
  const show = usage.data?.enabled === true
  const { data: categories = [] } = useStudentProfileCategories({ enabled: show })
  const labelFor = useCallback(
    (code?: string | null, name?: string | null): string | null => {
      const key = (code ?? '').trim()
      if (!key && !name) return null
      const match = categories.find((c) => c.code.toUpperCase() === (key || STANDARD).toUpperCase())
      return match?.name ?? name ?? key
    },
    [categories],
  )
  return { show, labelFor }
}

export function StudentCategoryBadge({
  code, label, size = 'sm', className,
}: {
  code?: string | null
  label?: string | null
  size?: 'sm' | 'md'
  className?: string
}) {
  if (!label) return null
  const { cls, icon: Icon } = toneFor(code || STANDARD)
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full font-semibold ring-1 ring-inset',
        size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]',
        cls,
        className,
      )}
      title={`Catégorie d’élève : ${label}`}
    >
      <Icon className={cn('shrink-0', size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3')} aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  )
}
