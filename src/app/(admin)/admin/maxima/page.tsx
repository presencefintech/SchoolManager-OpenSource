'use client'

import { useAuth } from '@/providers/auth-provider'
import { SubjectMaximaScreen } from '@/components/subject-maxima/SubjectMaximaScreen'
import { canEditEducationLevels } from '@/lib/education-levels/education-levels.utils'

/** Maxima des matières par classe (mêmes droits de modification que la structure de l'année). */
export default function AdminSubjectMaximaPage() {
  const { user } = useAuth()
  return <SubjectMaximaScreen canManage={canEditEducationLevels(user?.role)} />
}
