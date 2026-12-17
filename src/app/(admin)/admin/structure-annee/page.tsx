'use client'

import { useAuth } from '@/providers/auth-provider'
import { GradingSchemesScreen } from '@/components/grading-schemes/GradingSchemesScreen'
import { canEditEducationLevels } from '@/lib/education-levels/education-levels.utils'

/** Structure de l'année de l'école (mêmes droits de modification que les niveaux RDC). */
export default function AdminGradingSchemesPage() {
  const { user } = useAuth()
  return <GradingSchemesScreen scope="school" canManage={canEditEducationLevels(user?.role)} />
}
