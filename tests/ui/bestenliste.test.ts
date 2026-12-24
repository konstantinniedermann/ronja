import { describe, expect, it } from 'vitest'
import { computeScore } from '../../src/shared/score'
import type { LevelDef, LevelId, RunResult } from '../../src/shared/types'
import { benenne, bilanz, eintragen, neuesProfil, pruefeNick, rangliste } from '../../src/ui/bestenliste'
import type { Profil, Save } from '../../src/ui/storage'
import { minilevel } from '../fixtures/minilevel'

const level = (id: LevelId): LevelDef => ({ ...minilevel, id })
const lauf = (teil: Partial<RunResult> = {}): RunResult => ({
  level: 1,
  timeMs: 9_000,
  bones: 5,
  pillows: 0,
  kissen: [],
  kos: 0,
  serie: 0,
  hearts: 3,
  noHit: false,
  helped: false,
  ...teil,
})
const save = (profile: Profil[], aktiv = 0): Save => ({
  version: 1,
  profile,
  aktiv,
  musik: true,
  geraeusche: true,
  storySeen: false,
})
const profil = (nick: string, best: Profil['best'] = {}): Profil => ({ ...neuesProfil(nick), best })

describe('eintragen', () => {
  it('rechnet mit score.ts, merkt den Bestwert und schaltet frei', () => {
    const vorher = neuesProfil('Mia')
    const e = eintragen(vorher, lauf(), level(1), 100)
    expect(e.score).toBe(computeScore(lauf(), level(1)))
    expect(e.neuerBestwert).toBe(true)
    expect(e.profil.best).toEqual({ 1: { score: e.score, at: 100 } })
    expect(e.profil.unlocked).toBe(2)
    expect(vorher).toEqual(neuesProfil('Mia'))
  })

  it('behält den Bestwert bei schlechterem und gleichem Resultat, auch doppelt gemeldet', () => {
    const erst = eintragen(neuesProfil('Mia'), lauf(), level(1), 100)
    for (const r of [lauf({ bones: 0 }), lauf()]) {
      const zweit = eintragen(erst.profil, r, level(1), 200)
      const dritt = eintragen(zweit.profil, r, level(1), 300)
      expect(zweit.neuerBestwert).toBe(false)
      expect(dritt.neuerBestwert).toBe(false)
      expect(dritt.profil.best).toEqual({ 1: { score: erst.score, at: 100 } })
    }
  })

  it('übernimmt ein besseres Resultat', () => {
    const erst = eintragen(neuesProfil('Mia'), lauf(), level(1), 100)
    const besser = eintragen(erst.profil, lauf({ bones: 9 }), level(1), 200)
    expect(besser.neuerBestwert).toBe(true)
    expect(besser.profil.best[1]).toEqual({ score: erst.score + 40, at: 200 })
  })

  it('sammelt Sterne über mehrere Läufe', () => {
    const a = eintragen(neuesProfil('Mia'), lauf({ noHit: true }), level(1), 1)
    expect(a.profil.stars[1]).toEqual([true, true, false])
    const b = eintragen(a.profil, lauf({ pillows: 3, kissen: [0, 1, 2] }), level(1), 2)
    expect(b.profil.stars[1]).toEqual([true, true, true])
    const c = eintragen(b.profil, lauf(), level(1), 3)
    expect(c.profil.stars[1]).toEqual([true, true, true])
  })

  it('merkt sich Kissen über mehrere Läufe und gibt den Stern, sobald alle drei da sind', () => {
    const a = eintragen(neuesProfil('Mia'), lauf({ pillows: 2, kissen: [2, 0] }), level(1), 1).profil
    expect([a.kissen, a.stars[1]]).toEqual([{ 1: [0, 2] }, [true, false, false]])
    const b = eintragen(a, lauf({ pillows: 1, kissen: [2] }), level(1), 2).profil
    expect([b.kissen, b.stars[1]]).toEqual([{ 1: [0, 2] }, [true, false, false]])
    const c = eintragen(b, lauf({ pillows: 1, kissen: [1] }), level(1), 3).profil
    expect([c.kissen, c.stars[1]]).toEqual([{ 1: [0, 1, 2] }, [true, false, true]])
    // Andere Levels sammeln für sich.
    expect(eintragen(c, lauf({ level: 2, kissen: [1] }), level(2), 4).profil.kissen).toEqual({
      1: [0, 1, 2],
      2: [1],
    })
  })

  it('schaltet höchstens Level 5 frei und nie zurück', () => {
    const fuenf = eintragen(neuesProfil('Mia'), lauf({ level: 5 }), level(5), 1)
    expect(fuenf.profil.unlocked).toBe(5)
    expect(eintragen(fuenf.profil, lauf(), level(1), 2).profil.unlocked).toBe(5)
  })

  it('wertet das Tutorial nicht, gibt aber Sterne und Freischaltung', () => {
    const e = eintragen(neuesProfil('Mia'), lauf({ level: 0 }), level(0), 1)
    expect(e.neuerBestwert).toBe(false)
    expect(e.profil.best).toEqual({})
    expect(e.profil.stars[0]).toEqual([true, false, false])
    expect(e.profil.unlocked).toBe(1)
  })
})

describe('rangliste', () => {
  const s = save(
    [
      profil('Mia', { 1: { score: 900, at: 50 }, 2: { score: 100, at: 60 } }),
      profil('Ben', { 1: { score: 900, at: 20 } }),
      profil('', { 1: { score: 5000, at: 1 } }),
      profil('Ida', { 2: { score: 1000, at: 40 } }),
      profil('Leo'),
    ],
    1,
  )

  it('sortiert je Level, bei Gleichstand das frühere Resultat vorn', () => {
    expect(rangliste(s, 1)).toEqual([
      { rang: 1, nick: 'Ben', score: 900, aktiv: true },
      { rang: 2, nick: 'Mia', score: 900, aktiv: false },
    ])
  })

  it('summiert in gesamt die Bestwerte; Gleichstand nach dem früher erreichten Stand', () => {
    expect(rangliste(s, 'gesamt').map((z) => [z.nick, z.score])).toEqual([
      ['Ida', 1000],
      ['Mia', 1000],
      ['Ben', 900],
    ])
  })

  it('führt das Tutorial nicht, auch wenn ein Wert gespeichert wäre', () => {
    const mitNull = save([profil('Mia', { 0: { score: 999, at: 1 } })])
    expect(rangliste(mitNull, 0)).toEqual([])
    expect(rangliste(mitNull, 'gesamt')).toEqual([])
  })

  it('zeigt höchstens zehn Namen', () => {
    const viele = save(Array.from({ length: 12 }, (_, i) => profil(`Kind ${i}`, { 1: { score: i, at: 1 } })))
    const liste = rangliste(viele, 1)
    expect(liste).toHaveLength(10)
    expect(liste[0]).toMatchObject({ rang: 1, nick: 'Kind 11' })
  })

  it('hält Profile getrennt', () => {
    const mia = eintragen(neuesProfil('Mia'), lauf(), level(1), 1).profil
    const ben = neuesProfil('Ben')
    expect(rangliste(save([mia, ben]), 1).map((z) => z.nick)).toEqual(['Mia'])
    expect(ben.best).toEqual({})
    expect(ben.stars).toEqual({})
  })
})

describe('pruefeNick', () => {
  const s = save([profil('Mia'), profil('Jörg Weiss'), profil('')])

  it.each([
    ['Bo', 'ok'],
    ['  Bo  ', 'ok'],
    ['Zoë-Lou 2', 'ok'],
    ['abcdefghijkl', 'ok'],
    // zerlegt geschrieben: 24 Codepunkte, aber 12 sichtbare Zeichen
    ['é'.normalize('NFD').repeat(12), 'ok'],
    ['', 'kurz'],
    ['   ', 'kurz'],
    [' a ', 'kurz'],
    ['abcdefghijklm', 'lang'],
    ['Mia🐶', 'zeichen'],
    ['🐶', 'zeichen'],
    ['a\nb', 'zeichen'],
    ['<b>', 'zeichen'],
    ['--', 'zeichen'],
    ['a\u0301\u0301\u0301b', 'zeichen'],
    ['mIA', 'vergeben'],
    [' Mia ', 'vergeben'],
    ['JÖRG  WEISS', 'vergeben'],
    ['Jörg Weiß', 'vergeben'],
  ])('%j → %s', (nick, erwartet) => {
    expect(pruefeNick(nick, s)).toBe(erwartet)
  })
})

describe('benenne', () => {
  it('übernimmt das namenlose Profil samt Fortschritt', () => {
    const start = eintragen(neuesProfil(), lauf(), level(1), 1).profil
    const neu = benenne(save([start]), '  Mia ')
    expect(neu.aktiv).toBe(0)
    expect(neu.profile).toEqual([{ ...start, nick: 'Mia' }])
  })

  it('legt danach ein eigenes, leeres Profil an und wählt es', () => {
    const neu = benenne(save([profil('Mia', { 1: { score: 1, at: 1 } })]), 'Ben')
    expect(neu.aktiv).toBe(1)
    expect(neu.profile[1]).toEqual(neuesProfil('Ben'))
    expect(neu.profile[0]!.best).toEqual({ 1: { score: 1, at: 1 } })
  })
})

describe('bilanz', () => {
  it('zählt Sterne und Punkte der gewerteten Levels, das Tutorial nicht', () => {
    const p: Profil = {
      ...profil('Mia', { 1: { score: 1200, at: 1 }, 5: { score: 300, at: 2 } }),
      stars: { 0: [true, true, true], 1: [true, false, true], 5: [true, true, true] },
    }
    expect(bilanz(p)).toEqual({ sterne: { hat: 5, von: 15 }, punkte: 1500 })
    expect(bilanz(neuesProfil())).toEqual({ sterne: { hat: 0, von: 15 }, punkte: 0 })
  })
})
