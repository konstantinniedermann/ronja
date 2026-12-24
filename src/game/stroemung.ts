// Seichte Strömung: grosse Schaumkeile, die mit dem Wasser ziehen, Ufer, wo sie auf trockenen Boden trifft, und die
// Spur an Ronjas Pfoten. Die Kacheln darunter zeichnet welt.ts.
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

/** Oberkante und Höhe des Strombetts in der Kachel, Weltpixel; darüber liegt der Schaum der Kachel. */
const BETT = { ab: 5.5, hoch: 27.5 }
/** Ebenso für die Schaumkeile: rund 20 CSS-Pixel hoch auf dem kleinsten Handy. */
const KEIL = { ab: 2, hoch: 29 }
/** px/s bei normalem Tempo */
const ZUG = 110
/** Breite der Keiltextur in Bildpixeln */
const KEIL_B = 192
/** So viel vom Uferbild liegt auf dem Trockenen, dort verdecken Kiesel die gerade Kante. */
const UFER_LAND = 16

export class Stroemung {
  private readonly laeufe: Strom[]
  private readonly kanten: Kante[]
  private readonly bett: Phaser.GameObjects.TileSprite[] = []
  private readonly keile: Phaser.GameObjects.TileSprite[] = []
  private readonly ufer: Phaser.GameObjects.Image[] = []
  private readonly spur: Phaser.GameObjects.Image

  constructor(
    private readonly szene: Phaser.Scene,
    level: LevelDef,
    /** Wenig Bewegung gewünscht: Die Keile stehen und zeigen die Richtung trotzdem. */
    private readonly ruhig: boolean,
  ) {
    const { laeufe, kanten } = stroeme(level)
    this.laeufe = laeufe
    this.kanten = kanten
    this.spur = szene.add
      .image(0, 0, 'stromspur', '0')
      .setDepth(EBENE.ronja - 0.2)
      .setVisible(false)
  }

  zeichne(x: number, breite: number, zeit: number): void {
    const t = this.ruhig ? 0 : zeit
    let n = 0
    for (const { von, bis, r, richtung } of this.laeufe) {
      const l = von * TILE
      const b = (bis - von) * TILE
      if (l + b < x || l > x + breite) continue
      const bett = (this.bett[n] ??= this.streifen('strombett', 0.3))
      bett
        .setPosition(l, r * TILE + BETT.ab)
        .setSize(b, BETT.hoch)
        .setVisible(true)
      const keil = (this.keile[n] ??= this.streifen('stromkeil_vor', 0.35))
      n++
      const key = richtung > 0 ? 'stromkeil_vor' : 'stromkeil_zurueck'
      if (keil.texture.key !== key) keil.setTexture(key, '__BASE')
      const zug = ZUG * (richtung > 0 ? STROM_VOR : -STROM_ZURUECK)
      keil
        .setPosition(l, r * TILE + KEIL.ab)
        .setSize(b, KEIL.hoch)
        .setVisible(true)
      keil.tilePositionX = -((t * zug * 2) % KEIL_B)
    }
    for (let i = n; i < this.bett.length; i++) {
      this.bett[i]!.setVisible(false)
      this.keile[i]!.setVisible(false)
    }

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

  /** Mit dem Strom zieht Ronja lange Streifen nach, dagegen schiebt sie eine Bugwelle. 0: Sie steht nicht im Wasser. */
  zeichneSpur(richtung: -1 | 0 | 1, x: number, y: number, zeit: number): void {
    this.spur.setVisible(richtung !== 0)
    if (richtung === 0) return
    const mit = richtung > 0
    const nr = mit ? '0' : '1'
    if (this.spur.frame.name !== nr) this.spur.setFrame(nr)
    const puls = this.ruhig ? 0 : Math.sin(zeit * (mit ? 16 : 22)) * 0.1
    this.spur
      .setOrigin(mit ? 1 : 0, 1)
      .setPosition(mit ? x - 16 : x + 24, y + 3)
      .setScale(0.5 * (1 + puls), 0.5 * (1 - puls))
  }

  private streifen(key: string, tiefe: number): Phaser.GameObjects.TileSprite {
    return this.szene.add
      .tileSprite(0, 0, 16, 16, key, '__BASE')
      .setOrigin(0)
      .setTileScale(0.5)
      .setDepth(EBENE.kachel + tiefe)
  }
}
