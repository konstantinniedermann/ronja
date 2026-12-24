// Wer an einer hängenden Wand tippt, fliegt zurück nach links. Dort darf nichts Gefährliches warten.
import type { EntityKind, LevelDef, SimState } from '../../src/shared/types'
import { ROWS, TILE } from '../../src/sim/constants'
import { fest, kachel } from '../../src/sim/entities'
import { createSim, step } from '../../src/sim/sim'

/** Oberkante des durchgehenden Bodens in einer Spalte, null über einem Abgrund. */
export function bodenZeile(level: LevelDef, c: number): number | null {
  if (!fest(kachel(level, ROWS - 1, c))) return null
  let r = ROWS - 1
  while (fest(kachel(level, r - 1, c))) r--
  return r
}

/**
 * Spalten mit einer Wand nach links, die über begehbarem Boden hängt. Seitenwände von Abgründen zählen nicht: Wer sie
 * berührt, stürzt schon.
 */
export function haengendeWaende(level: LevelDef): number[] {
  const gefunden: number[] = []
  for (let c = 1; c < level.width; c++) {
    const boden = bodenZeile(level, c - 1)
    if (boden === null) continue
    for (let r = 0; r < boden - 1; r++)
      if (fest(kachel(level, r, c)) && !fest(kachel(level, r, c - 1)) && (bodenZeile(level, c) ?? ROWS) > r) {
        gefunden.push(c)
        break
      }
  }
  return gefunden
}

/** So weit links der Wand beginnen die Anläufe, in Kacheln. */
const ANLAUF = 9
const WARTEN = [0, 4, 9, 15, 22, 30]
/** Zweiter Tipp so viele Ticks nach dem Wandsprung, null für keinen */
const NOCHMALS = [null, 3, 9, 15, 24, 36]
const HALTEN = [2, 14, 400]
/** So lange nach der Landung darf nichts geschehen. */
const RUHE = 60

const schadenIn = (s: SimState) => s.events.find((e) => e.type === 'treffer' || e.type === 'sturz')
const beruehrt = (s: SimState) => !s.player.onGround && (s.wand || s.wandRest > 0)

export interface Rueckwurf {
  /** So viele verschiedene Tippfolgen warfen Ronja nach links zurück. */
  geworfen: number
  /** Ort und Art jedes Schadens mit einem Beispiel */
  schaden: string[]
  /** Der am weitesten links liegende Landeort, in Spalten */
  weitester: number
}

/**
 * Springt die Wand in Spalte c von links an und tippt dort. Danach: gar nichts oder noch ein Tipp, kurz, mittel oder
 * lang gehalten, und an jeder weiteren Wand wahlweise wieder ein Tipp.
 */
export function rueckwurf(ganz: LevelDef, c: number): Rueckwurf {
  // Nur was in der Nähe steht, sonst rechnet es zu lange.
  const nah = 40 * TILE
  const level: LevelDef = {
    ...ganz,
    entities: ganz.entities.filter(
      (e) => Math.abs(e.x - c * TILE) < nah && !(['knochen', 'kissen'] as EntityKind[]).includes(e.kind),
    ),
  }
  const frisch = createSim(level)
  // Schon besuchte Menschen fangen sie nicht nochmals auf.
  const entities = frisch.entities.map((e) =>
    e.kind === 'checkpoint' && e.x < c * TILE ? { ...e, phase: 'aktiv' as const } : e,
  )
  const orte = new Map<string, string>()
  let geworfen = 0
  let weitester = c

  const danach = (
    kick: SimState,
    nochmals: number | null,
    halten: number,
    weiter: number | null,
    wie: string,
  ) => {
    let s = kick
    let anWand = 0
    let unten = -1
    let wandtipp = -99
    for (let t = 1; t < 700 && s.status === 'laeuft'; t++) {
      anWand = beruehrt(s) ? anWand + 1 : 0
      let pressed = t === nochmals
      if (weiter !== null && anWand > weiter) {
        pressed = true
        wandtipp = t
        anWand = 0
      }
      const seit = nochmals === null || t < nochmals ? t : t - nochmals
      const loslassen = nochmals !== null && t === nochmals - 1
      const down = pressed || (!loslassen && seit < halten) || t - wandtipp < halten
      s = step(s, level, { down, pressed })
      const e = schadenIn(s)
      if (e) {
        const ort = `${e.type} in Spalte ${Math.floor(e.x / TILE)}`
        if (!orte.has(ort)) orte.set(ort, wie)
        return
      }
      if (s.player.onGround && unten < 0) {
        const r = bodenZeile(level, Math.floor(s.player.x / TILE))
        if (r !== null && s.player.y >= r * TILE) {
          unten = t
          weitester = Math.min(weitester, s.player.x / TILE)
        }
      }
      if (unten >= 0 && t - unten >= RUHE) return
    }
  }

  for (let x = (c - ANLAUF) * TILE; x < c * TILE; x += 12) {
    const r = bodenZeile(level, Math.floor(x / TILE))
    if (r === null) continue
    for (const sprung of [4, 25])
      for (const warten of WARTEN) {
        let s: SimState = { ...frisch, entities, player: { ...frisch.player, x, y: r * TILE } }
        let anWand = 0
        for (let t = 0; t < 200; t++) {
          anWand = beruehrt(s) ? anWand + 1 : 0
          const tippt = anWand > warten
          s = step(s, level, { down: tippt || t < sprung, pressed: tippt || t === 0 })
          if (tippt || schadenIn(s) || (t > 0 && s.player.onGround)) break
        }
        if (s.richtung > 0) continue
        for (const nochmals of NOCHMALS)
          for (const halten of HALTEN)
            for (const weiter of [null, 2, 12]) {
              geworfen++
              const wie = `Absprung bei ${x / TILE}, Wandtipp nach ${warten}, nochmals nach ${nochmals}, hält ${halten}, weitere Wand ${weiter}`
              danach(s, nochmals, halten, weiter, wie)
            }
      }
  }
  return { geworfen, schaden: [...orte].map(([ort, wie]) => `${ort} (${wie})`), weitester }
}
