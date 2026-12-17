import { AxiosError, AxiosHeaders } from 'axios'
import { apiErrorCode, canCorrectGuardians, isNotDeployed, readPhoneConflict } from '../guardian-errors'

const axiosError = (status: number, data: unknown) => {
  const err = new AxiosError('x', String(status))
  err.response = { status, data, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } }
  return err
}

/** Enveloppe d'erreur réelle du backend (buildErrorEnvelope). */
const envelope = (code: string, details?: unknown) => ({
  success: false,
  message: 'msg',
  errors: { code, ...(details ? { details } : {}) },
  error: { code, message: 'msg', details: details ? { details, path: '/x' } : { path: '/x' } },
})

const conflict = {
  existingParent: { id: 12, firstName: 'MUNONGO', lastName: 'BANENE', phone: '+243995120980' },
  linkedStudents: [{ id: 4309, name: 'MUNONGO NGOIE YORAN', className: 'P5A' }],
}

describe('canCorrectGuardians', () => {
  it.each(['IT', 'ADMIN', 'MANAGER', 'SUPER_ADMIN'] as const)('%s : oui', (role) => {
    expect(canCorrectGuardians(role)).toBe(true)
  })
  it.each(['TEACHER', 'FINANCE', 'DIRECTOR', undefined] as const)('%s : non', (role) => {
    expect(canCorrectGuardians(role)).toBe(false)
  })
})

describe('apiErrorCode', () => {
  it('lit error.code', () => {
    expect(apiErrorCode(axiosError(409, envelope('LAST_GUARDIAN')))).toBe('LAST_GUARDIAN')
  })
  it('autre erreur : undefined', () => {
    expect(apiErrorCode(new Error('x'))).toBeUndefined()
  })
})

describe('readPhoneConflict', () => {
  it('lit le conflit dans error.details.details', () => {
    expect(readPhoneConflict(axiosError(409, envelope('GUARDIAN_PHONE_CONFLICT', conflict)))).toEqual(conflict)
  })
  it('autre code : null', () => {
    expect(readPhoneConflict(axiosError(409, envelope('LAST_GUARDIAN')))).toBeNull()
  })
})

describe('isNotDeployed', () => {
  it('404 « Route […] introuvable » : route absente (backend pas à jour)', () => {
    const body = { ...envelope('INTERNAL_ERROR'), message: 'Route [/api/v1/admin/families/anomalies] introuvable' }
    expect(isNotDeployed(axiosError(404, body))).toBe(true)
  })
  it('404 avec code métier (ex. GUARDIAN_NOT_LINKED) : vraie erreur', () => {
    expect(isNotDeployed(axiosError(404, envelope('GUARDIAN_NOT_LINKED')))).toBe(false)
  })
  it('404 « Élève introuvable. » : vraie erreur', () => {
    expect(isNotDeployed(axiosError(404, { ...envelope('INTERNAL_ERROR'), message: 'Élève introuvable.' }))).toBe(false)
  })
})
