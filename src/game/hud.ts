// Anzeige oben: Herzen, Knochen, Kissen, Serie, Pause. Masse in Weltpixeln, Texte aus der Bitmap-Schrift.
import type Phaser from 'phaser'
import { MAX_HEARTS } from '../sim/constants'
import type { SimState } from '../shared/types'
import { SPIEL } from '../ui/texte'
import type { Ansicht } from './ansicht'
import { EBENE } from './effekte'
import type { Kunst } from './kunst'
import { SCHRIFT } from './schrift'

export interface Notch {
  oben: number
  rechts: number
  links: number
}
const KISSEN = 3
/** Kleinste Tippfläche in CSS-Pixeln (Spec §9) plus Reserve */
const KNOPF_CSS = 52

type Bild = Phaser.GameObjects.Image

export class Hud {
  private readonly pillen: Phaser.GameObjects.NineSlice[]
  private readonly herzen: Bild[]
  private readonly kissen: Bild[]
  private readonly knochen: Bild
  private readonly zahl: Phaser.GameObjects.BitmapText
  private readonly serie: Phaser.GameObjects.BitmapText
  private readonly scheibe: Bild
  private readonly pause: Bild
  private readonly key: Record<'herz' | 'herz_leer' | 'kissen' | 'kissen_leer', string>
  private knopf = { x: 0, y: 0, r: 0 }
  private k = 1
  private gezeigt = { herzen: -1, knochen: -1, kissen: -1, kette: 0 }
  private readonly stoss = { herz: 0, knochen: 0, kissen: 0, serie: 0 }
  private serieAlpha = 0
  /** Unterwegs zur Anzeige, zählen erst bei der Ankunft */
  readonly unterwegs = { knochen: 0, kissen: 0 }

  constructor(szene: Phaser.Scene, kunst: Kunst) {
    const fest = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(
      o: T,
    ) => {
      o.setScrollFactor(0)
      o.setDepth(EBENE.hud)
      return o
    }
    this.key = {
      herz: kunst.ui('herz'),
      herz_leer: kunst.ui('herz_leer'),
      kissen: kunst.ui('kissen'),
      kissen_leer: kunst.ui('kissen_leer'),
    }
    this.pillen = [0, 1, 2].map(() =>
      fest(szene.add.nineslice(0, 0, 'pille', '0', 100, 96, 46, 46, 46, 46).setOrigin(0, 0.5)),
    )
    this.herzen = Array.from({ length: MAX_HEARTS }, () => fest(szene.add.image(0, 0, this.key.herz)))
    this.knochen = fest(szene.add.image(0, 0, kunst.ui('knochen')))
    this.zahl = fest(szene.add.bitmapText(0, 0, SCHRIFT, '0', 30).setOrigin(0, 0.5))
    // Über den Knochen, die zur Anzeige fliegen: Die Zahl bleibt lesbar.
    this.zahl.setDepth(EBENE.hud + 2)
    this.kissen = Array.from({ length: KISSEN }, () => fest(szene.add.image(0, 0, this.key.kissen_leer)))
    this.serie = fest(
      szene.add.bitmapText(0, 0, SCHRIFT, '', 32).setOrigin(0.5).setTint(0xffd93d).setVisible(false),
    )
    this.scheibe = fest(szene.add.image(0, 0, 'pausescheibe', '0'))
    this.pause = fest(szene.add.image(0, 0, kunst.ui('pause')))
  }

  richteEin(a: Ansicht, notch: Notch): void {
    const k = (this.k = Math.min(1.5, Math.max(1, 0.72 / a.css)))
    const links = Math.max(a.rand, notch.links / a.css) + 14
    const rechts = a.breite - Math.max(a.rand, notch.rechts / a.css) - 12
    const y = notch.oben / a.css + 12 + 24 * k
    let x = links
    const pille = (i: number, breite: number) => {
      this.pillen[i]!.setPosition(x, y)
        .setSize((breite * k) / (0.5 * k), 96)
        .setScale(0.5 * k)
      const anfang = x
      x += (breite + 10) * k
      return anfang
    }
    const h = pille(0, 134)
    this.herzen.forEach((b, i) => b.setPosition(h + (27 + i * 40) * k, y))
    const n = pille(1, 130)
    this.knochen.setPosition(n + 30 * k, y)
    this.zahl.setPosition(n + 54 * k, y - 1).setFontSize(30 * k)
    const p = pille(2, 144)
    this.kissen.forEach((b, i) => b.setPosition(p + (30 + i * 42) * k, y))
    this.serie.setPosition(a.breite / 2, y + 62 * k)

    const d = Math.max(56, KNOPF_CSS / a.css)
    this.knopf = { x: rechts - d / 2, y: Math.max(y, notch.oben / a.css + 8 + d / 2), r: d / 2 }
    this.scheibe.setPosition(this.knopf.x, this.knopf.y).setDisplaySize(d, d)
    this.pause.setPosition(this.knopf.x, this.knopf.y)
    this.passe(this.pause, d * (this.pause.texture.key === 'pauseknopf' ? 1 : 0.62))
    this.passe(this.knochen, 38 * k)
    this.gezeigt.herzen = this.gezeigt.kissen = -1
  }

  /** Punkt in Weltpixeln ab Bildecke. Rundherum etwas Spielraum, damit niemand danebentippt. */
  aufPause(x: number, y: number): boolean {
    return x > this.knopf.x - this.knopf.r - 8 && y < this.knopf.y + this.knopf.r + 8
  }

  get zielKnochen() {
    return this.knochen
  }
  zielKissen(nr: number) {
    return this.kissen[Math.min(KISSEN - 1, Math.max(0, nr))]!
  }
  zielHerz(nr: number) {
    return this.herzen[Math.min(MAX_HEARTS - 1, Math.max(0, nr))]!
  }

  zeichne(s: SimState, zeit: number, dt: number): void {
    const g = this.gezeigt
    const st = this.stoss
    for (const k of ['herz', 'knochen', 'kissen', 'serie'] as const) st[k] = Math.max(0, st[k] - dt * 3)
    if (s.hearts !== g.herzen) {
      if (g.herzen >= 0) st.herz = 1
      g.herzen = s.hearts
      this.herzen.forEach((b, i) => b.setTexture(i < s.hearts ? this.key.herz : this.key.herz_leer))
    }
    const knochen = s.bones - this.unterwegs.knochen
    if (knochen !== g.knochen) {
      if (g.knochen >= 0) st.knochen = 1
      g.knochen = knochen
      this.zahl.setText(String(knochen))
    }
    const kissen = s.pillows - this.unterwegs.kissen
    if (kissen !== g.kissen) {
      if (g.kissen >= 0) st.kissen = 1
      g.kissen = kissen
      this.kissen.forEach((b, i) => b.setTexture(i < kissen ? this.key.kissen : this.key.kissen_leer))
    }
    // Das letzte Herz klopft: wenig Leben erkennt man auch ohne Farbe.
    this.herzen.forEach((b, i) => {
      const klopft = s.hearts === 1 && i === 0 ? Math.max(0, Math.sin(zeit * 7)) * 0.16 : 0
      this.passe(b, 36 * this.k * (1 + klopft + Math.sin(st.herz * Math.PI) * 0.35))
      b.rotation = Math.sin(st.herz * 18) * st.herz * 0.2
    })
    this.kissen.forEach((b) => this.passe(b, 34 * this.k * (1 + Math.sin(st.kissen * Math.PI) * 0.3)))
    this.passe(this.knochen, 38 * this.k * (1 + Math.sin(st.knochen * Math.PI) * 0.3))

    if (s.chain !== g.kette) {
      if (s.chain >= 2) {
        this.serie.setText(this.serienText(s.chain))
        st.serie = 1
      }
      g.kette = s.chain
    }
    const ziel = s.chain >= 2 ? 1 : 0
    this.serieAlpha += (ziel - this.serieAlpha) * (1 - Math.exp(-dt * (ziel ? 30 : 5)))
    this.serie.setVisible(this.serieAlpha > 0.03)
    if (this.serie.visible)
      this.serie
        .setAlpha(this.serieAlpha)
        .setScale(this.k * (1 + st.serie * 0.45))
        .setRotation(Math.sin(zeit * 6) * 0.03)
  }

  serienText(n: number): string {
    return `${SPIEL.serie} ×${n}`
  }

  /** Bild auf eine Höhe bringen, egal wie gross die Datei ist. */
  private passe(b: Bild, hoehe: number): void {
    b.setScale(hoehe / Math.max(b.frame.realHeight, b.frame.realWidth * 0.8))
  }
}
