import { expect, test } from 'vitest'
import { berechneAnsicht } from '../../src/game/ansicht'
import { EBENE_BREITE, ferneLinks, ferneSkala } from '../../src/game/ferne'
import { LEVELS } from '../../src/levels/index'
import { TILE } from '../../src/sim/constants'

/** Einmaliges in der hintersten Ebene, linke und rechte Kante in Bildpixeln (aus welten/<welt>_0.webp gemessen). */
const EINMALIG = [
  { was: 'Haus im Garten', level: 1, von: 630, bis: 1460 },
  { was: 'Kirche im Dorf', level: 4, von: 503, bis: 797 },
] as const
const GROESSEN = [
  [667, 375],
  [844, 390],
  [915, 412],
] as const

for (const { was, level, von, bis } of EINMALIG)
  for (const [b, h] of GROESSEN)
    test(`${was} steht bei ${b} × ${h} im ganzen Level höchstens einmal im Bild`, () => {
      const a = berechneAnsicht(b, h, 2)
      const l = LEVELS[level]
      const sichtbar = a.breite / ferneSkala(a)
      const doppelt: number[] = []
      let gesehen = 0
      for (let x = 0; x <= l.width * TILE - a.breite; x++) {
        const links = ferneLinks(l.world, x, a)
        let n = 0
        for (let k = -3; k <= 3; k++)
          if (von + k * EBENE_BREITE < links + sichtbar && bis + k * EBENE_BREITE > links) n++
        if (n > 1) doppelt.push(x)
        if (n > 0) gesehen++
      }
      expect(doppelt).toEqual([])
      expect(gesehen).toBeGreaterThan(0)
    })
