// Ohne Wandsprung gibt es keinen Umweg zu Kissen 3 im Dorf.
import { expect, it } from 'vitest'
import { solve } from '../../src/sim/bot'
import { DACH, LANGE, ZU_TIEF, etappe, hatKissen, kissen, probiere, steht } from './level4-hilfen'

const { id } = kissen[2]!

it(
  'der Bot findet keinen',
  () => {
    // Er sucht dabei zuerst ohne Segeln: Das deckt den Weg ganz ohne Fähigkeiten mit ab.
    expect(solve(etappe(id, ['segeln']), { noHit: true, slack: 0, pillowId: id })).toBeNull()
  },
  LANGE,
)

it.each([[[]], [['segeln'] as const]])(
  'durchprobierte Tipps von jeder tiefen Fläche führen mit %j auf kein Dach',
  (kann) => {
    const l = etappe(id, kann)
    const hat = hatKissen(l, id)
    const { faelle, treffer } = probiere(
      l,
      (r, von) => (r > DACH ? von : null),
      (s) => steht(s, DACH) || hat(s),
      3,
      ZU_TIEF,
    )
    expect(faelle).toBeGreaterThan(50_000)
    expect(treffer).toEqual([])
  },
  LANGE,
)
