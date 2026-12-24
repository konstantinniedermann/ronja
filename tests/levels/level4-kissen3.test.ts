// Kissen 3 im Dorf ist auch mit ungenauen Tipps zu holen.
import { expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import { LANGE, etappe, fenster, haltefenster, holtMitVersatz, kissen, type Tipp } from './level4-hilfen'

const { id } = kissen[2]!
// Vorgeführter Weg ab dem Menschen davor: Tick und Dauer jedes Tipps. Nach Änderungen am Level neu suchen.
const weg: Tipp[] = [
  [100, 1],
  [108, 4],
  [116, 4],
  [138, 12],
  [154, 4],
  [162, 4],
  [170, 1],
  [180, 4],
  [226, 8],
  [238, 10],
  [251, 12],
  [266, 48],
  [318, 16],
  [338, 16],
  [366, 4],
  [386, 52],
  [442, 12],
  [464, 4],
  [477, 4],
]

it(
  'geht mit 2 Ticks Versatz und braucht dabei Wandsprung und Segeln',
  () => {
    const anzahl = holtMitVersatz(2)
    expect(anzahl).not.toBeNull()
    expect(anzahl!.wandsprung).toBeGreaterThanOrEqual(2)
    expect(anzahl!.segeln).toBeGreaterThanOrEqual(1)
  },
  LANGE,
)

it('lässt jedem Tipp mindestens 5 Ticks', () => {
  expect(Math.min(...fenster(etappe(id, level.kann), id, weg))).toBeGreaterThanOrEqual(5)
})

it('lässt jedem Tipp mindestens 5 verschiedene Haltedauern', () => {
  expect(Math.min(...haltefenster(etappe(id, level.kann), id, weg))).toBeGreaterThanOrEqual(5)
})
