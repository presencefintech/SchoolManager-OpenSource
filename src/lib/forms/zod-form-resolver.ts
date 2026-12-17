import { zodResolver } from '@hookform/resolvers/zod'
import type { FieldValues, Resolver } from 'react-hook-form'
import type { z } from 'zod'

/**
 * Résolveur react-hook-form typé sur la sortie du schéma zod.
 *
 * Avec zod 4, un champ `z.preprocess(...)` a une entrée de type `unknown`, et
 * `zodResolver` (v5) type alors le formulaire sur cette entrée. Nos formulaires
 * manipulent déjà des valeurs du type de sortie (ids numériques, valeurs par
 * défaut appliquées), comme avec @hookform/resolvers v3 : ce helper garde ce
 * typage. La validation à l'exécution est strictement celle de `zodResolver`.
 */
export function zodOutputResolver<S extends z.ZodType<FieldValues, FieldValues>>(
  schema: S,
): Resolver<z.output<S>> {
  return zodResolver(schema) as unknown as Resolver<z.output<S>>
}
