'use client'

import { useAuth } from '@/providers/auth-provider'
import { SchoolCalendarScreen } from '@/components/school-calendar/SchoolCalendarScreen'
import { canEditSchoolCalendar } from '@/lib/admin/school-calendar/calendar.utils'

export default function AdminSchoolCalendarPage() {
  const { user } = useAuth()
  return <SchoolCalendarScreen eyebrow="Vie scolaire" canManage={canEditSchoolCalendar(user?.role)} />
}
