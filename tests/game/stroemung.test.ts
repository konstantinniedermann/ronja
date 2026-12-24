import { expect, test } from 'vitest'
import { stroeme } from '../../src/game/stroemung'
import type { LevelDef, TileKind } from '../../src/shared/types'
import { minilevel } from '../fixtures/minilevel'

const ZEICHEN: Record<string, TileKind> = {
  '.': 'leer',
  '#': 'boden',
  '>': 'strom_vor',
  '<': 'strom_zurueck',
  '~': 'wasser',
}
/** Zwei Zeilen über einem festen Grund. */
function level(oben: string, boden: string): LevelDef {
  const reihe = (z: string) => [...z].map((x) => ZEICHEN[x]!)
  const leer = boden.replace(/./g, '.')
  const tiles = [...Array(8).fill(leer), oben, boden, boden.replace(/[^.~]/g, '#')].map(reihe)
  return { ...minilevel, width: boden.length, tiles, entities: [] }
}
const flach = (boden: string) => stroeme(level(boden.replace(/./g, '.'), boden))

test('fasst Strömung zu Läufen zusammen, mit Ufer an beiden Seiten', () => {
  const { laeufe, kanten } = flach('##>>>>##<<##')
  expect(laeufe).toEqual([
    { von: 2, bis: 6, r: 9, richtung: 1 },
    { von: 8, bis: 10, r: 9, richtung: -1 },
  ])
  expect(kanten).toEqual([
    { c: 2, r: 9, land: -1 },
    { c: 6, r: 9, land: 1 },
    { c: 8, r: 9, land: -1 },
    { c: 10, r: 9, land: 1 },
  ])
})

test('treffen zwei Ströme aufeinander, steht dort Gischt statt Ufer', () => {
  expect(flach('#>><<#').kanten).toEqual([
    { c: 1, r: 9, land: -1 },
    { c: 3, r: 9, land: 0 },
    { c: 5, r: 9, land: 1 },
  ])
})

test('kein Ufer am Abgrund, am tiefen Wasser und vor einer Wand', () => {
  expect(flach('#>>..#').kanten).toEqual([{ c: 1, r: 9, land: -1 }])
  expect(flach('#>>~~#').kanten).toEqual([{ c: 1, r: 9, land: -1 }])
  expect(stroeme(level('....##', '#>>>##')).kanten).toEqual([{ c: 1, r: 9, land: -1 }])
})

test('unter einer Kachel fliesst nichts Sichtbares', () => {
  expect(stroeme(level('..##..', '#>>>>#')).laeufe).toEqual([
    { von: 1, bis: 2, r: 9, richtung: 1 },
    { von: 4, bis: 5, r: 9, richtung: 1 },
  ])
})
