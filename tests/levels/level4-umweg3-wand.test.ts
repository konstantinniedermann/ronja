// Mit Wandsprung allein, ohne Segeln, gibt es keinen Umweg zu Kissen 3 im Dorf.
import { expect, it } from 'vitest'
import { solve } from '../../src/sim/bot'
import { SIZE, TILE } from '../../src/sim/constants'
import { LANGE, ZU_TIEF, etappe, hatKissen, hoheWaende, kissen, probiere, steht } from './level4-hilfen'

const { id, x } = kissen[2]!
const l = etappe(id, ['wandsprung'])

it(
  'der Bot findet keinen',
  () => {
    expect(solve(l, { noHit: true, slack: 0, pillowId: id })).toBeNull()
  },
  LANGE,
)

it(
  'durchprobierte Tipps ab dem Dach über dem Schacht führen nicht auf den Giebel',
  () => {
    // Der Schacht selbst führt nur aufs Dach daneben: Von dort und von allem danach geht es los.
    const versatz = l.entities.find((e) => e.id === id)!.x / TILE - x / TILE
    const [dach, giebel] = hoheWaende()
      .filter((w) => w.c * TILE < x)
      .slice(-2)
      .map((w) => w.c + versatz) as [number, number]
    const hat = hatKissen(l, id)
    const { faelle, treffer } = probiere(
      l,
      (_, von, bis) => (bis >= dach && von < giebel ? Math.max(von, dach) : null),
      (s) => hat(s) || (steht(s, 2) && s.player.x > giebel * TILE - SIZE.ronja[0] / 2),
      3,
      ZU_TIEF,
    )
    expect(faelle).toBeGreaterThan(50_000)
    expect(treffer).toEqual([])
  },
  LANGE,
)
