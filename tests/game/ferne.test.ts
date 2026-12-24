import { expect, test } from 'vitest'
import { berechneAnsicht } from '../../src/game/ansicht'
import { EBENE_BREITE, ferneLinks, ferneSkala } from '../../src/game/ferne'
import { LEVELS } from '../../src/levels/index'
import { LEVEL_VORGABEN, TILE } from '../../src/sim/constants'

/** Einmaliges in der hintersten Ebene, linke und rechte Kante in Bildpixeln (aus welten/<welt>_0.webp gemessen). */
const EINMALIG = [
  { was: 'Haus im Garten', welt: 'garten', von: 630, bis: 1460 },
  { was: 'Kirche im Dorf', welt: 'dorf', von: 503, bis: 797 },
] as const
const GROESSEN = [
  [568, 320],
  [667, 375],
  [844, 390],
  [915, 412],
  [1024, 768],
] as const
// Beide Bilder in jeder Breite: So hält es auch, wenn sich die Vorgaben nochmals ändern.
const BREITEN = [...new Set([...LEVEL_VORGABEN, ...Object.values(LEVELS)].map((l) => l.width))].sort(
  (a, b) => a - b,
)

test('die Breiten aus den Vorgaben sind dabei', () => {
  expect(BREITEN).toEqual(expect.arrayContaining([330, 430, 540, 660, 820]))
})

for (const { was, welt, von, bis } of EINMALIG)
  test.each(BREITEN)(`${was} kommt in einem Level von %i Kacheln genau einmal vor`, (kacheln) => {
    for (const [b, h] of GROESSEN) {
      const a = berechneAnsicht(b, h, 2)
      const breiteWelt = kacheln * TILE
      const sichtbar = a.breite / ferneSkala(a)
      const gesehen = new Set<number>()
      let ganz = false
      let steht = false
      let vorher = -Infinity
      for (let x = 0; x <= breiteWelt - a.breite; x++) {
        const links = ferneLinks(welt, x, a, breiteWelt)
        if (links <= vorher) steht = true
        vorher = links
        for (let k = -3; k <= 3; k++) {
          const [l, r] = [von + k * EBENE_BREITE, bis + k * EBENE_BREITE]
          if (l < links + sichtbar && r > links) gesehen.add(k)
          if (l >= links && r <= links + sichtbar) ganz = true
        }
      }
      expect([b, h, gesehen.size, ganz, steht]).toEqual([b, h, 1, true, false])
    }
  })
