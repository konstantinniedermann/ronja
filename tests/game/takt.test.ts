import { expect, test } from 'vitest'
import { TICK_MS } from '../../src/sim/constants'
import { Takt } from '../../src/game/takt'

test('sammelt Zeit zu festen Schritten, der Rest steckt im Anteil', () => {
  const t = new Takt()
  expect(t.schritte(TICK_MS / 2, false)).toBe(0)
  expect(t.anteil).toBeCloseTo(0.5)
  expect(t.schritte(TICK_MS * 1.75, false)).toBe(2)
  expect(t.anteil).toBeCloseTo(0.25)
})

test('höchstens 5 Schritte pro Bild, der Überhang verfällt', () => {
  const t = new Takt()
  expect(t.schritte(1000, false)).toBe(5)
  expect(t.schritte(0, false)).toBe(0)
  expect(t.anteil).toBeLessThanOrEqual(1)
})

test('ein Tipp rechnet sofort und borgt sich die Zeit nur', () => {
  const t = new Takt()
  expect(t.schritte(TICK_MS / 4, true)).toBe(1)
  expect(t.anteil).toBe(0)
  expect(t.schritte(TICK_MS / 2, true)).toBe(0)
  let n = 1
  for (let i = 0; i < 120; i++) n += t.schritte(TICK_MS / 2, false)
  expect(n).toBeGreaterThanOrEqual(60)
  expect(n).toBeLessThanOrEqual(62)
})

test('leeren verwirft die Restzeit', () => {
  const t = new Takt()
  t.schritte(TICK_MS * 0.9, false)
  t.leeren()
  expect(t.schritte(TICK_MS * 0.5, false)).toBe(0)
})
