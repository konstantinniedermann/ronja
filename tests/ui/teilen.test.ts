import { afterEach, describe, expect, it, vi } from 'vitest'
import { teilen } from '../../src/ui/teilen'

const fehler = (name: string) => Object.assign(new Error(name), { name })
const ablage = () => vi.fn<(t: string) => Promise<void>>(async () => {})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('teilen', () => {
  it('öffnet das Teilen-Menü mit Text und Link', async () => {
    const share = vi.fn(async () => {})
    vi.stubGlobal('navigator', { share })
    expect(await teilen('1200 Punkte', 'https://example.org/')).toBe('geteilt')
    expect(share).toHaveBeenCalledWith({ text: '1200 Punkte', url: 'https://example.org/' })
  })

  it('meldet Abbrechen nicht als Fehler und kopiert dann nichts', async () => {
    const writeText = ablage()
    const share = vi.fn(async () => Promise.reject(fehler('AbortError')))
    vi.stubGlobal('navigator', { share, clipboard: { writeText } })
    expect(await teilen('a', 'b')).toBe('abgebrochen')
    expect(writeText).not.toHaveBeenCalled()
  })

  it('behandelt einen zweiten Tipp bei offenem Menü wie abgebrochen', async () => {
    const share = vi.fn(async () => Promise.reject(fehler('InvalidStateError')))
    vi.stubGlobal('navigator', { share })
    expect(await teilen('a', 'b')).toBe('abgebrochen')
  })

  it('kopiert, wenn es kein Teilen-Menü gibt', async () => {
    const writeText = ablage()
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    expect(await teilen('1200 Punkte', 'https://example.org/')).toBe('kopiert')
    expect(writeText).toHaveBeenCalledWith('1200 Punkte https://example.org/')
  })

  it('kopiert, wenn das Teilen scheitert', async () => {
    const writeText = ablage()
    const share = vi.fn(async () => Promise.reject(fehler('NotAllowedError')))
    vi.stubGlobal('navigator', { share, clipboard: { writeText } })
    expect(await teilen('a', 'b')).toBe('kopiert')
  })

  it.each([
    ['ohne Zwischenablage', {}],
    ['bei gesperrter Zwischenablage', { clipboard: { writeText: () => Promise.reject() } }],
    ['ohne navigator', undefined],
  ])('meldet %s einen Fehler', async (_, nav) => {
    vi.stubGlobal('navigator', nav)
    expect(await teilen('a', 'b')).toBe('fehler')
  })
})
