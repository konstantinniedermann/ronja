import { expect, it } from 'vitest'
import { alleKissen, computeScore, parTimeMs, punkteTeile, serienBonus, stars } from '../../src/shared/score'
import type { RunResult } from '../../src/shared/types'
import { minilevel } from '../fixtures/minilevel'

const level = { ...minilevel, speed: 240, width: 200 }
const lauf: RunResult = {
  level: 1,
  timeMs: 45_000,
  bones: 10,
  pillows: 3,
  kissen: [0, 1, 2],
  kos: 2,
  serie: 1,
  hearts: 3,
  noHit: true,
  helped: false,
}

it('Richtzeit = Länge × 48 / Tempo × 1.25', () => {
  expect(parTimeMs(level)).toBe(50_000)
})
it('zählt alle Bestandteile zusammen', () => {
  expect(computeScore(lauf, level)).toBe(100 + 750 + 100 + 50 + 300 + 500 + 100)
})
it('schlüsselt die Punkte für den Resultatbildschirm auf', () => {
  expect(punkteTeile(lauf, level)).toEqual({
    knochen: 100,
    kissen: 750,
    ko: 100,
    serie: 50,
    herzen: 300,
    fehlerfrei: 500,
    zeit: 100,
  })
})
it('Serienbonus: ab dem zweiten k.o. der Serie, jedes Mal mehr', () => {
  expect([1, 2, 3, 4].map(serienBonus)).toEqual([0, 50, 100, 150])
})
it('mit Hilfe gibt es keinen Herzbonus, die Zeit zählt nie negativ', () => {
  const r = {
    ...lauf,
    timeMs: 60_000,
    bones: 0,
    pillows: 0,
    kos: 0,
    serie: 0,
    hearts: 2,
    noHit: false,
    helped: true,
  }
  expect(computeScore(r, level)).toBe(0)
})
it('Sterne: Ziel, fehlerfrei, alle Kissen', () => {
  expect(stars(lauf)).toEqual({ ziel: true, fehlerfrei: true, kissen: true })
  expect(stars({ ...lauf, pillows: 2, kissen: [0, 2] }).kissen).toBe(false)
  expect(stars({ ...lauf, helped: true }).fehlerfrei).toBe(false)
})
it('der Kissen-Stern zählt alle Läufe zusammen, doppelte nur einmal', () => {
  const zwei = { ...lauf, pillows: 2, kissen: [2, 0] }
  expect(alleKissen(zwei, [2])).toEqual([0, 2])
  expect(stars(zwei, [0, 2]).kissen).toBe(false)
  expect(alleKissen(zwei, [1])).toEqual([0, 1, 2])
  expect(stars(zwei, [1]).kissen).toBe(true)
  // Punkte gibt es nur für diesen Lauf.
  expect(punkteTeile(zwei, level).kissen).toBe(500)
})
