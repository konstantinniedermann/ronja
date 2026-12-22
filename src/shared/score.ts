import { TILE } from '../sim/constants'
import type { LevelDef, RunResult } from './types'

const RESERVE = 1.25
export const PUNKTE = { knochen: 10, kissen: 250, ko: 50, serie: 50, herz: 100, fehlerfrei: 500, sekunde: 20 }

/** Richtzeit in Millisekunden: Laufzeit ohne Halt plus ein Viertel. */
export function parTimeMs(level: LevelDef): number {
  return Math.round(((level.width * TILE) / level.speed) * RESERVE * 1000)
}

export type PunkteArt = 'knochen' | 'kissen' | 'ko' | 'serie' | 'herzen' | 'fehlerfrei' | 'zeit'

/** Aufschlüsselung für den Resultatbildschirm; die Summe ist `computeScore`. */
export function punkteTeile(r: RunResult, level: LevelDef): Record<PunkteArt, number> {
  return {
    knochen: r.bones * PUNKTE.knochen,
    kissen: r.pillows * PUNKTE.kissen,
    ko: r.kos * PUNKTE.ko,
    serie: r.serie * PUNKTE.serie,
    herzen: r.helped ? 0 : r.hearts * PUNKTE.herz,
    fehlerfrei: r.noHit && !r.helped ? PUNKTE.fehlerfrei : 0,
    zeit: Math.max(0, Math.round(((parTimeMs(level) - r.timeMs) / 1000) * PUNKTE.sekunde)),
  }
}

export function computeScore(r: RunResult, level: LevelDef): number {
  return Object.values(punkteTeile(r, level)).reduce((summe, p) => summe + p, 0)
}

export function stars(r: RunResult): { ziel: true; fehlerfrei: boolean; kissen: boolean } {
  return { ziel: true, fehlerfrei: r.noHit && !r.helped, kissen: r.pillows >= 3 }
}
