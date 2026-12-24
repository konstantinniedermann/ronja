// Alle Zahlen aus docs/spec.md §3 und §4. Längen in px, Zeiten in Ticks, Geschwindigkeiten in px/s.
import type { Faehigkeit, WorldId } from '../shared/types'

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
  wind: [144, 288],
  schneeball: [96, 96],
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

export const SEGEL_FALL = 110
export const SEGEL_TICKS = 50
export const WIND_STEIGT = -300
export const WIND_KRAFT = 1800

export const STROM_VOR = 1.4
export const STROM_ZURUECK = 0.7

export const WAND_FALL = 140
export const WAND_VY = -760
export const WAND_NACHSICHT = 6
/** Bis so hoch über den Füssen hüpft sie gerade hinauf, statt sich abzustossen. */
export const WAND_STUFE = 2 * TILE
/** So oft wirft dieselbe Stelle Ronja höchstens nach links zurück, mit der Rettungsblase seltener. */
export const WAND_WUERFE = 5
export const WAND_WUERFE_BLASE = 3

export const SCHNEEBALL_ABSTAND = 240
export const SCHNEEBALL_TEMPO = 0.97
export const SCHNEEBALL_WEG = 28 * TILE
/** So viele px je Tick steigt oder sinkt er an Stufen. */
export const SCHNEEBALL_STEIGT = 15

/** Beim so vielten Herzverlust im selben Abschnitt kommt die Rettungsblase. */
export const BLASE_AB = 3
export const RETTUNG_VY = -1250
/** Unter einer niedrigen Decke federt die Blase oft; gemeldet wird höchstens so selten. */
export const RETTUNG_MELDET = 20

/** Auf Eis gibt es keine Nachsicht nach der Kante. */
export const COYOTE_EIS = 0

/** Vorgaben je Level aus docs/spec.md §5. */
export const LEVEL_VORGABEN: readonly {
  world: WorldId
  speed: number
  width: number
  checkpoints: number
  kann: readonly Faehigkeit[]
}[] = [
  { world: 'haus', speed: 240, width: 200, checkpoints: 2, kann: [] },
  { world: 'garten', speed: 260, width: 330, checkpoints: 3, kann: ['segeln'] },
  { world: 'wald', speed: 285, width: 430, checkpoints: 4, kann: ['segeln'] },
  { world: 'bach', speed: 310, width: 540, checkpoints: 5, kann: ['segeln'] },
  { world: 'dorf', speed: 335, width: 660, checkpoints: 6, kann: ['segeln', 'wandsprung'] },
  { world: 'berge', speed: 360, width: 820, checkpoints: 7, kann: ['segeln', 'wandsprung'] },
]
