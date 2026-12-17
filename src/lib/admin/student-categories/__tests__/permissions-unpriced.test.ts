import type { UserRole } from '@/types/auth'
import {
  canApproveCategoryChanges,
  canEditCategoryReferential,
  canMarkForReview,
  canReviewCategories,
} from '../permissions'
import { buildUnpricedIndex, unpricedFixHref, unpricedMessage } from '../unpriced'
import type { UnpricedStudentsReport } from '../types'

const ALL: UserRole[] = ['ADMIN', 'SUPER_ADMIN', 'FINANCE', 'DIRECTOR', 'IT', 'TEACHER', 'PARENT', 'PROMOTER', 'SUPER_ADMIN_NETWORK', 'MANAGER']
const allowed = (fn: (r: UserRole) => boolean) => ALL.filter(fn)

describe('droits « Catégories à vérifier » (calqués sur le backend)', () => {
  it('le secrétariat et le Gérant proposent, pas les enseignants ni la direction pédagogique', () => {
    expect(allowed(canReviewCategories)).toEqual(['ADMIN', 'SUPER_ADMIN', 'FINANCE', 'IT', 'PROMOTER', 'SUPER_ADMIN_NETWORK', 'MANAGER'])
  })

  it('seuls Admin, Promoteur et super-admins valident une baisse de frais', () => {
    expect(allowed(canApproveCategoryChanges)).toEqual(['ADMIN', 'SUPER_ADMIN', 'PROMOTER', 'SUPER_ADMIN_NETWORK'])
  })

  it('le secrétariat seul ne remet pas des élèves « à vérifier » et ne touche pas au référentiel', () => {
    expect(canMarkForReview('IT')).toBe(false)
    expect(canMarkForReview('MANAGER')).toBe(true)
    expect(canEditCategoryReferential('IT')).toBe(false)
    expect(canEditCategoryReferential('MANAGER')).toBe(false)
    expect(canEditCategoryReferential('FINANCE')).toBe(true)
  })

  it('aucun droit sans rôle', () => {
    expect(canReviewCategories(undefined)).toBe(false)
    expect(canApproveCategoryChanges(null)).toBe(false)
  })
})

describe('élèves sans tarif propre', () => {
  const report: UnpricedStudentsReport = {
    sessionId: 7,
    fallbackCategoryName: 'Ancien',
    studentCount: 3,
    groups: [
      { category: { id: 2, code: 'NOUVEAU', name: 'Nouveau', abbreviation: 'N' }, classId: 4, className: '4e A', studentIds: [11, 12] },
      { category: { id: 3, code: 'A_E_E', name: 'A.E.E', abbreviation: 'A.E.E' }, classId: 6, className: null, studentIds: [13] },
    ],
  }

  it('indexe chaque élève avec sa catégorie, sa classe et le tarif facturé', () => {
    const index = buildUnpricedIndex(report)
    expect(index.size).toBe(3)
    expect(index.get(12)).toMatchObject({ classId: 4, className: '4e A', fallbackCategoryName: 'Ancien' })
    expect(index.has(99)).toBe(false)
    expect(buildUnpricedIndex(undefined).size).toBe(0)
  })

  it('rédige une alerte explicite, même sans nom de classe', () => {
    const index = buildUnpricedIndex(report)
    expect(unpricedMessage(index.get(11)!)).toBe(
      'La catégorie « Nouveau » n’a aucun tarif en 4e A : l’élève est facturé au tarif « Ancien ».',
    )
    expect(unpricedMessage(index.get(13)!)).toContain('aucun tarif dans sa classe')
  })

  it('le lien de correction ouvre « Frais par classe » filtré sur la classe', () => {
    expect(unpricedFixHref({ className: '4e A' })).toBe('/admin/finance/factures?classe=4e%20A#frais-par-classe')
    expect(unpricedFixHref({ className: null })).toBe('/admin/finance/factures#frais-par-classe')
  })
})
