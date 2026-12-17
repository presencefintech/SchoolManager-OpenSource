'use client'

import { useAuth } from '@/providers/auth-provider'
import { SchoolCalendarScreen } from '@/components/school-calendar/SchoolCalendarScreen'
import { canEditSchoolCalendar } from '@/lib/admin/school-calendar/calendar.utils'

/** Le directeur tient le calendrier : il reçoit souvent le programme du promoteur. */
export default function DirectorSchoolCalendarPage() {
  const { user } = useAuth()
  return <SchoolCalendarScreen eyebrow="Direction" canManage={canEditSchoolCalendar(user?.role)} />
}
