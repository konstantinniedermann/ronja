import type { EntityDef, EntityKind, LevelDef, TileKind } from '../../src/shared/types'

// Kleines Level ohne Parser: Boden ab Zeile 9 (y = 432), eine Lücke, ein Gerät, ein Mensch, ein Ziel.
const width = 60
const BODEN_Y = 9 * 48
const luecke = (c: number) => c >= 18 && c < 21

const tiles: TileKind[][] = Array.from({ length: 11 }, (_, r) =>
  Array.from({ length: width }, (_, c): TileKind => (r >= 9 && !luecke(c) ? 'boden' : 'leer')),
)
for (let c = 38; c < 42; c++) tiles[7]![c] = 'einweg'

const objekte: [EntityKind, number, number][] = [
  ['knochen', 10, BODEN_Y],
  ['knochen', 11, BODEN_Y],
  ['waschmaschine', 28, BODEN_Y],
  ['checkpoint', 34, BODEN_Y],
  ['kissen', 40, 7 * 48],
  ['ziel', 54, BODEN_Y],
]
const entities: EntityDef[] = objekte.map(([kind, col, y], id) => ({ id, kind, x: col * 48 + 24, y }))

export const minilevel: LevelDef = {
  id: 1,
  world: 'garten',
  speed: 260,
  width,
  height: 11,
  tiles,
  start: { x: 3 * 48 + 24, y: BODEN_Y },
  entities,
  hints: [],
  kann: [],
}
