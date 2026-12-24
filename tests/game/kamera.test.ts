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

test('nach einem Wandsprung wartet das Bild, statt mit Ronja umzukehren', () => {
  const k = neu()
  const weg = (x: number) => {
    k.folge(a, 9600, x, BODEN, BODEN, 1 / 60)
    return k.x
  }
  const anfang = k.x
  // Ein Schacht von 4 Kacheln: hin und zurück ohne jede Bewegung.
  for (let x = 2000; x >= 1868; x -= 6) expect(weg(x)).toBe(anfang)
  for (let x = 1868; x <= 2000; x += 6) expect(weg(x)).toBe(anfang)
  expect(weg(2006)).toBeCloseTo(anfang + 6)
})

test('läuft Ronja weit zurück, zieht das Bild ohne Ruck nach und sie bleibt darin', () => {
  const k = neu()
  let vorher = k.x
  let tempo = 0
  for (let x = 2000; x >= 1200; x -= 6) {
    k.folge(a, 9600, x, BODEN, BODEN, 1 / 60)
    const jetzt = vorher - k.x
    expect(jetzt).toBeGreaterThanOrEqual(0)
    expect(jetzt - tempo).toBeLessThan(0.5)
    expect(x - k.x).toBeGreaterThan(90)
    ;[vorher, tempo] = [k.x, jetzt]
  }
  // Am Checkpoint steht sie wieder an ihrem Platz.
  k.springe(a, 9600, 1200, BODEN)
  expect(1200 - k.x).toBeCloseTo(a.breite * 0.3)
})
