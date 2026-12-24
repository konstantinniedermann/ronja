// Kissen 3 im Dorf ist auch mit ungenauen Tipps zu holen.
import { expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import { LANGE, etappe, fenster, holtMitVersatz, kissen, type Tipp } from './level4-hilfen'

const { id } = kissen[2]!
// Vorgeführter Weg ab dem Menschen davor: Tick und Dauer jedes Tipps. Nach Änderungen am Level neu suchen.
const weg: Tipp[] = [
  [99, 1],
  [107, 4],
  [115, 4],
  [133, 12],
  [149, 4],
  [157, 4],
  [165, 1],
  [173, 4],
  [193, 20],
  [218, 8],
  [233, 10],
  [245, 12],
  [261, 50],
  [312, 16],
  [333, 16],
  [362, 4],
  [381, 52],
  [436, 12],
  [459, 4],
  [472, 4],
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
