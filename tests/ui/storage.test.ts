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

  it('liest vor jedem Lesen und Ändern neu: Ein zweiter Tab geht nicht verloren', async () => {
    speicherAttrappe()
    const eins = await ladeStorage()
    const zwei = await ladeStorage()
    expect([eins.get(), zwei.get()]).toEqual([standard, standard])
    eins.update({ storySeen: true })
    expect(zwei.get().storySeen).toBe(true)
    zwei.update({ sound: false })
    expect(eins.get()).toEqual({ ...standard, sound: false, storySeen: true })
  })

  it('jeder Tab behält seinen Spieler, auch wenn ein anderer wechselt', async () => {
    const profile = ['Mia', 'Tom'].map((nick) => ({ nick, unlocked: 1 as const, stars: {}, best: {} }))
    speicherAttrappe(JSON.stringify({ ...standard, profile }))
    const eins = await ladeStorage()
    const zwei = await ladeStorage()
    eins.get()
    zwei.update({ aktiv: 1 })
    expect([eins.get().aktiv, zwei.get().aktiv]).toEqual([0, 1])
    expect((await ladeStorage()).get().aktiv).toBe(1)
  })

  it('bekommt der namenlose Spieler im anderen Tab einen Namen, gilt er weiter', async () => {
    speicherAttrappe()
    const eins = await ladeStorage()
    const zwei = await ladeStorage()
    eins.get()
    zwei.update({ profile: [{ nick: 'Mia', unlocked: 1, stars: {}, best: {} }] })
    expect(eins.get().profile[eins.get().aktiv]!.nick).toBe('Mia')
  })

  it('wird das namenlose Profil anderswo benannt und dann ein weiteres angelegt, bleibt der Tab beim ersten', async () => {
    speicherAttrappe()
    const [a, b] = [await ladeStorage(), await ladeStorage()]
    a.get()
    const [ohneName] = b.get().profile
    b.update({ profile: [{ ...ohneName!, nick: 'Mia' }] })
    b.update({ profile: [...b.get().profile, { ...ohneName!, nick: 'Tom' }], aktiv: 1 })
    const jetzt = a.get()
    expect(jetzt.profile[jetzt.aktiv]!.nick).toBe('Mia')
  })

  it('voller Speicher: Der Stand im RAM gilt, bis das Schreiben wieder gelingt', async () => {
    const attrappe = speicherAttrappe()
    const storage = await ladeStorage()
    storage.update({ sound: false })
    attrappe.voll = true
    storage.update({ storySeen: true })
    expect(storage.get()).toEqual({ ...standard, sound: false, storySeen: true })
    attrappe.voll = false
    storage.update({ sound: true })
    expect((await ladeStorage()).get()).toEqual({ ...standard, storySeen: true })
  })

  it('gesperrtes Lesen verliert den bekannten Stand nicht', async () => {
    const attrappe = speicherAttrappe()
    const storage = await ladeStorage()
    storage.update({ sound: false })
    attrappe.wirft = true
    expect(storage.get().sound).toBe(false)
  })

  describe('dauerhafter Speicher', () => {
    const mitResultat = [
      { nick: '', unlocked: 1 as const, stars: { 0: [true, true, true] as never }, best: {} },
    ]
    it('wird nach dem ersten gespeicherten Resultat einmal erbeten', async () => {
      speicherAttrappe()
      const persist = vi.fn(() => Promise.resolve(true))
      vi.stubGlobal('navigator', { storage: { persist } })
      const storage = await ladeStorage()
      storage.update({ sound: false, profile: storage.get().profile })
      expect(persist).not.toHaveBeenCalled()
      storage.update({ profile: mitResultat })
      storage.update({ profile: mitResultat })
      expect(persist).toHaveBeenCalledTimes(1)
    })

    it.each([
      ['fehlt', {}],
      ['wird abgelehnt', { storage: { persist: () => Promise.reject(new Error('nein')) } }],
      [
        'wirft',
        {
          storage: {
            persist: () => {
              throw new Error('nein')
            },
          },
        },
      ],
    ])('stört nicht, wenn er %s', async (_, navigator) => {
      speicherAttrappe()
      vi.stubGlobal('navigator', navigator)
      const storage = await ladeStorage()
      storage.update({ profile: mitResultat })
      // Eine unbehandelte Ablehnung liesse den Testlauf scheitern.
      await new Promise((ok) => setTimeout(ok))
      expect(storage.get().profile[0]!.unlocked).toBe(1)
    })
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
