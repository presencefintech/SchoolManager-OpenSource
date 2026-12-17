import { openBlankWindow, openExternalUrl } from '../open-window'

// Les tests tournent sans navigateur : on fournit un faux `window`.
const globalWithWindow = globalThis as unknown as { window?: { open: jest.Mock } }

describe('ouverture de fenêtres', () => {
  let open: jest.Mock

  beforeEach(() => {
    open = jest.fn()
    globalWithWindow.window = { open }
  })

  afterAll(() => {
    delete globalWithWindow.window
  })

  it("n'utilise jamais noopener (sinon window.open renvoie null) et coupe opener", () => {
    const fake = { opener: {} } as unknown as Window
    open.mockReturnValue(fake)

    expect(openBlankWindow('width=900,height=1100')).toBe(fake)
    expect(open).toHaveBeenCalledWith('', '_blank', 'width=900,height=1100')
    expect(fake.opener).toBeNull()

    expect(openExternalUrl('https://wa.me/243')).toBe(fake)
    expect(open).toHaveBeenLastCalledWith('https://wa.me/243', '_blank')
    for (const call of open.mock.calls) expect(String(call[2] ?? '')).not.toMatch(/noopener/)
  })

  it('renvoie null quand le navigateur bloque la fenêtre', () => {
    open.mockReturnValue(null)
    expect(openBlankWindow()).toBeNull()
    expect(openExternalUrl('https://example.org')).toBeNull()
  })
})
