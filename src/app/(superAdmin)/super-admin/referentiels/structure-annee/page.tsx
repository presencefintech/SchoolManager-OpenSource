'use client'

import { GradingSchemesScreen } from '@/components/grading-schemes/GradingSchemesScreen'

/** Modèle national de la structure de l'année : les écoles le copient puis saisissent leurs dates. */
export default function NationalGradingSchemesPage() {
  return <GradingSchemesScreen scope="national" canManage />
}
