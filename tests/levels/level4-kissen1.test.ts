// Kissen 1 im Dorf ist auch mit ungenauen Tipps zu holen.
import { expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import { LANGE, etappe, fenster, haltefenster, holtMitVersatz, kissen, type Tipp } from './level4-hilfen'

const { id } = kissen[0]!
// Vorgeführter Weg ab dem Menschen davor: Tick und Dauer jedes Tipps. Nach Änderungen am Level neu suchen.
const weg: Tipp[] = [
  [134, 4],
  [154, 4],
  [162, 4],
  [170, 4],
  [179, 4],
  [202, 4],
  [222, 52],
  [284, 8],
  [294, 8],
  [308, 8],
  [318, 8],
  [335, 12],
  [354, 18],
  [373, 56],
  [434, 11],
  [447, 4],
  [474, 12],
  [499, 4],
  [513, 1],
  [528, 4],
  [543, 55],
  [600, 15],
  [633, 12],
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

it('lässt jedem Tipp mindestens 5 verschiedene Haltedauern', () => {
  expect(Math.min(...haltefenster(etappe(id, level.kann), id, weg))).toBeGreaterThanOrEqual(5)
})
