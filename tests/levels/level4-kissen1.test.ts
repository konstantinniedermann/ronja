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
  [180, 4],
  [203, 4],
  [223, 52],
  [280, 8],
  [290, 8],
  [304, 8],
  [314, 8],
  [331, 12],
  [350, 19],
  [370, 56],
  [438, 8],
  [451, 4],
  [478, 12],
  [503, 4],
  [517, 1],
  [532, 4],
  [547, 55],
  [604, 15],
  [637, 12],
  [650, 4],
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
