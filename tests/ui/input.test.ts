import { expect, test } from 'vitest'
import { TapInput } from '../../src/game/eingabe'

const AUS = { down: false, pressed: false }
const TIPP = { down: true, pressed: true }
const HALT = { down: true, pressed: false }

test('ein Tipp zählt genau einmal, gehalten bis zum Loslassen', () => {
  const t = new TapInput()
  expect(t.read()).toEqual(AUS)
  t.down(1)
  expect(t.read()).toEqual(TIPP)
  expect(t.read()).toEqual(HALT)
  t.up(1)
  expect(t.read()).toEqual(AUS)
})

test('zweiter Finger zählt als neuer Tipp, losgelassen ist erst ohne Finger', () => {
  const t = new TapInput()
  t.down(1)
  expect(t.read()).toEqual(TIPP)
  t.down(2)
  expect(t.read()).toEqual(TIPP)
  t.up(1)
  expect(t.read()).toEqual(HALT)
  t.up(2)
  expect(t.read()).toEqual(AUS)
})

test('zwei Finger zwischen zwei Ticks geben zwei Tipps nacheinander', () => {
  const t = new TapInput()
  t.down(1)
  t.down(2)
  expect(t.read()).toEqual(TIPP)
  expect(t.read()).toEqual(TIPP)
  expect(t.read()).toEqual(HALT)
})

test('Tippen und Loslassen zwischen zwei Ticks geht nicht verloren', () => {
  const t = new TapInput()
  t.down(1)
  t.up(1)
  expect(t.wartend).toBe(true)
  expect(t.read()).toEqual(TIPP)
  expect(t.wartend).toBe(false)
  expect(t.read()).toEqual(AUS)
})

test('cancelAll löst alle Finger und verwirft offene Tipps', () => {
  const t = new TapInput()
  t.down(1)
  t.read()
  t.down(2)
  t.cancelAll()
  expect(t.read()).toEqual(AUS)
  t.up(1)
  expect(t.read()).toEqual(AUS)
  t.down(1)
  expect(t.read()).toEqual(TIPP)
})

test('ging ein Loslassen verloren, zählt der nächste Tipp trotzdem', () => {
  const t = new TapInput()
  t.down(1)
  t.read()
  t.down(1)
  expect(t.read()).toEqual(TIPP)
  t.up(1)
  expect(t.read()).toEqual(AUS)
})
