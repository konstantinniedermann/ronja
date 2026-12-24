// Kissen 1 im Dorf ist auch mit ungenauen Tipps zu holen.
import { expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import { LANGE, etappe, fenster, holtMitVersatz, kissen, type Tipp } from './level4-hilfen'

const { id } = kissen[0]!
// Vorgeführter Weg ab dem Menschen davor: Tick und Dauer jedes Tipps. Nach Änderungen am Level neu suchen.
const weg: Tipp[] = [
  [134, 4],
  [154, 4],
  [160, 4],
  [166, 4],
  [177, 4],
  [199, 4],
  [219, 52],
  [275, 8],
  [287, 8],
  [301, 8],
  [311, 8],
  [324, 12],
  [347, 18],
  [366, 56],
  [435, 8],
  [447, 23],
  [472, 12],
  [500, 4],
  [515, 4],
  [529, 4],
  [549, 56],
  [609, 8],
  [629, 12],
  [648, 4],
]

it(
  'geht mit 2 Ticks Versatz und braucht dabei den Wandsprung',
  () => {
    const anzahl = holtMitVersatz(0)
    expect(anzahl).not.toBeNull()
    expect(anzahl!.wandsprung).toBeGreaterThanOrEqual(2)
  },
  LANGE,
)

it('lässt jedem Tipp mindestens 5 Ticks', () => {
  expect(Math.min(...fenster(etappe(id, level.kann), id, weg))).toBeGreaterThanOrEqual(5)
})
