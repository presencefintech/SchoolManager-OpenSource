import { AxiosError, AxiosHeaders } from 'axios'
import { describeCategoryError } from '../errors'

function httpError(status: number, data: unknown): AxiosError {
  const headers = new AxiosHeaders()
  return new AxiosError('fail', 'ERR_BAD_RESPONSE', { headers }, null, {
    status,
    statusText: '',
    headers,
    config: { headers },
    data,
  })
}

describe('describeCategoryError', () => {
  it('409 « déjà traitée » : conflit optimiste, liste à rafraîchir', () => {
    const view = describeCategoryError(
      httpError(409, { message: 'Cette demande a déjà été traitée.', error: { code: 'CATEGORY_CHANGE_REQUEST_CLOSED' } }),
    )
    expect(view).toMatchObject({ kind: 'conflict', refresh: true, title: 'Déjà traitée' })
  })

  it('409 catégorie modifiée entre-temps : relancer l’aperçu', () => {
    const view = describeCategoryError(httpError(409, { error: { code: 'CATEGORY_CHANGED_MEANWHILE' } }))
    expect(view.kind).toBe('conflict')
    expect(view.message).toContain('Relancez l’aperçu')
  })

  it('doublon d’abréviation : garde le message du serveur qui nomme la catégorie', () => {
    const view = describeCategoryError(
      httpError(409, {
        message: 'L’abréviation « N » désigne déjà la catégorie « Nouveau » (N).',
        error: { code: 'STUDENT_CATEGORY_DUPLICATE' },
      }),
    )
    expect(view.message).toBe('L’abréviation « N » désigne déjà la catégorie « Nouveau » (N).')
  })

  it('403, 404, 422 sans code connu', () => {
    expect(describeCategoryError(httpError(403, {})).kind).toBe('forbidden')
    expect(describeCategoryError(httpError(404, { message: 'Demande introuvable.' }))).toMatchObject({
      kind: 'not-found',
      message: 'Demande introuvable.',
      refresh: true,
    })
    expect(describeCategoryError(httpError(422, {})).kind).toBe('invalid')
  })

  it('réseau coupé : rassure sur l’absence d’enregistrement', () => {
    const offline = new AxiosError('Network Error', 'ERR_NETWORK')
    const view = describeCategoryError(offline)
    expect(view.kind).toBe('network')
    expect(view.message).toContain('réessayez')
  })

  it('erreur non HTTP', () => {
    expect(describeCategoryError(new Error('x')).kind).toBe('other')
  })
})
