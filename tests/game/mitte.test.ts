import { expect, test } from 'vitest'
import { berechneAnsicht } from '../../src/game/ansicht'
import { stuecke } from '../../src/game/mitte'

test('die Bilder folgen einander und beginnen dann von vorn', () => {
  const nr = Array.from({ length: 7 }, (_, k) => stuecke(k * 2048, 100, 0.5, 3)[0]!.nr)
  expect(nr).toEqual([0, 1, 2, 0, 1, 2, 0])
  expect(stuecke(-10, 100, 0.5, 3).map((s) => s.nr)).toEqual([2, 0])
})

for (const [b, h] of [
  [667, 375],
  [844, 390],
  [915, 412],
] as const)
  test(`bei ${b} × ${h} decken sie das Bild lückenlos auf ganzen Pixeln`, () => {
    for (const dichte of [1, 1.5, 2, 3]) {
      const a = berechneAnsicht(b, h, dichte)
      const skala = (a.hoehe / 1024) * a.zoom
      const sicht = a.breite * a.zoom
      for (let links = 0; links < 8000; links += 37.3) {
        const s = stuecke(links, sicht, skala, 3)
        expect(s[0]!.x).toBeLessThanOrEqual(0)
        expect(s.at(-1)!.x + s.at(-1)!.breite).toBeGreaterThanOrEqual(sicht)
        s.forEach((t, i) => {
          expect(Number.isInteger(t.x)).toBe(true)
          if (i) expect(t.x).toBe(s[i - 1]!.x + s[i - 1]!.breite)
        })
      }
    }
  })
