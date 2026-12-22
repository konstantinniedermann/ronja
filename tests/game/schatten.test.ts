import { expect, test } from 'vitest'
import { flaecheUnter } from '../../src/game/schatten'
import { ROWS, TILE } from '../../src/sim/constants'
import type { EntityState, LevelDef, TileKind } from '../../src/shared/types'
import { minilevel } from '../fixtures/minilevel'

const ZEICHEN: Record<string, TileKind> = { '.': 'leer', '#': 'boden', '=': 'einweg', '~': 'wasser' }
/** Unterste Zeilen des Levels als Bild. */
function level(...zeilen: string[]): LevelDef {
  const breit = zeilen[0]!.length
  const alle = [...Array.from({ length: ROWS - zeilen.length }, () => '.'.repeat(breit)), ...zeilen]
  return { ...minilevel, width: breit, tiles: alle.map((z) => [...z].map((k) => ZEICHEN[k]!)) }
}
const BODEN = (ROWS - 1) * TILE
const unter = (l: LevelDef, x: number, y: number, e: EntityState[] = []) => flaecheUnter(l, e, x, y, 30, 48)

test('auf freiem Boden reicht die Fläche weiter als der Schatten', () => {
  const f = unter(level('##########'), 240, BODEN)!
  expect(f.y).toBe(BODEN)
  expect(f.von).toBeLessThanOrEqual(240 - 48)
  expect(f.bis).toBeGreaterThanOrEqual(240 + 48)
})

test('neben der Kante ist nichts: links, rechts und über einer Lücke', () => {
  const l = level('..####..##')
  expect(unter(l, 2 * TILE + 5, BODEN - 100)).toMatchObject({ von: 2 * TILE })
  expect(unter(l, 6 * TILE - 5, BODEN - 100)).toMatchObject({ bis: 6 * TILE })
  expect(unter(level('##....####'), 4 * TILE, BODEN - 100)).toBeNull()
})

test('über Wasser liegt kein Schatten, auf dem Surfbrett schon', () => {
  const l = level('~~~~~~~~~~')
  expect(unter(l, 240, BODEN - 60)).toBeNull()
  const brett = { kind: 'plattform', x: 250, y: BODEN } as EntityState
  expect(unter(l, 240, BODEN - 60, [brett])).toEqual({ y: BODEN - 24, von: 178, bis: 322 })
})

test('die Plattform über dem Boden fängt ihn auf, die Wand daneben nicht', () => {
  const l = level('..===.....', '..........', '..........', '....##....', '##########')
  const y = (ROWS - 5) * TILE
  expect(unter(l, 3.5 * TILE, y - 50)).toEqual({ y, von: 2 * TILE, bis: 5 * TILE })
  // Ronja steht an der Stufe: Der Schatten endet an der Wand.
  expect(unter(l, 4 * TILE - 30, BODEN)).toMatchObject({ y: BODEN, bis: 4 * TILE })
})
