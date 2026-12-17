'use client'

import { useParams } from 'next/navigation'
import { ClassMergeWizard } from '@/components/admin/classes/merge/class-merge-wizard'

/** Fusion de deux classes (ADMIN) : choix de la classe gardée, simulation, confirmation. */
export default function ClassMergePage() {
  const { id } = useParams<{ id: string }>()
  return <ClassMergeWizard sourceId={Number(id)} />
}
