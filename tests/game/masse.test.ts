import { describe, expect, test } from 'vitest'
import { berechneAnsicht } from '../../src/game/ansicht'
import { Kamera } from '../../src/game/kamera'
import { hudMasse, PILLEN, vorAnzeige } from '../../src/game/masse'
import { LEVELS } from '../../src/levels/index'
import { SIZE, TILE } from '../../src/sim/constants'
import { fest, kachel } from '../../src/sim/entities'
import type { LevelDef } from '../../src/shared/types'

/** Halbe Bildbreite von Ronja in Weltpixeln */
const HALB = 64
/** So lange steht ein Hinweis höchstens, samt Zuklappen (Sekunden). */
const HINWEIS = 4.4
const NACH_TIPP = 0.7

/** Höchster Sprung samt früher Pirouette (Spec §3) und Ronjas Bildhöhe über den Füssen */
const SPRUNG = 236
const HOCH = 120

/** Alle Orte, an denen ein Hinweis zu sehen sein kann, mit der höchsten Lage der Füsse. */
function hinweisOrte(l: LevelDef): { x: number; boden: number; y: number }[] {
  const boden = 9 * TILE
  // Im Lauf darf Ronja beliebig hoch sein, da muss die Leiste seitlich frei bleiben.
  const orte = l.hints.flatMap((h) =>
    [0, HINWEIS].map((t) => ({ x: h.fromX + t * l.speed, boden, y: -Infinity })),
  )
  for (let c = 1; c < l.width; c++)
    for (let r = 0; r < l.tiles.length - 1; r++) {
      const steht = fest(kachel(l, r + 1, c - 1)) || kachel(l, r + 1, c - 1) === 'einweg'
      if (!fest(kachel(l, r, c)) || fest(kachel(l, r, c - 1)) || !steht) continue
      const y = (r + 1) * TILE
      for (const t of [0, NACH_TIPP])
        orte.push({ x: c * TILE - SIZE.ronja[0] / 2 + t * l.speed, boden: y, y: y - SPRUNG })
    }
  return orte
}

const NOTCH = { oben: 0, links: 47, rechts: 47 }
const KEINE = { oben: 0, links: 0, rechts: 0 }
describe.each([
  [667, 375, KEINE],
  [844, 390, KEINE],
  [844, 390, NOTCH],
  [915, 412, KEINE],
  [915, 412, { ...NOTCH, rechts: 0 }],
] as const)('%i × %i', (b, h, notch) => {
  const a = berechneAnsicht(b, h, 2)
  const m = hudMasse(a, notch)
  test('die Leiste berührt weder Anzeige noch Pause-Knopf, Notch oder Rand', () => {
    const { links, rechts, oben } = m.leiste
    expect(links).toBeGreaterThan(m.pillen[2] + PILLEN[2] * m.k)
    expect(links).toBeGreaterThan(notch.links / a.css)
    expect(rechts).toBeLessThan(m.knopf.x - m.knopf.r - 8)
    expect(rechts).toBeLessThan(a.breite - notch.rechts / a.css)
    expect(oben).toBeGreaterThan(0)
    expect(rechts - links).toBeGreaterThan(360)
  })
  test('die Anzeige weicht nur, wenn Ronja oder ein Kissen neben ihr davor steht', () => {
    const { links, rechts, unten } = m.anzeige
    const mitte = (links + rechts) / 2
    const am = { x: mitte, y: 400 }
    expect(vorAnzeige(m, am, [])).toBe(false)
    expect(vorAnzeige(m, { x: mitte, y: unten + 90 }, [])).toBe(true)
    expect(vorAnzeige(m, { x: mitte, y: unten + 110 }, [])).toBe(false)
    expect(vorAnzeige(m, { x: rechts + 60, y: 20 }, [])).toBe(false)
    expect(vorAnzeige(m, am, [{ x: mitte + 40, y: unten + 20 }])).toBe(true)
    expect(vorAnzeige(m, am, [{ x: mitte + 40, y: unten + 70 }])).toBe(false)
    expect(vorAnzeige(m, { x: rechts + 300, y: 400 }, [{ x: rechts, y: unten }])).toBe(false)
  })
  test.each([0, 1, 2, 3, 4, 5] as const)(
    'Ronja ist in Level %i immer links davon, egal wie hoch sie springt',
    (id) => {
      const l = LEVELS[id]
      const kam = new Kamera()
      const verdeckt = hinweisOrte(l).filter(({ x, boden, y }) => {
        kam.springe(a, l.width * TILE, x, boden)
        const neben = x - kam.x + HALB <= m.leiste.links
        const drunter = y - kam.y - HOCH >= m.leiste.oben + m.leiste.hoehe
        return !neben && !drunter
      })
      expect(verdeckt).toEqual([])
    },
  )
})
