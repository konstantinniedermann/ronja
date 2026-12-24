// Seichte Strömung: Glanz, der mit dem Wasser zieht, und Ufer, wo sie auf trockenen Boden trifft.
// Die Kacheln selbst samt Pfeilen zeichnet welt.ts.
import type Phaser from 'phaser'
import { ROWS, STROM_VOR, STROM_ZURUECK, TILE } from '../sim/constants'
import { fest, kachel } from '../sim/entities'
import type { LevelDef } from '../shared/types'
import { EBENE } from './effekte'

export interface Strom {
  /** Spalten von (einschliesslich) bis (ausschliesslich) */
  von: number
  bis: number
  r: number
  /** 1 = nach rechts */
  richtung: 1 | -1
}
/** Kante am linken Rand der Spalte c. `land`: Auf dieser Seite ist es trocken; 0, wo zwei Ströme aufeinandertreffen. */
export interface Kante {
  c: number
  r: number
  land: -1 | 0 | 1
}

export function stroeme(level: LevelDef): { laeufe: Strom[]; kanten: Kante[] } {
  const laeufe: Strom[] = []
  const kanten: Kante[] = []
  const art = (r: number, c: number): -1 | 0 | 1 => {
    if (r > 0 && fest(kachel(level, r - 1, c))) return 0
    const k = kachel(level, r, c)
    return k === 'strom_vor' ? 1 : k === 'strom_zurueck' ? -1 : 0
  }
  /** Trockener Boden auf gleicher Höhe; vor einer Wand oder am Abgrund gibt es kein Ufer. */
  const trocken = (r: number, c: number) =>
    fest(kachel(level, r, c)) && art(r, c) === 0 && !(r > 0 && fest(kachel(level, r - 1, c)))
  for (let r = 0; r < ROWS; r++) {
    let von = 0
    for (let c = 1; c <= level.width; c++) {
      const vorher = art(r, c - 1)
      const jetzt = c < level.width ? art(r, c) : 0
      if (vorher === jetzt) continue
      if (vorher !== 0) laeufe.push({ von, bis: c, r, richtung: vorher })
      if (vorher !== 0 && jetzt !== 0) kanten.push({ c, r, land: 0 })
      else if (jetzt !== 0 && trocken(r, c - 1)) kanten.push({ c, r, land: -1 })
      else if (vorher !== 0 && c < level.width && trocken(r, c)) kanten.push({ c, r, land: 1 })
      von = c
    }
  }
  laeufe.sort((a, b) => a.von - b.von)
  kanten.sort((a, b) => a.c - b.c)
  return { laeufe, kanten }
}

/** So tief reicht das Wasser in der Kachel, Weltpixel. */
const TIEF = 24
/** px/s bei normalem Tempo */
const ZUG = 110
const GLANZ_B = 384
/** So viel vom Uferbild liegt auf dem Trockenen, dort verdecken Kiesel die gerade Kante. */
const UFER_LAND = 16

export class Stroemung {
  private readonly laeufe: Strom[]
  private readonly kanten: Kante[]
  private readonly glanz: Phaser.GameObjects.TileSprite[] = []
  private readonly ufer: Phaser.GameObjects.Image[] = []

  constructor(
    private readonly szene: Phaser.Scene,
    level: LevelDef,
    /** Wenig Bewegung gewünscht: Der Glanz steht, die Pfeile in den Kacheln zeigen die Richtung. */
    private readonly ruhig: boolean,
  ) {
    const { laeufe, kanten } = stroeme(level)
    this.laeufe = laeufe
    this.kanten = kanten
  }

  zeichne(x: number, breite: number, zeit: number): void {
    const t = this.ruhig ? 0 : zeit
    let n = 0
    for (const { von, bis, r, richtung } of this.laeufe) {
      const l = von * TILE
      const b = (bis - von) * TILE
      if (l + b < x || l > x + breite) continue
      const g = (this.glanz[n++] ??= this.szene.add
        .tileSprite(0, 0, 16, 16, 'stromglanz', '__BASE')
        .setOrigin(0)
        .setTileScale(0.5)
        .setDepth(EBENE.kachel + 0.3))
      const zug = ZUG * (richtung > 0 ? STROM_VOR : -STROM_ZURUECK)
      g.setPosition(l, r * TILE)
        .setSize(b, TIEF)
        .setVisible(true)
      g.tilePositionX = l * 2 - ((t * zug * 2) % GLANZ_B)
    }
    for (let i = n; i < this.glanz.length; i++) this.glanz[i]!.setVisible(false)

    n = 0
    for (const { c, r, land } of this.kanten) {
      const kante = c * TILE
      if (kante < x - TILE || kante > x + breite + TILE) continue
      const b = (this.ufer[n++] ??= this.szene.add.image(0, 0, 'stromufer', '0').setDepth(EBENE.kachel + 0.4))
      const nr = land === 0 ? '1' : '0'
      if (b.frame.name !== nr) b.setFrame(nr)
      // Gezeichnet ist das Land links; für die andere Seite gespiegelt.
      b.setOrigin(land === 0 ? 0.5 : land < 0 ? 0 : 1, 0)
        .setFlipX(land > 0)
        .setScale(0.5)
        .setPosition(kante + land * UFER_LAND, r * TILE)
        .setVisible(true)
    }
    for (let i = n; i < this.ufer.length; i++) this.ufer[i]!.setVisible(false)
  }
}
