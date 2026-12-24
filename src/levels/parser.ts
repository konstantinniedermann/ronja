// Baut aus ASCII-Abschnitten ein Level. Zeichen: docs/plan.md, Task 2.
import type { EntityDef, EntityKind, Hint, LevelDef, LevelId, TileKind } from '../shared/types'
import { LEVEL_VORGABEN, ROWS, SIZE, TILE } from '../sim/constants'

/** Hinweis ab einer Stelle im Abschnitt; beides ab 0 gezählt, `spalte` darf gebrochen sein. */
export interface HinweisOrt {
  abschnitt: number
  spalte: number
  textKey: string
  waitForTap: boolean
}
export interface LevelMeta {
  id: LevelId
  hints?: readonly HinweisOrt[]
  /** Familienhund auf dem Boden neben der Lehrstelle; Abschnitt, Zeile und Spalte ab 0. */
  lehrer?: { name: string; abschnitt: number; spalte: number; zeile: number }
}

const KACHELN: Readonly<Record<string, TileKind>> = {
  '.': 'leer',
  '#': 'boden',
  '=': 'einweg',
  '~': 'wasser',
  I: 'eis',
  '>': 'strom_vor',
  '<': 'strom_zurueck',
}
const OBJEKTE: Readonly<Record<string, EntityKind>> = {
  o: 'knochen',
  K: 'kissen',
  C: 'checkpoint',
  Z: 'ziel',
  '^': 'sofa',
  M: 'plattform',
  A: 'wind',
  W: 'waschmaschine',
  T: 'tumbler',
  G: 'geschirrspueler',
  B: 'backofen',
  R: 'schneeball',
}

/**
 * Objekte stehen mittig in ihrer Spalte auf der Unterkante ihrer Zeile. Plattformen liegen mit der Oberkante
 * auf der Oberkante ihrer Zeile, gleich hoch wie eine Kachel in dieser Zeile.
 */
export function parseLevel(meta: LevelMeta, chunks: string[][]): LevelDef {
  const vorgabe = LEVEL_VORGABEN[meta.id]!
  const tiles: TileKind[][] = Array.from({ length: ROWS }, () => [])
  const gefunden: Omit<EntityDef, 'id'>[] = []
  const starts: { x: number; y: number }[] = []
  const anfang: number[] = []
  let width = 0

  chunks.forEach((zeilen, a) => {
    const ort = `Level ${meta.id}, Abschnitt ${a + 1}`
    if (zeilen.length !== ROWS) throw new Error(`${ort}: ${zeilen.length} Zeilen statt ${ROWS}`)
    const breite = zeilen[0]!.length
    zeilen.forEach((zeile, r) => {
      if (zeile.length !== breite)
        throw new Error(`${ort}, Zeile ${r + 1}: ${zeile.length} Zeichen statt ${breite}`)
      for (let c = 0; c < breite; c++) {
        const z = zeile[c]!
        const kachel = KACHELN[z]
        const kind = OBJEKTE[z]
        if (!kachel && !kind && z !== 'S')
          throw new Error(`${ort}, Zeile ${r + 1}: unbekanntes Zeichen «${z}» in Spalte ${c + 1}`)
        tiles[r]!.push(kachel ?? 'leer')
        const x = (width + c) * TILE + TILE / 2
        const y = (r + 1) * TILE
        if (z === 'S') starts.push({ x, y })
        if (kind) gefunden.push({ kind, x, y: kind === 'plattform' ? r * TILE + SIZE.plattform[1] : y })
      }
    })
    anfang.push(width)
    width += breite
  })

  if (starts.length !== 1) throw new Error(`Level ${meta.id}: ${starts.length} Starts statt 1`)
  const ziele = gefunden.filter((e) => e.kind === 'ziel').length
  if (ziele !== 1) throw new Error(`Level ${meta.id}: ${ziele} Ziele statt 1`)

  const hints = (meta.hints ?? []).map(({ abschnitt, spalte, textKey, waitForTap }): Hint => {
    const ab = anfang[abschnitt]
    if (ab === undefined) throw new Error(`Level ${meta.id}: Hinweis «${textKey}» ohne Abschnitt`)
    return { fromX: Math.round((ab + spalte) * TILE), textKey, waitForTap }
  })
  let lehrer: LevelDef['lehrer']
  if (meta.lehrer) {
    const { name, abschnitt, spalte, zeile } = meta.lehrer
    const ab = anfang[abschnitt]
    if (ab === undefined) throw new Error(`Level ${meta.id}: Lehrer «${name}» ohne Abschnitt`)
    lehrer = { name, x: (ab + spalte) * TILE + TILE / 2, y: (zeile + 1) * TILE }
  }
  return {
    id: meta.id,
    world: vorgabe.world,
    speed: vorgabe.speed,
    width,
    height: ROWS,
    tiles,
    start: starts[0]!,
    entities: gefunden.sort((a, b) => a.x - b.x || a.y - b.y).map((e, id) => ({ id, ...e })),
    hints,
    kann: vorgabe.kann,
    ...(lehrer && { lehrer }),
  }
}
