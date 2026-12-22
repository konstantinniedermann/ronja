import { expect, test } from 'vitest'
import { luecken } from '../../src/game/luecken'
import { LEVELS } from '../../src/levels/index'
import { ROWS } from '../../src/sim/constants'
import { fest, kachel } from '../../src/sim/entities'
import { minilevel } from '../fixtures/minilevel'
import type { LevelId, TileKind } from '../../src/shared/types'

/** Je Spalte die beiden untersten Reihen: B = Boden, . = leer, w = Wasser */
function level(oben: string, unten: string) {
  const art: Record<string, TileKind> = { B: 'boden', '.': 'leer', w: 'wasser' }
  const reihe = (s: string) => [...s].map((z) => art[z]!)
  const leer = reihe('.'.repeat(oben.length))
  const tiles = [...Array.from({ length: ROWS - 2 }, () => leer), reihe(oben), reihe(unten)]
  return { ...minilevel, width: oben.length, tiles }
}

test('tieferer Boden und Wasser sind Senken, bis unten offene Spalten Abgründe', () => {
  expect(luecken(level('BB..BB..BB', 'BBBBBB..BB'))).toEqual({
    senken: [{ von: 2, bis: 4 }],
    abgruende: [{ von: 6, bis: 8 }],
  })
  expect(luecken(level('B..B', 'BwwB')).senken).toEqual([{ von: 1, bis: 3 }])
})

test('Senke neben Abgrund, auch am Rand des Levels', () => {
  expect(luecken(level('...B..', 'BB.B.B'))).toEqual({
    senken: [
      { von: 0, bis: 2 },
      { von: 5, bis: 6 },
    ],
    abgruende: [
      { von: 2, bis: 3 },
      { von: 4, bis: 5 },
    ],
  })
})

test.each([0, 1, 2, 3, 4, 5] as LevelId[])('Level %i: Abgrund und Senke überschneiden sich nie', (id) => {
  const l = LEVELS[id]
  const { abgruende, senken } = luecken(l)
  for (let c = 0; c < l.width; c++) {
    const drin = (liste: typeof senken) => liste.some(({ von, bis }) => c >= von && c < bis)
    const unten = kachel(l, ROWS - 1, c)
    expect(drin(abgruende)).toBe(!fest(unten) && unten !== 'wasser')
    if (drin(senken)) expect(drin(abgruende)).toBe(false)
  }
})
