import {
  adminProfileSchema,
  enrollSessionSchema,
  moratoriumDrawerSchema,
} from '../enrollment-actions'
import { ENROLLMENT_CREATE_DEFAULTS, enrollmentCreateSchema } from '../enrollment-create'

const messagesOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]))

describe('schémas d’inscription (zod 4)', () => {
  const valid = {
    ...ENROLLMENT_CREATE_DEFAULTS,
    lastName: 'Kabila',
    postnom: 'Mwamba',
    firstName: 'Joseph',
    sectionId: 3,
    classId: 12,
  }

  it('accepte un formulaire complet et applique les valeurs par défaut', () => {
    const { status, studentCategory, collectDeposit, ...rest } = valid
    void status
    void studentCategory
    void collectDeposit
    const r = enrollmentCreateSchema.safeParse(rest)
    expect(r.success).toBe(true)
    if (!r.success) return
    expect(r.data.status).toBe('ACTIVE')
    expect(r.data.studentCategory).toBe('STANDARD')
    expect(r.data.collectDeposit).toBe(true)
  })

  it('convertit les ids saisis en texte et vide les champs facultatifs', () => {
    const r = enrollmentCreateSchema.safeParse({ ...valid, sectionId: '3', classId: '12', optionId: '', feesPaid: '' })
    expect(r.success).toBe(true)
    if (!r.success) return
    expect(r.data.sectionId).toBe(3)
    expect(r.data.classId).toBe(12)
    expect(r.data.optionId).toBeUndefined()
    expect(r.data.feesPaid).toBeUndefined()
  })

  it('garde les messages français sur section, classe et genre manquants', () => {
    const r = enrollmentCreateSchema.safeParse({ ...valid, sectionId: 0, classId: '', gender: undefined })
    expect(r.success).toBe(false)
    expect(messagesOf(r)).toMatchObject({
      sectionId: 'Section requise',
      classId: 'Classe requise',
      gender: 'Genre requis',
    })
  })

  it('exige une session valide pour inscrire un élève', () => {
    expect(messagesOf(enrollSessionSchema.safeParse({ sessionId: '' }))).toMatchObject({ sessionId: 'Session requise' })
    expect(messagesOf(enrollSessionSchema.safeParse({ sessionId: 'abc' }))).toMatchObject({ sessionId: 'Session requise' })

    const ok = enrollSessionSchema.safeParse({ sessionId: '7', classId: '' })
    expect(ok.success).toBe(true)
    if (!ok.success) return
    expect(ok.data).toEqual({
      sessionId: 7,
      classId: undefined,
      type: 'RE_ENROLLMENT',
      autoAssignExplicitFees: false,
      explicitFeeStructureIds: [],
    })
  })

  it('valide le moratoire et le profil administratif comme avant', () => {
    expect(messagesOf(moratoriumDrawerSchema.safeParse({ endDate: '', note: 'ok' }))).toMatchObject({
      endDate: 'Date de fin requise',
      note: 'Note requise (min. 3 caractères)',
    })

    const profile = adminProfileSchema.safeParse({
      lastName: 'Kabila',
      email: 'pas-un-email',
      academicYear: '2026',
      placeOfBirth: null,
    })
    expect(messagesOf(profile)).toMatchObject({
      email: 'Email élève invalide',
      academicYear: 'Format requis: 2026-2027',
    })
  })
})
