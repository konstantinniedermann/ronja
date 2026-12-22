// Schatten liegen nur dort, wo Boden ist: Über Kanten hinaus wird abgeschnitten.
import type Phaser from 'phaser'
import { ROWS, SIZE, TILE } from '../sim/constants'
import { fest, kachel } from '../sim/entities'
import type { EntityState, LevelDef } from '../shared/types'

/** Tragende Fläche: Höhe und waagrechte Grenzen in Weltpixeln. */
export interface Flaeche {
  y: number
  von: number
  bis: number
}
/** Masse des Schattenbilds */
const BILD = { breite: 128, hoehe: 32 }

/** Oberkante des Bodens in Spalte c, von Zeile r abwärts. -1: Wasser oder nichts. */
function oberste(level: LevelDef, c: number, r: number): number {
  if (c < 0 || c >= level.width) return -1
  for (; r < ROWS; r++) {
    const k = kachel(level, r, c)
    if (k === 'wasser') return -1
    if (k === 'einweg') return r
    // Mitten in einer Wand ist keine Fläche.
    if (fest(k)) return r > 0 && fest(kachel(level, r - 1, c)) ? -1 : r
  }
  return -1
}

/** Nächste Fläche unter dem Körper [x − halb, x + halb], begrenzt auf x ± weit. */
export function flaecheUnter(
  level: LevelDef,
  objekte: readonly EntityState[],
  x: number,
  y: number,
  halb: number,
  weit: number,
): Flaeche | null {
  const start = Math.max(0, Math.ceil((y - 2) / TILE))
  let zeile = -1
  for (let c = Math.floor((x - halb) / TILE), ende = Math.ceil((x + halb) / TILE); c < ende; c++) {
    const r = oberste(level, c, start)
    if (r >= 0 && (zeile < 0 || r < zeile)) zeile = r
  }
  let f: Flaeche | null = null
  if (zeile >= 0) {
    let von = Infinity
    let bis = -Infinity
    for (let c = Math.floor((x - weit) / TILE), ende = Math.ceil((x + weit) / TILE); c < ende; c++) {
      if (oberste(level, c, start) !== zeile) {
        // Eine Lücke rechts vom Körper beendet die Fläche, eine links davon beginnt sie neu.
        if (c * TILE >= x + halb) break
        if ((c + 1) * TILE <= x - halb) von = bis = NaN
        continue
      }
      if (!(von <= c * TILE)) von = c * TILE
      bis = (c + 1) * TILE
    }
    f = { y: zeile * TILE, von, bis }
  }
  for (const e of objekte) {
    if (e.kind !== 'plattform') continue
    const oben = e.y - SIZE.plattform[1]
    const breit = SIZE.plattform[0] / 2
    if (Math.abs(e.x - x) < breit + halb && oben >= y - 2 && (!f || oben < f.y))
      f = { y: oben, von: e.x - breit, bis: e.x + breit }
  }
  return f
}

/** Legt den Schatten um x auf die Fläche. `sx`, `sy`: Skalierung des Schattenbilds. */
export function legeSchatten(
  bild: Phaser.GameObjects.Image,
  f: Flaeche | null,
  x: number,
  sx: number,
  sy: number,
  alpha = 1,
): void {
  const links = x - (BILD.breite / 2) * sx
  const von = f ? Math.max(0, (f.von - links) / sx) : 0
  const bis = f ? Math.min(BILD.breite, (f.bis - links) / sx) : 0
  bild.setVisible(bis > von)
  if (!f || bis <= von) return
  bild
    .setPosition(x, f.y + 1)
    .setScale(sx, sy)
    .setAlpha(alpha)
    .setCrop(von, 0, bis - von, BILD.hoehe)
}
