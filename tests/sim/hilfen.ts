import { createSim, step } from '../../src/sim/sim'
import type { EntityKind, Input, LevelDef, SimEvent, SimState, TileKind } from '../../src/shared/types'

/** Oberkante des Bodens in den Testlevels. */
export const BODEN = 9 * 48
export const START_X = 200

interface Bau {
  objekte?: [EntityKind, number, number?][]
  kachel?: (r: number, c: number) => TileKind | undefined
  speed?: number
  hints?: LevelDef['hints']
  kann?: LevelDef['kann']
}

/** Flaches Level; `kachel` ersetzt einzelne Kacheln. Objekte: Art, x, y in px. */
export function bau({ objekte = [], kachel, speed = 240, hints = [], kann = [] }: Bau = {}): LevelDef {
  const width = 200
  return {
    id: 1,
    world: 'garten',
    speed,
    width,
    height: 11,
    tiles: Array.from({ length: 11 }, (_, r) =>
      Array.from({ length: width }, (_, c) => kachel?.(r, c) ?? (r >= 9 ? 'boden' : 'leer')),
    ),
    start: { x: START_X, y: BODEN },
    entities: objekte.map(([kind, x, y = BODEN], id) => ({ id, kind, x, y })),
    hints,
    kann,
  }
}

export const AUS: Input = { down: false, pressed: false }
export const TIPP: Input = { down: true, pressed: true }
export const HALT: Input = { down: true, pressed: false }

export function einfrieren<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o)
    Object.values(o).forEach(einfrieren)
  }
  return o
}

/** Führt Ticks aus und prüft nebenbei, dass `step` seine Eingabe nie verändert (eingefroren). */
export class Lauf {
  s: SimState
  ereignisse: SimEvent[] = []
  constructor(
    readonly level: LevelDef,
    aenderung: Partial<Omit<SimState, 'player'>> & { player?: Partial<SimState['player']> } = {},
  ) {
    const s = createSim(level)
    this.s = einfrieren({ ...s, ...aenderung, player: { ...s.player, ...aenderung.player } })
    einfrieren(level)
  }
  tick(input: Input = AUS, n = 1): this {
    for (let i = 0; i < n; i++) {
      this.s = einfrieren(step(this.s, this.level, input))
      this.ereignisse.push(...this.s.events)
    }
    return this
  }
  bis(bedingung: (s: SimState) => boolean, input: Input = AUS, max = 1000): this {
    for (let i = 0; i < max; i++) {
      if (bedingung(this.s)) return this
      this.tick(input)
    }
    throw new Error('Bedingung nie erfüllt')
  }
  /** Sprunghöhe über dem jetzigen Stand bis zum Scheitel. */
  hoehe(input: Input = AUS): number {
    const y = this.s.player.y
    this.bis((s) => s.player.vy >= 0, input)
    return y - this.s.player.y
  }
  anzahl(type: SimEvent['type']): number {
    return this.ereignisse.filter((e) => e.type === type).length
  }
}

/** Zustand in der Luft: fällt mit 300 px/s. */
export const fallend = (x: number, y: number) => ({
  coyote: 0,
  player: { x, y, vy: 300, onGround: false },
})
