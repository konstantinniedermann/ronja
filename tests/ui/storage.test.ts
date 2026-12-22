import { afterEach, describe, expect, it, vi } from 'vitest'
import { ladeStorage, speicherAttrappe } from './helfer'

const standard = {
  version: 1,
  profile: [{ nick: '', unlocked: 0, stars: {}, best: {} }],
  aktiv: 0,
  sound: true,
  storySeen: false,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('storage', () => {
  it('liefert ohne gespeicherten Stand die Standardwerte', async () => {
    speicherAttrappe()
    expect((await ladeStorage()).get()).toEqual(standard)
  })

  it('behält Änderungen über das Neuladen hinweg', async () => {
    speicherAttrappe()
    ;(await ladeStorage()).update({ sound: false, storySeen: true })
    expect((await ladeStorage()).get()).toEqual({ ...standard, sound: false, storySeen: true })
  })

  it('gibt Kopien heraus: Ändern ohne update bleibt folgenlos', async () => {
    speicherAttrappe()
    const storage = await ladeStorage()
    storage.get().profile[0]!.nick = 'Mia'
    expect(storage.get()).toEqual(standard)
  })

  it('hält den Stand im RAM, wenn localStorage wirft', async () => {
    speicherAttrappe().wirft = true
    const storage = await ladeStorage()
    expect(storage.get()).toEqual(standard)
    storage.update({ sound: false })
    expect(storage.get().sound).toBe(false)
  })

  it('hält den neuen Stand, wenn erst das Schreiben scheitert', async () => {
    const attrappe = speicherAttrappe()
    const storage = await ladeStorage()
    storage.update({ sound: false })
    attrappe.wirft = true
    storage.update({ storySeen: true })
    expect(storage.get()).toEqual({ ...standard, sound: false, storySeen: true })
  })

  it('läuft ganz ohne localStorage', async () => {
    vi.stubGlobal('localStorage', undefined)
    const storage = await ladeStorage()
    storage.update({ sound: false })
    expect(storage.get().sound).toBe(false)
  })

  it.each([
    ['beschädigtes JSON', '{"version":1,'],
    ['unbekannte Version', JSON.stringify({ ...standard, version: 2, sound: false })],
    ['kein Objekt', '42'],
    ['null', 'null'],
  ])('nimmt Standardwerte bei: %s', async (_, inhalt) => {
    speicherAttrappe(inhalt)
    expect((await ladeStorage()).get()).toEqual(standard)
  })

  it('ersetzt nur die ungültigen Felder', async () => {
    const gut = { score: 500, at: 10 }
    speicherAttrappe(
      JSON.stringify({
        version: 1,
        aktiv: 9,
        sound: 'nein',
        storySeen: true,
        profile: [
          null,
          'Unsinn',
          {
            nick: 'Mia',
            unlocked: 17,
            stars: { 1: [true, 'ja', true], 2: true, 9: [true, true, true] },
            best: { 0: gut, 1: gut, 2: { score: 'viel', at: 1 }, 3: null, 4: { score: -1, at: 1 } },
          },
          { nick: 42, unlocked: 2, stars: null, best: [] },
        ],
      }),
    )
    expect((await ladeStorage()).get()).toEqual({
      version: 1,
      aktiv: 0,
      sound: true,
      storySeen: true,
      profile: [
        { nick: 'Mia', unlocked: 0, stars: { 1: [true, false, true] }, best: { 1: gut } },
        { nick: '', unlocked: 2, stars: {}, best: {} },
      ],
    })
  })

  it('lässt aktiv auf demselben Profil, wenn davor Unsinn wegfällt', async () => {
    speicherAttrappe(JSON.stringify({ version: 1, aktiv: 2, profile: [{ nick: 'Mia' }, 7, { nick: 'Ben' }] }))
    const s = (await ladeStorage()).get()
    expect(s.profile[s.aktiv]!.nick).toBe('Ben')
  })

  it('führt jeden Namen nur einmal', async () => {
    speicherAttrappe(JSON.stringify({ version: 1, aktiv: 1, profile: [{ nick: 'Mia' }, { nick: ' MIA ' }] }))
    const s = (await ladeStorage()).get()
    expect(s.profile.map((p) => p.nick)).toEqual(['Mia'])
    expect(s.aktiv).toBe(0)
  })

  it('legt bei leerer Profilliste das namenlose Profil an', async () => {
    speicherAttrappe(JSON.stringify({ version: 1, profile: [] }))
    expect((await ladeStorage()).get()).toEqual(standard)
  })
})
