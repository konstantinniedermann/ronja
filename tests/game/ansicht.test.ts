import { expect, test } from 'vitest'
import { berechneAnsicht } from '../../src/game/ansicht'

test('übliche Handys: 540 px hoch, Breite nach Seitenverhältnis, nichts verzerrt', () => {
  for (const [b, h] of [
    [667, 375],
    [844, 390],
    [915, 412],
  ] as const) {
    const a = berechneAnsicht(b, h, 3)
    expect(a.hoehe).toBeCloseTo(540, 0)
    expect(a.breite).toBeGreaterThanOrEqual(960)
    expect(a.breite).toBeLessThanOrEqual(1200)
    expect(a.breite / a.hoehe).toBeCloseTo(b / h, 5)
    expect(a.unten).toBeCloseTo(528, 0)
  }
})

test('höchstens 2 Bildpixel je Weltpixel', () => {
  expect(berechneAnsicht(844, 390, 3).zoom).toBe(2)
  expect(berechneAnsicht(844, 390, 1).zoom).toBeCloseTo(390 / 540)
  expect(berechneAnsicht(844, 390, 3, 0.8).zoom).toBeCloseTo(1.6)
})

test('Tablet: 960 breit, die zusätzliche Höhe zeigt mehr Himmel und Untergrund', () => {
  const a = berechneAnsicht(1024, 768, 2)
  expect(a.breite).toBe(960)
  expect(a.hoehe).toBeCloseTo(720)
  expect(a.unten).toBeGreaterThan(528)
  expect(a.unten - a.hoehe).toBeLessThan(-12)
})

test('sehr breit: Spielfeld bleibt 1200, der Rest ist Rand', () => {
  const a = berechneAnsicht(1000, 375, 2)
  expect(a.hoehe).toBe(540)
  expect(a.breite).toBeCloseTo(1440)
  expect(a.rand).toBeCloseTo(120)
})
