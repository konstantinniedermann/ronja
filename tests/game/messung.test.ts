import { expect, test } from 'vitest'
import { Messung } from '../../src/game/messung'

const bilder = (m: Messung, n: number, abstand: number) => {
  for (let i = 0; i < n; i++) m.bild(1, abstand)
}

test('zu langsames Handy: gröber zeichnen, und dabei bleiben, wenn es hilft', () => {
  const m = new Messung(true)
  bilder(m, 180, 28)
  expect(m.stufe).toBeLessThan(1)
  const s = m.stufe
  bilder(m, 400, 16.7)
  expect(m.stufe).toBe(s)
})

test('hilft gröber nicht (Stromsparmodus mit 30 Bildern/s), zurück zum scharfen Bild', () => {
  const m = new Messung(true)
  bilder(m, 1000, 33.3)
  expect(m.stufe).toBe(1)
})

test('schnelles Handy und Testmodus bleiben scharf', () => {
  const schnell = new Messung(true)
  bilder(schnell, 1000, 16.7)
  expect(schnell.stufe).toBe(1)
  const imTest = new Messung(false)
  bilder(imTest, 1000, 40)
  expect(imTest.stufe).toBe(1)
  expect(imTest.liste()).toHaveLength(600)
})
