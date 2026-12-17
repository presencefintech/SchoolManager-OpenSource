import { apiClient } from '@/lib/api/client'
import type {
  OptionRef, SectionRef, StructureImpact, StructureKind, StructureMergePreview, StructureTreeSection, StructureUsage,
} from '@/types/admin'

function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[]
  const wrapped = data as { data?: T[] }
  return wrapped?.data ?? []
}

function asSections(data: unknown): SectionRef[] {
  return asList<SectionRef>(data).map((s) => ({
    ...s,
    id: Number(s.id),
    name: String(s.name ?? ''),
    code: s.code ?? null,
    requiresOption: typeof s.requiresOption === 'boolean' ? s.requiresOption : undefined,
  })).filter((s) => Number.isFinite(s.id) && s.id > 0)
}

export const structureApi = {
  listSections: () =>
    apiClient.get('/admin/structure/sections').then((r) => asSections(r.data)),

  createSection: (payload: { name: string; code?: string }) =>
    apiClient.post('/admin/structure/sections', payload).then((r) => {
      const s = (r.data?.data ?? r.data) as SectionRef
      return {
        ...s,
        id: Number(s.id),
        name: String(s.name ?? ''),
        code: s.code ?? null,
        requiresOption: typeof s.requiresOption === 'boolean' ? s.requiresOption : undefined,
      }
    }),

  listOptions: (sectionId?: number) =>
    apiClient
      .get('/admin/structure/options', { params: sectionId ? { sectionId } : undefined })
      .then((r) => asList<OptionRef>(r.data)),

  createOption: (payload: { sectionId: number; name: string; code?: string }) =>
    apiClient.post('/admin/structure/options', payload).then((r) => (r.data?.data ?? r.data) as OptionRef),

  getTree: () =>
    apiClient
      .get('/admin/structure/tree')
      .then((r) => asList<StructureTreeSection>(r.data)),

  renameSection: (id: number, name: string) =>
    apiClient
      .patch(`/admin/structure/sections/${id}`, { name })
      .then((r) => (r.data?.data ?? r.data) as SectionRef & { impact: StructureImpact }),

  renameOption: (id: number, name: string) =>
    apiClient
      .patch(`/admin/structure/options/${id}`, { name })
      .then((r) => (r.data?.data ?? r.data) as OptionRef & { impact: StructureImpact }),

  /** Déplace une option (et tout ce qui lui est rattaché) vers une autre section. */
  moveOption: (id: number, sectionId: number) =>
    apiClient
      .patch(`/admin/structure/options/${id}/section`, { sectionId })
      .then((r) => (r.data?.data ?? r.data) as { id: number; sectionId: number; impact: StructureImpact }),

  /** Change la section / l'option d'une classe ; ses élèves suivent. */
  placeClass: (id: number, sectionId: number, optionId: number) =>
    apiClient
      .patch(`/admin/structure/classes/${id}/placement`, { sectionId, optionId })
      .then((r) => (r.data?.data ?? r.data) as { id: number; impact: StructureImpact }),

  /** Ce qui est rattaché à une section / option : la suppression n'est possible que si rien ne l'est. */
  usage: (kind: StructureKind, id: number) =>
    apiClient
      .get(`/admin/structure/${kind}s/${id}/usage`)
      .then((r) => (r.data?.data ?? r.data) as StructureUsage),

  remove: (kind: StructureKind, id: number) =>
    apiClient
      .delete(`/admin/structure/${kind}s/${id}`)
      .then((r) => (r.data?.data ?? r.data) as { id: number; deleted: true; optionsDeleted?: number }),

  /** Aperçu sans écriture : volumes déplacés et conflits bloquants. */
  mergePreview: (kind: StructureKind, id: number, targetId: number) =>
    apiClient
      .get(`/admin/structure/${kind}s/${id}/merge-preview`, { params: { targetId } })
      .then((r) => (r.data?.data ?? r.data) as StructureMergePreview),

  /** La source (id) est absorbée par la cible puis supprimée. */
  merge: (kind: StructureKind, id: number, targetId: number) =>
    apiClient
      .post(`/admin/structure/${kind}s/${id}/merge`, { targetId })
      .then((r) => (r.data?.data ?? r.data) as { id: number; mergedId: number }),
}
