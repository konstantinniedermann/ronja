import { expect, test } from 'vitest'
import { naehe } from '../../src/game/naehe'

const bild = { breite: 1170, hoehe: 540 }

test('der Ausschnitt ragt nie über das Bild hinaus und wächst stetig', () => {
  for (const [x, y] of [
    [900, 400],
    [1169, 539],
    [0, 0],
    [600, 270],
  ] as const) {
    let vorher = 1
    for (let t = -0.1; t < 3; t += 1 / 60) {
      const n = naehe(t, x, y, bild, false)
      expect(n.k).toBeGreaterThanOrEqual(vorher)
      vorher = n.k
      expect(n.x).toBeGreaterThanOrEqual(0)
      expect(n.y).toBeGreaterThanOrEqual(0)
      expect(n.x + bild.breite / n.k).toBeLessThanOrEqual(bild.breite + 1e-6)
      expect(n.y + bild.hoehe / n.k).toBeLessThanOrEqual(bild.hoehe + 1e-6)
    }
    expect(vorher).toBeCloseTo(1.6)
  }
})

test('am Ende liegt der gewünschte Punkt in der Bildmitte', () => {
  const n = naehe(3, 600, 270, bild, false)
  expect((600 - n.x) * n.k).toBeCloseTo(bild.breite / 2)
  expect((270 - n.y) * n.k).toBeCloseTo(bild.hoehe / 2)
})

test('bei reduzierter Bewegung sofort nah, ohne Fahrt; vor dem Kontakt nie', () => {
  expect(naehe(0, 600, 270, bild, true).k).toBeCloseTo(1.6)
  expect(naehe(-1, 600, 270, bild, true).k).toBe(1)
  expect(naehe(0.2, 600, 270, bild, false).k).toBe(1)
})
