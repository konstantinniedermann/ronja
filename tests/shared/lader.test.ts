import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const MANIFEST = { story: ['1.webp'] }
const da = () => Promise.resolve(new Response(JSON.stringify(MANIFEST)))
const weg = () => Promise.reject(new TypeError('Load failed'))
/** Antwortet nie, bricht aber ab, wenn man es verlangt. */
const haengt = (_: string, o: RequestInit) =>
  new Promise<Response>((_, nein) =>
    o.signal!.addEventListener('abort', () => nein(new Error('abgebrochen'))),
  )

const netz = vi.fn()
const frisch = async () => {
  vi.resetModules()
  return import('../../src/shared/lader')
}
beforeEach(() => {
  vi.useFakeTimers()
  netz.mockReset()
  vi.stubGlobal('fetch', netz)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('nach zwei Aussetzern kommt das Manifest beim dritten Versuch, mit Pausen dazwischen', async () => {
  netz
    .mockImplementationOnce(weg)
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockImplementation(da)
  const { holeManifest } = await frisch()
  const m = holeManifest()
  await vi.advanceTimersByTimeAsync(500)
  expect(netz).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(200)
  expect(netz).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(1800)
  expect(netz).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(300)
  expect(await m).toEqual(MANIFEST)
})

test('alle teilen sich ein Manifest; nach einem Fehlschlag beginnt der nächste Aufruf von vorn', async () => {
  netz.mockImplementation(weg)
  const { holeManifest } = await frisch()
  const beide = Promise.allSettled([holeManifest(), holeManifest()])
  await vi.advanceTimersByTimeAsync(5_000)
  expect((await beide).map((e) => e.status)).toEqual(['rejected', 'rejected'])
  expect(netz).toHaveBeenCalledTimes(3)
  netz.mockImplementation(da)
  expect(await holeManifest()).toEqual(MANIFEST)
  expect(await holeManifest()).toEqual(MANIFEST)
  expect(netz).toHaveBeenCalledTimes(4)
})

test('ein hängendes Manifest scheitert, bevor der Wächter der Menüs nach 20 s zuschlägt', async () => {
  netz.mockImplementation(haengt)
  const { holeManifest } = await frisch()
  const ende = vi.fn()
  holeManifest().catch(ende)
  await vi.advanceTimersByTimeAsync(19_000)
  expect(ende).toHaveBeenCalled()
  expect(netz).toHaveBeenCalledTimes(3)
})

test('nach einem Abbruch gibt es keinen weiteren Versuch', async () => {
  netz.mockImplementation(haengt)
  const { hole, mehrmals } = await frisch()
  const ab = new AbortController()
  const ende = vi.fn()
  mehrmals(() => hole('a.json', (r) => r.json(), ab.signal), ab.signal).catch(ende)
  ab.abort()
  await vi.advanceTimersByTimeAsync(5_000)
  expect(ende).toHaveBeenCalled()
  expect(netz).toHaveBeenCalledTimes(1)
})
