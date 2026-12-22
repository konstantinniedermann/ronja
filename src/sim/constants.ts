// Alle Zahlen aus docs/spec.md §3 und §4. Längen in px, Zeiten in Ticks, Geschwindigkeiten in px/s.
import type { WorldId } from '../shared/types'

export const HZ = 60
export const DT = 1 / HZ
export const TICK_MS = 1000 / HZ

export const TILE = 48
export const ROWS = 11
export const VIEW_HEIGHT = 540
export const VIEW_MIN_WIDTH = 960
export const VIEW_MAX_WIDTH = 1200

export const GRAVITY = 2400
export const MAX_FALL = 900

export const JUMP_VY = -860
export const JUMP_CUT_VY = -350
/** Mindesthöhe eines Sprungs: vorher wird nicht gekappt. */
export const JUMP_MIN_HEIGHT = 48

export const SPIN_VY = -420
export const SPIN_TICKS = 27
export const SPIN_GRAVITY = 0.6

export const COYOTE_TICKS = 6
export const BUFFER_TICKS = 6

export const BOUNCE_ENEMY_VY = -620
export const BOUNCE_SOFA_VY = -1050

export const INVULNERABLE_TICKS = 90
export const MAX_HEARTS = 3
export const HUG_TICKS = 60

export const SIZE = {
  ronja: [60, 44],
  waschmaschine: [56, 64],
  tumbler: [56, 56],
  geschirrspueler: [56, 60],
  backofen: [60, 64],
  knochen: [28, 28],
  kissen: [40, 32],
  checkpoint: [48, 96],
  ziel: [144, 96],
  sofa: [120, 48],
  plattform: [144, 24],
} as const

export const WASCHMASCHINE_TAKT = 90
export const WASCHMASCHINE_HUEPFT = 48 // px hoch, 30 Ticks Flug
export const WASCHMASCHINE_FLUG = 30

export const TUMBLER_VX = -80
export const TUMBLER_WECKT = 672

export const KLAPPE_OFFEN = 60
export const KLAPPE_ZU = 60
export const KLAPPE_LAENGE = 48

export const OFEN_REICHWEITE = 96
export const OFEN_AN = 45
export const OFEN_AUS = 75
/** Die letzten Ticks der Ruhezeit glüht der Ofen. */
export const OFEN_WARNUNG = 20

export const PLATTFORM_WEG = 96
export const PLATTFORM_TAKT = 180

/** Auf Eis gibt es keine Nachsicht nach der Kante. */
export const COYOTE_EIS = 0

/** Vorgaben je Level aus docs/spec.md §5. */
export const LEVEL_VORGABEN: readonly {
  world: WorldId
  speed: number
  width: number
  checkpoints: number
}[] = [
  { world: 'haus', speed: 240, width: 200, checkpoints: 2 },
  { world: 'garten', speed: 260, width: 244, checkpoints: 2 },
  { world: 'wald', speed: 285, width: 297, checkpoints: 3 },
  { world: 'bach', speed: 310, width: 355, checkpoints: 3 },
  { world: 'dorf', speed: 335, width: 419, checkpoints: 4 },
  { world: 'berge', speed: 360, width: 525, checkpoints: 4 },
]
