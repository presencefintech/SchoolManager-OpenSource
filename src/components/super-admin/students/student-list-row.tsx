'use client'

import { memo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { directPhotoUrl } from '@/lib/student-card/asset-url'
import { formatStudentFullName, formatStudentInitials } from '@/lib/utils/student-name.util'
import { statusBadgeClass } from '@/components/super-admin/students/student-utils'
import { studentStatusLabel } from '@/lib/i18n/display-labels'
import type { StudentListItem } from '@/types/super-admin'

export interface StudentListRowProps {
  student: StudentListItem
  selected: boolean
  onSelect: (id: number) => void
  onHover?: (id: number) => void
}

/** Photo de l'élève ; initiales si absente ou illisible (jamais d'icône d'image cassée). */
function StudentAvatar({ photoUrl, initials }: { photoUrl?: string | null; initials: string }) {
  const src = photoUrl?.trim() ? directPhotoUrl(photoUrl.trim()) : null
  // Mémorise l'adresse en échec : une nouvelle photo (autre adresse) est de nouveau tentée
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showPhoto = src !== null && src !== failedSrc

  return (
    <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(src)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span className="text-xs font-semibold text-indigo-700">{initials}</span>
      )}
    </div>
  )
}

export const StudentListRow = memo(function StudentListRow({
  student,
  selected,
  onSelect,
  onHover,
}: StudentListRowProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(student.id)}
      onMouseEnter={() => onHover?.(student.id)}
      className={cn(
        'w-full text-left px-5 py-3.5 flex items-center gap-4 transition-colors cursor-pointer group',
        selected
          ? 'bg-indigo-50/80 ring-1 ring-inset ring-indigo-200'
          : 'hover:bg-zinc-50',
      )}
    >
      <StudentAvatar photoUrl={student.photoUrl} initials={formatStudentInitials(student)} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-zinc-800 truncate">
          {formatStudentFullName(student)}
        </p>
        <p className="text-xs text-zinc-400 truncate">
          {student.class?.name ?? '—'} · {student.matricule ?? 'Pas de matricule'}
        </p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className={cn('px-2 py-0.5 text-xs rounded-full ring-1', statusBadgeClass(student.status))}>
          {studentStatusLabel(student.status)}
        </span>
        {student.isPaymentLocked && (
          <span className="px-2 py-0.5 text-xs rounded-full bg-red-50 text-red-600 ring-1 ring-red-200">
            Verrouillé
          </span>
        )}
        <ChevronRight size={14} className="text-zinc-300 group-hover:text-indigo-400 transition-colors" />
      </div>
    </button>
  )
})
