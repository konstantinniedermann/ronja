// Ronja steht bei 30 % der Breite. Senkrecht bleibt das Bild ruhig und folgt nur auf hohe Wege.
import { ROWS, TILE, VIEW_MAX_WIDTH } from '../sim/constants'
import type { Ansicht } from './ansicht'

const RONJA_BEI = 0.3
/** So viel Platz bleibt über dem Boden, auf dem sie zuletzt stand, bzw. über ihren Füssen im Sprung. */
const UEBER_BODEN = 290
const UEBER_FUESSEN = 150

export class Kamera {
  /** linke und obere Kante des Bildes in der Welt, ohne Wackeln */
  x = 0
  y = 0
  /** Ruhelage oben; y - ruhe ist der Hub (≤ 0) */
  ruhe = 0
  wackelX = 0
  wackelY = 0
  private staerke = 0
  private phase = 0

  /** `ruhig`: Das Gerät wünscht wenig Bewegung, dann wackelt nichts. */
  constructor(private readonly ruhig: () => boolean = () => false) {}

  springe(a: Ansicht, breiteWelt: number, x: number, boden: number): void {
    this.x = this.zielX(a, breiteWelt, x)
    this.y = this.zielY(a, boden, boden)
    this.staerke = this.wackelX = this.wackelY = 0
  }

  folge(a: Ansicht, breiteWelt: number, x: number, y: number, boden: number, dt: number): void {
    this.x = this.zielX(a, breiteWelt, x)
    const ziel = this.zielY(a, y, boden)
    this.y += (ziel - this.y) * (1 - Math.exp(-dt * (ziel < this.y ? 6 : 3)))
    if (this.staerke > 0.2) {
      this.phase += dt * 70
      this.wackelX = Math.sin(this.phase) * this.staerke
      this.wackelY = Math.sin(this.phase * 1.37 + 1) * this.staerke * 0.7
      this.staerke *= Math.exp(-dt * 9)
    } else this.wackelX = this.wackelY = this.staerke = 0
  }

  wackle(px: number): void {
    if (!this.ruhig()) this.staerke = Math.max(this.staerke, px)
  }

  private zielX(a: Ansicht, breiteWelt: number, x: number): number {
    const feld = Math.min(a.breite, VIEW_MAX_WIDTH)
    return Math.max(0, Math.min(x - a.rand - feld * RONJA_BEI, breiteWelt - a.breite))
  }

  private zielY(a: Ansicht, y: number, boden: number): number {
    this.ruhe = a.unten - a.hoehe
    const ueber = Math.min(boden, ROWS * TILE)
    return Math.min(this.ruhe, ueber - UEBER_BODEN, y - UEBER_FUESSEN)
  }
}
