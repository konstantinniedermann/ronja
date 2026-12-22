import { expect, test } from 'vitest'
import { berechneAnsicht } from '../../src/game/ansicht'
import { Kamera } from '../../src/game/kamera'

const a = berechneAnsicht(844, 390, 2)
const BODEN = 432
const neu = (ruhig = false) => {
  const k = new Kamera(() => ruhig)
  k.springe(a, 9600, 2000, BODEN)
  return k
}

test('Ronja steht bei 30 % der Breite, am Levelrand bleibt das Bild stehen', () => {
  const k = neu()
  expect(2000 - k.x).toBeCloseTo(a.breite * 0.3)
  k.folge(a, 9600, 10, BODEN, BODEN, 1 / 60)
  expect(k.x).toBe(0)
})

test('ein Sprung vom Boden bewegt das Bild senkrecht nicht, ein hoher Weg schon', () => {
  const k = neu()
  const ruhe = k.y
  for (let i = 0; i < 60; i++) k.folge(a, 9600, 2000, BODEN - 147, BODEN, 1 / 60)
  expect(k.y).toBe(ruhe)
  for (let i = 0; i < 120; i++) k.folge(a, 9600, 2000, 144, 144, 1 / 60)
  expect(k.y).toBeLessThan(ruhe - 80)
})

test('wackelt bei einem Treffer, aber nie bei gewünschter Ruhe', () => {
  for (const ruhig of [false, true]) {
    const k = neu(ruhig)
    k.wackle(9)
    let weg = 0
    for (let i = 0; i < 20; i++) {
      k.folge(a, 9600, 2000, BODEN, BODEN, 1 / 60)
      weg = Math.max(weg, Math.abs(k.wackelX))
    }
    if (ruhig) expect(weg).toBe(0)
    else expect(weg).toBeGreaterThan(2)
  }
})
