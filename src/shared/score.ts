import { TILE } from '../sim/constants'
import type { LevelDef, RunResult } from './types'

const RESERVE = 1.25
export const PUNKTE = { knochen: 10, kissen: 250, ko: 50, serie: 50, herz: 100, fehlerfrei: 500, sekunde: 20 }

/** Richtzeit in Millisekunden: Laufzeit ohne Halt plus ein Viertel. */
export function parTimeMs(level: LevelDef): number {
  return Math.round(((level.width * TILE) / level.speed) * RESERVE * 1000)
}

/** Bonus für das k.o. Nummer `kette` einer Serie; die Simulation zählt dieselben Schritte in `serie`. */
export const serienBonus = (kette: number): number => (kette - 1) * PUNKTE.serie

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

export const KISSEN_JE_LEVEL = 3

/** Nummern aller Kissen aus diesem Lauf und den früheren, aufsteigend und je einmal. */
export function alleKissen(r: RunResult, gefunden: readonly number[] = []): number[] {
  return [...new Set([...gefunden, ...r.kissen])].sort((a, b) => a - b)
}

/** `gefunden`: Kissen früherer Läufe. Der Kissen-Stern zählt alle Läufe zusammen. */
export function stars(
  r: RunResult,
  gefunden: readonly number[] = [],
): { ziel: true; fehlerfrei: boolean; kissen: boolean } {
  return {
    ziel: true,
    fehlerfrei: r.noHit && !r.helped,
    kissen: alleKissen(r, gefunden).length >= KISSEN_JE_LEVEL,
  }
}
