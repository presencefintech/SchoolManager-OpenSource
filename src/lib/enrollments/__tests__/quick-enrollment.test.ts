import { createFormControl, type FieldErrors } from 'react-hook-form'
import { zodOutputResolver } from '@/lib/forms/zod-form-resolver'
import {
  ENROLLMENT_CREATE_DEFAULTS,
  enrollmentCreateSchema,
  toCreateEnrollmentPayload,
  type EnrollmentCreateForm,
} from '@/lib/schemas/enrollment-create'
import { newIdempotencyKey } from '@/lib/idempotency'
import {
  CARRIED_OVER_FIELDS,
  COLLAPSIBLE_GROUPS,
  buildNextEnrollmentValues,
  buildPrefilledEnrollmentValues,
  enrollmentContextFromClass,
  freshStudentScopedMemory,
  groupHasError,
  shouldAutofillParentName,
} from '../quick-enrollment'

const CONTEXT = { sectionId: 4, optionId: 9, academicYear: '2026-2027', classId: 31 }
const PARENT_PHONE = '+243812345678'

/** Élève A : tous les champs propres à l'élève sont remplis avec des valeurs non par défaut. */
const STUDENT_A: Omit<EnrollmentCreateForm, keyof typeof CONTEXT> = {
  lastName: 'Kabeya',
  postnom: 'Mukendi',
  firstName: 'Grâce',
  prenom: 'Gracia',
  gender: 'FEMALE',
  birthDate: '2015-03-14',
  placeOfBirth: 'Kinshasa',
  nationality: 'Congolaise',
  matricule: 'MAT-2026-000123',
  status: 'PENDING_ENROLLMENT',
  studentCategory: 'ANCIEN',
  numeroCourt: 104,
  scholarshipPercent: 20,
  totalFees: 350,
  feesPaid: 50,
  collectDeposit: false,
  paymentNotes: 'Paiement échelonné',
  emergencyContactName: 'Papa Kabeya',
  emergencyContactPhone: PARENT_PHONE,
  bloodGroup: 'O+',
  allergies: 'Arachides',
  medicalNotes: 'Asthme léger',
  nfcTagId: 'NFC-0001-ABCD',
  autoAssignExplicitFees: true,
  explicitFeeStructureIds: [7, 8],
  studentFeeCategoryIds: [3],
}

function newForm(defaultValues: EnrollmentCreateForm) {
  return createFormControl<EnrollmentCreateForm>({
    resolver: zodOutputResolver(enrollmentCreateSchema),
    defaultValues,
  })
}

type Form = ReturnType<typeof newForm>

/** Soumet le formulaire comme le bouton : renvoie les données validées ou les erreurs. */
async function submit(form: Form) {
  let data: EnrollmentCreateForm | null = null
  let errors: FieldErrors<EnrollmentCreateForm> | null = null
  await form.handleSubmit(
    (d) => { data = d },
    (e) => { errors = e },
  )()
  return { data: data as EnrollmentCreateForm | null, errors: errors as FieldErrors<EnrollmentCreateForm> | null }
}

function fill(form: Form, values: Partial<EnrollmentCreateForm>) {
  for (const [key, value] of Object.entries(values)) {
    form.setValue(key as keyof EnrollmentCreateForm, value as never)
  }
}

describe('buildNextEnrollmentValues', () => {
  it('conserve uniquement section, option, année et classe', () => {
    const next = buildNextEnrollmentValues({ ...STUDENT_A, ...CONTEXT })
    expect(next).toEqual({ ...ENROLLMENT_CREATE_DEFAULTS, ...CONTEXT })
  })

  it('remet chaque champ propre à l’élève à sa valeur par défaut', () => {
    const next = buildNextEnrollmentValues({ ...STUDENT_A, ...CONTEXT })
    const studentFields = (Object.keys(ENROLLMENT_CREATE_DEFAULTS) as (keyof EnrollmentCreateForm)[])
      .filter((k) => !(CARRIED_OVER_FIELDS as readonly string[]).includes(k))
    expect(studentFields.length).toBeGreaterThan(20)
    for (const field of studentFields) {
      expect([field, next[field]]).toEqual([field, ENROLLMENT_CREATE_DEFAULTS[field]])
    }
  })

  it('ne partage jamais les tableaux entre deux élèves ni avec les valeurs par défaut', () => {
    const first = buildNextEnrollmentValues({ ...STUDENT_A, ...CONTEXT })
    const second = buildNextEnrollmentValues(first)
    first.studentFeeCategoryIds.push(99)
    expect(second.studentFeeCategoryIds).toEqual([])
    expect(ENROLLMENT_CREATE_DEFAULTS.studentFeeCategoryIds).toEqual([])
    expect(ENROLLMENT_CREATE_DEFAULTS.explicitFeeStructureIds).toEqual([])
  })

  it('garde une maternelle sans option (optionId vide)', () => {
    const next = buildNextEnrollmentValues({ ...STUDENT_A, ...CONTEXT, optionId: undefined })
    expect(next.optionId).toBeUndefined()
    expect(next.classId).toBe(31)
  })
})

describe('pré-remplissage depuis la fiche d’une classe', () => {
  it('reprend section, option, année et classe', () => {
    const ctx = enrollmentContextFromClass({ id: 31, sectionId: 4, optionId: 9, academicYear: '2026-2027' })
    expect(ctx).toEqual(CONTEXT)
    expect(buildPrefilledEnrollmentValues(ctx)).toEqual({ ...ENROLLMENT_CREATE_DEFAULTS, ...CONTEXT })
  })

  it('accepte une classe sans option ni année', () => {
    expect(enrollmentContextFromClass({ id: 5, sectionId: 2, optionId: null, academicYear: null })).toEqual({
      sectionId: 2, optionId: 0, academicYear: '', classId: 5,
    })
  })

  it('refuse une classe sans section (formulaire vierge)', () => {
    expect(enrollmentContextFromClass({ id: 5, sectionId: null })).toBeNull()
    expect(enrollmentContextFromClass(undefined)).toBeNull()
    expect(buildPrefilledEnrollmentValues(null)).toEqual(ENROLLMENT_CREATE_DEFAULTS)
  })
})

describe('cycle complet : deux inscriptions consécutives (formulaire réel + validation zod)', () => {
  it('élève A puis élève B sans aucune fuite de données ni effet sur la validation', async () => {
    const form = newForm(buildPrefilledEnrollmentValues(CONTEXT))
    let memory = freshStudentScopedMemory()

    // ── Élève A ─────────────────────────────────────────────
    fill(form, STUDENT_A)
    const a = await submit(form)
    expect(a.errors).toBeNull()
    expect(a.data).not.toBeNull()
    const payloadA = toCreateEnrollmentPayload(a.data!)
    expect(payloadA).toMatchObject({ lastName: 'Kabeya', classId: 31, matricule: 'MAT-2026-000123', nfcTagId: 'NFC-0001-ABCD' })
    const keyA = newIdempotencyKey('enroll')
    // Le nom du parent a été pré-rempli pour ce téléphone pendant la saisie de A.
    memory = { ...memory, lastAutofillPhone: PARENT_PHONE }

    // ── « Enregistrer et inscrire le suivant » ──────────────
    form.reset(buildNextEnrollmentValues(a.data!))
    memory = freshStudentScopedMemory()

    const afterReset = form.getValues()
    expect(afterReset).toEqual({ ...ENROLLMENT_CREATE_DEFAULTS, ...CONTEXT })
    expect(form.control._formState.errors).toEqual({})

    // Soumission immédiate : seules les erreurs d'identité de B apparaissent.
    // Aucune erreur sur le contexte conservé ni sur un identifiant résiduel.
    const empty = await submit(form)
    expect(empty.data).toBeNull()
    expect(Object.keys(empty.errors ?? {}).sort()).toEqual(['firstName', 'lastName', 'postnom'])

    // ── Élève B (frère : même téléphone parent) ─────────────
    fill(form, { lastName: 'Kabeya', postnom: 'Tshibola', firstName: 'Daniel', emergencyContactPhone: PARENT_PHONE })
    // Le parent est retrouvé à nouveau : son nom doit être proposé pour B aussi.
    expect(shouldAutofillParentName({
      parentDisplayName: 'Papa Kabeya',
      phone: PARENT_PHONE,
      currentName: form.getValues('emergencyContactName'),
      lastAutofillPhone: memory.lastAutofillPhone,
    })).toBe(true)

    const b = await submit(form)
    expect(b.errors).toBeNull()
    const payloadB = toCreateEnrollmentPayload(b.data!)
    const keyB = newIdempotencyKey('enroll')

    // Contexte scolaire identique à A.
    expect(payloadB).toMatchObject({ sectionId: 4, optionId: 9, academicYear: '2026-2027', classId: 31 })
    // Identité de B uniquement.
    expect(payloadB).toMatchObject({ lastName: 'Kabeya', postnom: 'Tshibola', firstName: 'Daniel', gender: 'MALE', status: 'ACTIVE' })
    // Aucun identifiant unique, aucune donnée financière ni médicale de A.
    for (const field of [
      'prenom', 'birthDate', 'placeOfBirth', 'nationality', 'matricule', 'numeroCourt', 'nfcTagId',
      'scholarshipPercent', 'feesPaid', 'paymentNotes', 'bloodGroup', 'allergies', 'medicalNotes',
      'autoAssignExplicitFees', 'studentFeeCategoryIds', 'explicitFeeStructureIds', 'emergencyContactName',
    ] as const) {
      expect([field, payloadB[field as keyof typeof payloadB]]).toEqual([field, undefined])
    }
    expect(payloadB.studentCategory).toBe('STANDARD')
    expect(payloadB.collectDeposit).toBe(true)
    // Deux envois distincts : la clé anti-double envoi n'est jamais réutilisée.
    expect(keyB).not.toBe(keyA)
  })

  it('sans remise à zéro de la mémoire, le nom du parent ne serait plus proposé au frère', () => {
    // Garde-fou : prouve que la remise à zéro de la mémoire est nécessaire.
    expect(shouldAutofillParentName({
      parentDisplayName: 'Papa Kabeya',
      phone: PARENT_PHONE,
      currentName: '',
      lastAutofillPhone: PARENT_PHONE,
    })).toBe(false)
  })

  it('une erreur de l’élève A ne survit pas au passage à l’élève suivant', async () => {
    const form = newForm(buildPrefilledEnrollmentValues(CONTEXT))
    fill(form, { ...STUDENT_A, matricule: 'court', nfcTagId: 'x' })
    const bad = await submit(form)
    expect(Object.keys(bad.errors ?? {})).toEqual(expect.arrayContaining(['matricule', 'nfcTagId']))

    form.reset(buildNextEnrollmentValues({ ...form.getValues() }))
    expect(form.control._formState.errors).toEqual({})
    fill(form, { lastName: 'Ilunga', postnom: 'Kasongo', firstName: 'Marie' })
    const ok = await submit(form)
    expect(ok.errors).toBeNull()
    expect(ok.data).toMatchObject({ matricule: '', nfcTagId: '', classId: 31 })
  })
})

describe('alerte « Parent trouvé » et pré-remplissage du nom', () => {
  it('ne pré-remplit pas un nom déjà saisi', () => {
    expect(shouldAutofillParentName({
      parentDisplayName: 'Papa', phone: PARENT_PHONE, currentName: 'Maman', lastAutofillPhone: '',
    })).toBe(false)
  })

  it('ne fait rien sans parent trouvé', () => {
    expect(shouldAutofillParentName({
      parentDisplayName: null, phone: PARENT_PHONE, currentName: '', lastAutofillPhone: '',
    })).toBe(false)
  })

  it('après remise à zéro, aucun téléphone : la recherche du parent (et son encart) reste éteinte', () => {
    const next = buildNextEnrollmentValues({ ...STUDENT_A, ...CONTEXT })
    expect(next.emergencyContactPhone).toBe('')
    expect(next.emergencyContactName).toBe('')
  })
})

describe('repli des champs facultatifs', () => {
  it('aucun champ obligatoire n’est replié', () => {
    const collapsed = Object.values(COLLAPSIBLE_GROUPS).flat() as string[]
    for (const required of ['lastName', 'postnom', 'firstName', 'gender', 'sectionId', 'optionId', 'classId', 'academicYear']) {
      expect(collapsed).not.toContain(required)
    }
  })

  it('un bloc replié s’ouvre s’il contient une erreur', () => {
    expect(groupHasError(COLLAPSIBLE_GROUPS.schooling, { matricule: { message: 'trop court' } })).toBe(true)
    expect(groupHasError(COLLAPSIBLE_GROUPS.schooling, { lastName: { message: 'requis' } })).toBe(false)
  })
})
