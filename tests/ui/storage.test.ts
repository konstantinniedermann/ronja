import { afterEach, describe, expect, it, vi } from 'vitest'
import { neuesProfil } from '../../src/ui/bestenliste'
import type { Profil } from '../../src/ui/storage'
import { ladeStorage, speicherAttrappe } from './helfer'

/** Ein Profil in der heutigen Form. */
const neu = (teil: Partial<Profil> = {}): Profil => ({ ...neuesProfil(), ...teil })
const standard = {
  version: 1,
  profile: [{ nick: '', unlocked: 0, stars: {}, best: {}, kissen: {}, kapitel: [], wertung: 2 }],
  aktiv: 0,
  musik: true,
  geraeusche: true,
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
    ;(await ladeStorage()).update({ musik: false, storySeen: true })
    expect((await ladeStorage()).get()).toEqual({ ...standard, musik: false, storySeen: true })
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
    storage.update({ musik: false })
    expect(storage.get().musik).toBe(false)
  })

  it('hält den neuen Stand, wenn erst das Schreiben scheitert', async () => {
    const attrappe = speicherAttrappe()
    const storage = await ladeStorage()
    storage.update({ musik: false })
    attrappe.wirft = true
    storage.update({ storySeen: true })
    expect(storage.get()).toEqual({ ...standard, musik: false, storySeen: true })
  })

  it('liest vor jedem Lesen und Ändern neu: Ein zweiter Tab geht nicht verloren', async () => {
    speicherAttrappe()
    const eins = await ladeStorage()
    const zwei = await ladeStorage()
    expect([eins.get(), zwei.get()]).toEqual([standard, standard])
    eins.update({ storySeen: true })
    expect(zwei.get().storySeen).toBe(true)
    zwei.update({ musik: false })
    expect(eins.get()).toEqual({ ...standard, musik: false, storySeen: true })
  })

  it('jeder Tab behält seinen Spieler, auch wenn ein anderer wechselt', async () => {
    const profile = ['Mia', 'Tom'].map((nick) => neu({ nick, unlocked: 1 }))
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
    zwei.update({ profile: [neu({ nick: 'Mia', unlocked: 1 })] })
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
    storage.update({ musik: false })
    attrappe.voll = true
    storage.update({ storySeen: true })
    expect(storage.get()).toEqual({ ...standard, musik: false, storySeen: true })
    attrappe.voll = false
    storage.update({ musik: true })
    expect((await ladeStorage()).get()).toEqual({ ...standard, storySeen: true })
  })

  it('gesperrtes Lesen verliert den bekannten Stand nicht', async () => {
    const attrappe = speicherAttrappe()
    const storage = await ladeStorage()
    storage.update({ musik: false })
    attrappe.wirft = true
    expect(storage.get().musik).toBe(false)
  })

  describe('dauerhafter Speicher', () => {
    const mitResultat = [neu({ unlocked: 1, stars: { 0: [true, true, true] }, kissen: { 0: [0, 1, 2] } })]
    it('wird nach dem ersten gespeicherten Resultat einmal erbeten', async () => {
      speicherAttrappe()
      const persist = vi.fn(() => Promise.resolve(true))
      vi.stubGlobal('navigator', { storage: { persist } })
      const storage = await ladeStorage()
      storage.update({ musik: false, profile: storage.get().profile })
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
    storage.update({ musik: false })
    expect(storage.get().musik).toBe(false)
  })

  it.each([
    ['beschädigtes JSON', '{"version":1,'],
    ['unbekannte Version', JSON.stringify({ ...standard, version: 2, musik: false })],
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
        musik: 'nein',
        geraeusche: 1,
        storySeen: true,
        profile: [
          null,
          'Unsinn',
          {
            nick: 'Mia',
            wertung: 2,
            kissen: { 1: [2, 2, 'x', 7, 0], 2: 'alle', 3: [9], 9: [1] },
            kapitel: [3, 1, 0, 1, 'zwei', 8],
            bestAlt: { 1: gut, 2: 'viel' },
            unlocked: 17,
            stars: { 1: [true, 'ja', false], 2: true, 9: [true, true, true] },
            best: { 0: gut, 1: gut, 2: { score: 'viel', at: 1 }, 3: null, 4: { score: -1, at: 1 } },
          },
          { nick: 42, unlocked: 2, stars: null, best: [], kissen: 3, kapitel: {}, bestAlt: 1, wertung: 2 },
        ],
      }),
    )
    expect((await ladeStorage()).get()).toEqual({
      version: 1,
      aktiv: 0,
      musik: true,
      geraeusche: true,
      storySeen: true,
      profile: [
        neu({
          nick: 'Mia',
          stars: { 1: [true, false, false] },
          best: { 1: gut },
          kissen: { 1: [0, 2] },
          kapitel: [1, 3],
          bestAlt: { 1: gut },
        }),
        neu({ unlocked: 2 }),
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

  describe('Spielstand der ersten Fassung', () => {
    /** So hat die veröffentlichte Fassung gespeichert. */
    const alt = {
      version: 1,
      profile: [
        {
          nick: 'Mia',
          unlocked: 5,
          stars: {
            0: [true, false, false],
            1: [true, true, true],
            2: [true, false, true],
            4: [true, true, false],
          },
          best: { 1: { score: 2406, at: 11 }, 2: { score: 1900, at: 12 }, 4: { score: 3000, at: 13 } },
        },
        { nick: '', unlocked: 1, stars: { 0: [true, true, true] }, best: {} },
      ],
      aktiv: 1,
      sound: false,
      storySeen: true,
    }
    const uebernommen = {
      version: 1,
      profile: [
        neu({
          nick: 'Mia',
          unlocked: 5,
          stars: alt.profile[0]!.stars as Profil['stars'],
          bestAlt: alt.profile[0]!.best,
          kissen: { 1: [0, 1, 2], 2: [0, 1, 2] },
        }),
        neu({ unlocked: 1, stars: { 0: [true, true, true] }, kissen: { 0: [0, 1, 2] } }),
      ],
      aktiv: 1,
      musik: false,
      geraeusche: false,
      storySeen: true,
    }
    /** Was die alte Fassung beim Speichern übrig lässt: Sie kennt nur ihre eigenen Felder. */
    const durchAlteFassung = (text: string, mehr: object = {}) => {
      const s = JSON.parse(text) as Record<string, unknown> & { profile: Profil[] }
      return JSON.stringify({
        version: 1,
        profile: s.profile.map(({ nick, unlocked, stars, best }) => ({ nick, unlocked, stars, best })),
        aktiv: s.aktiv,
        sound: typeof s.sound === 'boolean' ? s.sound : true,
        storySeen: s.storySeen,
        ...mehr,
      })
    }

    it('behält Sterne und Freischaltungen, legt Bestwerte beiseite, übernimmt Kissen und Ton', async () => {
      speicherAttrappe(JSON.stringify(alt))
      expect((await ladeStorage()).get()).toEqual(uebernommen)
    })

    it('nach dem ersten Speichern gelten neue Bestwerte, die alten bleiben liegen', async () => {
      speicherAttrappe(JSON.stringify(alt))
      const storage = await ladeStorage()
      const [mia, ohne] = storage.get().profile
      storage.update({ profile: [{ ...mia!, best: { 1: { score: 7, at: 99 } } }, ohne!] })
      const s = (await ladeStorage()).get()
      expect(s.profile[0]!.best).toEqual({ 1: { score: 7, at: 99 } })
      expect(s.profile[0]!.bestAlt).toEqual(alt.profile[0]!.best)
      expect([s.musik, s.geraeusche]).toEqual([false, false])
    })

    it('zwei neue Tabs auf altem Stand übernehmen ihn zusammen nur einmal', async () => {
      speicherAttrappe(JSON.stringify(alt))
      const [a, b] = [await ladeStorage(), await ladeStorage()]
      a.get()
      b.get()
      a.update({ musik: true })
      b.update({ geraeusche: true })
      expect(a.get()).toEqual({ ...uebernommen, musik: true, geraeusche: true })
      expect(b.get()).toEqual(a.get())
    })

    it('speichert ein Tab mit der alten Fassung, holt der neue zurück, was dabei wegfiel', async () => {
      const attrappe = speicherAttrappe(JSON.stringify(alt))
      const storage = await ladeStorage()
      const [mia, ohne] = storage.get().profile
      storage.update({
        profile: [
          {
            ...mia!,
            best: { 1: { score: 700, at: 99 } },
            kissen: { ...mia!.kissen, 4: [1] },
            kapitel: [1, 4],
          },
          ohne!,
        ],
      })
      const vorher = storage.get()
      attrappe.daten.set('ronja', durchAlteFassung(attrappe.daten.get('ronja')!))
      expect(storage.get().profile).toEqual(vorher.profile)
    })

    it('ein neuer Stern aus der alten Fassung zählt auch neben den gemerkten Feldern', async () => {
      const attrappe = speicherAttrappe(JSON.stringify(alt))
      const storage = await ladeStorage()
      storage.update({ storySeen: true })
      const text = JSON.parse(durchAlteFassung(attrappe.daten.get('ronja')!)) as typeof alt
      text.profile[1] = {
        nick: 'Tom',
        unlocked: 2,
        stars: { 0: [true, true, true], 1: [true, false, true] } as never,
        best: { 1: { score: 5, at: 5 } } as never,
      }
      attrappe.daten.set('ronja', JSON.stringify(text))
      const tom = storage.get().profile[1]!
      expect(tom).toMatchObject({ nick: 'Tom', unlocked: 2, stars: { 1: [true, false, true] } })
      expect(tom.kissen).toEqual({ 0: [0, 1, 2], 1: [0, 1, 2] })
      expect(tom.best).toEqual({})
      expect(tom.bestAlt).toEqual({ 1: { score: 5, at: 5 } })
    })

    it('ganz ohne Mitwisser bleiben Sterne und Freischaltungen trotzdem', async () => {
      const attrappe = speicherAttrappe(JSON.stringify(alt))
      ;(await ladeStorage()).update({ storySeen: true })
      attrappe.daten.set('ronja', durchAlteFassung(attrappe.daten.get('ronja')!))
      const s = (await ladeStorage()).get()
      expect(s.profile.map((p) => [p.nick, p.unlocked, p.stars])).toEqual(
        alt.profile.map((p) => [p.nick, p.unlocked, p.stars]),
      )
    })
  })

  it('wer den Kissen-Stern hat, hat alle drei Kissen, auch wenn die Nummern fehlen', async () => {
    speicherAttrappe(
      JSON.stringify({
        ...standard,
        profile: [neu({ stars: { 2: [true, false, true] }, kissen: { 2: [1] } })],
      }),
    )
    expect((await ladeStorage()).get().profile[0]!.kissen).toEqual({ 2: [0, 1, 2] })
  })

  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
    [true, true, true],
  ])('Musik %s, Geräusche %s: schreibt sound %s für alte Tabs mit', async (musik, geraeusche, sound) => {
    const attrappe = speicherAttrappe()
    ;(await ladeStorage()).update({ musik, geraeusche })
    const roh = JSON.parse(attrappe.daten.get('ronja')!) as { sound: boolean }
    expect(roh.sound).toBe(sound)
    const s = (await ladeStorage()).get()
    expect([s.musik, s.geraeusche]).toEqual([musik, geraeusche])
    expect(s).not.toHaveProperty('sound')
  })

  it('stumm bleibt stumm, auch wenn ein alter Tab dazwischen speichert', async () => {
    const attrappe = speicherAttrappe()
    const storage = await ladeStorage()
    storage.update({ musik: false, geraeusche: false })
    const {
      version,
      profile,
      aktiv,
      sound = true,
      storySeen,
    } = JSON.parse(attrappe.daten.get('ronja')!) as {
      [feld: string]: unknown
    }
    attrappe.daten.set('ronja', JSON.stringify({ version, profile, aktiv, sound, storySeen }))
    const s = storage.get()
    expect([s.musik, s.geraeusche]).toEqual([false, false])
  })

  it('Musik und Geräusche sind getrennt; ein Rest von sound zählt nur, wo sie fehlen', async () => {
    speicherAttrappe(JSON.stringify({ ...standard, musik: true, geraeusche: undefined, sound: false }))
    const s = (await ladeStorage()).get()
    expect([s.musik, s.geraeusche]).toEqual([true, false])
  })
})
