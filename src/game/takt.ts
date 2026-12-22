// Macht aus Bildzeiten feste Simulationsschritte.
import { TICK_MS } from '../sim/constants'

const HOECHSTENS = 5

export class Takt {
  private rest = 0

  /**
   * Wie viele Ticks jetzt fällig sind. Bei `eilig` (neuer Tipp) rechnet mindestens einer sofort, damit der Tipp
   * im selben Bild wirkt; die geborgte Zeit fehlt danach, das Tempo bleibt gleich.
   */
  schritte(dtMs: number, eilig: boolean, faktor = 1): number {
    this.rest = Math.min(this.rest + dtMs, HOECHSTENS * faktor * TICK_MS)
    let n = Math.max(0, Math.floor(this.rest / TICK_MS + 1e-9))
    if (n < 1 && eilig && this.rest >= 0) n = 1
    this.rest -= n * TICK_MS
    return n
  }

  /** Lage zwischen vorletztem (0) und letztem Tick (1). */
  get anteil(): number {
    return Math.min(1, Math.max(0, this.rest / TICK_MS))
  }

  leeren(): void {
    this.rest = 0
  }
}
