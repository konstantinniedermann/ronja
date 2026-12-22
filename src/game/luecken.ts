// Wo unter der Bodenlinie kein Boden steht. Dort zeichnet welt.ts eine Füllung hinter die Kacheln.
import { ROWS } from '../sim/constants'
import { fest, kachel } from '../sim/entities'
import type { LevelDef } from '../shared/types'

/** Spalten von (einschliesslich) bis (ausschliesslich) */
export interface Luecke {
  von: number
  bis: number
}

/**
 * Abgründe sind bis unten offen: Dort stürzt Ronja ab. In Senken liegt der Boden nur tiefer, oder es kommt Wasser;
 * dahinter steht eine freundliche Rückwand.
 */
export function luecken(level: LevelDef): { abgruende: Luecke[]; senken: Luecke[] } {
  const abgruende: Luecke[] = []
  const senken: Luecke[] = []
  let von = 0
  let vorher: Luecke[] | null = null
  for (let c = 0; c <= level.width; c++) {
    const liste = c < level.width ? art(c) : null
    if (liste === vorher) continue
    vorher?.push({ von, bis: c })
    vorher = liste
    von = c
  }
  return { abgruende, senken }

  function art(c: number): Luecke[] | null {
    const unten = kachel(level, ROWS - 1, c)
    if (!fest(unten) && unten !== 'wasser') return abgruende
    return fest(kachel(level, ROWS - 2, c)) ? null : senken
  }
}
