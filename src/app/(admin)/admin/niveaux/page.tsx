'use client'

import { useAuth } from '@/providers/auth-provider'
import { EducationLevelsScreen } from '@/components/education-levels/EducationLevelsScreen'
import { canEditEducationLevels } from '@/lib/education-levels/education-levels.utils'

export default function AdminEducationLevelsPage() {
  const { user } = useAuth()
  return <EducationLevelsScreen canManage={canEditEducationLevels(user?.role)} />
}
