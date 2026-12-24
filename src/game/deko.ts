// Streut Zierde über den Boden. Gleiche Spalte, gleiches Ergebnis.
import { fest, kachel } from '../sim/entities'
import { ROWS, TILE } from '../sim/constants'
import type { LevelDef } from '../shared/types'

export interface Deko {
  x: number
  y: number
  /** Nummer in WorldArt.deko */
  art: number
  spiegeln: boolean
}

const ABSTAND = 4
const FREI_UM_OBJEKTE = 100

/** Ganzzahliger Streuwert 0..1, in jedem Browser gleich. */
export function streuwert(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function streueDeko(level: LevelDef, arten: number): Deko[] {
  const aus: Deko[] = []
  if (arten === 0) return aus
  let letzte = -1
  for (let c = 1; c < level.width - 1; c++) {
    let r = 1
    while (r < ROWS && !fest(kachel(level, r, c))) r++
    const eben = (k: number) => fest(kachel(level, r, k)) && kachel(level, r - 1, k) === 'leer'
    if (r >= ROWS || !eben(c - 1) || !eben(c) || !eben(c + 1)) continue
    const x = c * TILE + TILE / 2
    if (level.entities.some((e) => Math.abs(e.x - x) < FREI_UM_OBJEKTE)) continue
    if (level.lehrer && Math.abs(level.lehrer.x - x) < FREI_UM_OBJEKTE) continue
    if (streuwert(c + level.id * 1000) > 0.45) continue
    let art = Math.floor(streuwert(c * 7 + 3) * arten)
    if (art === letzte) art = (art + 1) % arten
    letzte = art
    aus.push({ x, y: r * TILE, art, spiegeln: streuwert(c * 13 + 5) > 0.5 })
    c += ABSTAND
  }
  return aus
}
