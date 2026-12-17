import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { classesApi, structureApi } from '@/lib/admin/api'
import type { CreateClassPayload, RolloverPayload, StructureKind } from '@/types/admin'

// ── Structure scolaire (sections / options) ───────────────────────

export function useSections() {
  return useQuery({
    queryKey: ['admin', 'structure', 'sections'],
    queryFn: () => structureApi.listSections(),
    staleTime: 120_000,
    refetchOnWindowFocus: false,
  })
}

export function useOptions(sectionId?: number) {
  return useQuery({
    queryKey: ['admin', 'structure', 'options', sectionId ?? 'all'],
    queryFn: () => structureApi.listOptions(sectionId && sectionId > 0 ? sectionId : undefined),
    staleTime: 120_000,
    // sectionId omis / 0 → toutes les options ; sinon filtre par section
    enabled: sectionId == null || sectionId > 0,
    refetchOnWindowFocus: false,
  })
}

export function useCreateSection() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: { name: string; code?: string }) => structureApi.createSection(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'structure', 'sections'] }),
  })
}

export function useCreateOption() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: { sectionId: number; name: string; code?: string }) =>
      structureApi.createOption(payload),
    onSuccess: (_, { sectionId }) => {
      qc.invalidateQueries({ queryKey: ['admin', 'structure', 'options'] })
      qc.invalidateQueries({ queryKey: ['admin', 'structure', 'options', sectionId] })
    },
  })
}

/** Arbre Sections → Options → Classes (page « Structure de l'école »). */
export function useStructureTree() {
  return useQuery({
    queryKey: ['admin', 'structure', 'tree'],
    queryFn: () => structureApi.getTree(),
    staleTime: 30_000,
  })
}

/** Un renommage change les libellés partout : sections, options, listes de classes. */
function invalidateStructure(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['admin', 'structure'] })
  qc.invalidateQueries({ queryKey: ['admin', 'classes'] })
}

export function useRenameSection() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => structureApi.renameSection(id, name),
    onSuccess: () => invalidateStructure(qc),
  })
}

export function useRenameOption() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => structureApi.renameOption(id, name),
    onSuccess: () => invalidateStructure(qc),
  })
}

export function useMoveOption() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, sectionId }: { id: number; sectionId: number }) => structureApi.moveOption(id, sectionId),
    onSuccess: () => invalidateStructure(qc),
  })
}

export function usePlaceClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, sectionId, optionId }: { id: number; sectionId: number; optionId: number }) =>
      structureApi.placeClass(id, sectionId, optionId),
    onSuccess: () => invalidateStructure(qc),
  })
}

/** Clé hors du préfixe ['admin','structure'] : pas de refetch (404) d'une entrée qu'on vient de supprimer. */
const CHECK_KEY = ['admin', 'structure-check'] as const

export function useStructureUsage(kind: StructureKind, id: number) {
  return useQuery({
    queryKey: [...CHECK_KEY, 'usage', kind, id],
    queryFn: () => structureApi.usage(kind, id),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
}

export function useStructureMergePreview(kind: StructureKind, id: number, targetId: number | null) {
  return useQuery({
    queryKey: [...CHECK_KEY, 'merge', kind, id, targetId],
    queryFn: () => structureApi.mergePreview(kind, id, targetId as number),
    enabled: targetId != null && targetId > 0,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
}

export function useDeleteStructure() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, id }: { kind: StructureKind; id: number }) => structureApi.remove(kind, id),
    onSuccess: () => invalidateStructure(qc),
  })
}

export function useMergeStructure() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, id, targetId }: { kind: StructureKind; id: number; targetId: number }) =>
      structureApi.merge(kind, id, targetId),
    onSuccess: () => invalidateStructure(qc),
  })
}

export function useUpdateClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<CreateClassPayload> }) =>
      classesApi.update(id, payload),
    onSuccess: (_, { id }) => qc.invalidateQueries({ queryKey: ['admin', 'classes', id] }),
  })
}

export function useToggleClassStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => classesApi.toggleStatus(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'classes'] }),
  })
}

export function useDeleteClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => classesApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'classes'] })
      qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
    },
  })
}

export function useClassConflicts(teacherId: number | undefined) {
  return useQuery({
    queryKey: ['admin', 'classes', 'conflicts', teacherId],
    queryFn: () => classesApi.getConflicts(teacherId!),
    enabled: !!teacherId,
    staleTime: 30_000,
  })
}

export function useAssignStudents() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ classId, studentIds }: { classId: number; studentIds: number[] }) =>
      classesApi.assignStudents(classId, studentIds),
    onSuccess: (_, { classId }) => qc.invalidateQueries({ queryKey: ['admin', 'classes', classId] }),
  })
}

export function useTransferStudents() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ classId, studentIds, targetClassId }: { classId: number; studentIds: number[]; targetClassId: number }) =>
      classesApi.transfer(classId, { studentIds, targetClassId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'classes'] }),
  })
}

export function useRollover() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: RolloverPayload) => classesApi.rollover(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'classes'] }),
  })
}
