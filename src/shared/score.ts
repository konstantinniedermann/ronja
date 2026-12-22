import { TILE } from '../sim/constants'
import type { LevelDef, RunResult } from './types'

const RESERVE = 1.25
export const PUNKTE = { knochen: 10, kissen: 250, ko: 50, serie: 50, herz: 100, fehlerfrei: 500, sekunde: 20 }

/** Richtzeit in Millisekunden: Laufzeit ohne Halt plus ein Viertel. */
export function parTimeMs(level: LevelDef): number {
  return Math.round(((level.width * TILE) / level.speed) * RESERVE * 1000)
}

export function computeScore(r: RunResult, level: LevelDef): number {
  const fehlerfrei = r.noHit && !r.helped
  const zeit = Math.max(0, Math.round(((parTimeMs(level) - r.timeMs) / 1000) * PUNKTE.sekunde))
  return (
    r.bones * PUNKTE.knochen +
    r.pillows * PUNKTE.kissen +
    r.kos * PUNKTE.ko +
    r.serie * PUNKTE.serie +
    (r.helped ? 0 : r.hearts * PUNKTE.herz) +
    (fehlerfrei ? PUNKTE.fehlerfrei : 0) +
    zeit
  )
}

export function stars(r: RunResult): { ziel: true; fehlerfrei: boolean; kissen: boolean } {
  return { ziel: true, fehlerfrei: r.noHit && !r.helped, kissen: r.pillows >= 3 }
}
