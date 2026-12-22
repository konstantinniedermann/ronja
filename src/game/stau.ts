// Steht Ronja an einer Stufe, weiss jemand nicht weiter: Nach zwei Sekunden hilft ein Hinweis.
import { HZ } from '../sim/constants'
import type { SimState } from '../shared/types'

const GEDULD = 2 * HZ

export class Stau {
  private ticks = 0
  private x = NaN
  private versucht = false

  /** Einmal pro Tick. */
  tick(s: SimState): void {
    const p = s.player
    if (s.status !== 'laeuft' || !p.onGround || p.vx !== 0) {
      this.ticks = 0
      if (p.x === this.x && !p.onGround) this.versucht = true
      return
    }
    if (p.x !== this.x) {
      this.x = p.x
      this.versucht = false
      this.ticks = 0
    }
    this.ticks++
  }

  /** Schlüssel in HINWEISE. War der erste Sprung zu kurz, hilft «länger halten» mehr. */
  get hilfe(): 'stufe' | 'halten' | null {
    if (this.ticks < GEDULD) return null
    return this.versucht ? 'halten' : 'stufe'
  }
}
