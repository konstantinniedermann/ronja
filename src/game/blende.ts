// Übergänge wie im Comic: Ein rundes Loch schliesst sich um Ronja und öffnet sich wieder. Dazu die Ladeanzeige.
import type Phaser from 'phaser'
import { SPIEL } from '../ui/texte'
import type { Ansicht } from './ansicht'
import { EBENE } from './effekte'
import { SCHRIFT } from './schrift'

const DUNKEL = 0x2b2233
const LOCH = 240
const LOCH_BILD = 512

export class Blende {
  private readonly loch: Phaser.GameObjects.Image
  private readonly rand: Phaser.GameObjects.Image[]
  /** 0 = zu, 1 = ganz offen */
  private offen = 0
  private richtung = 0
  private dauer = 0.4

  constructor(szene: Phaser.Scene) {
    const bild = (key: string) => szene.add.image(0, 0, key, '0').setScrollFactor(0).setDepth(EBENE.blende)
    this.loch = bild('loch')
    this.rand = [0, 1, 2, 3].map(() => bild('voll').setOrigin(0).setTint(DUNKEL))
  }

  schliesse(dauer: number): void {
    this.richtung = -1
    this.dauer = dauer
  }
  /** Beginnt immer ganz zu. */
  oeffne(dauer: number): void {
    this.offen = 0
    this.richtung = 1
    this.dauer = dauer
  }
  get zu(): boolean {
    return this.offen <= 0
  }

  zeichne(a: Ansicht, x: number, y: number, dt: number): void {
    this.offen = Math.min(1, Math.max(0, this.offen + (this.richtung * dt) / this.dauer))
    const sichtbar = this.offen < 1
    this.loch.setVisible(sichtbar)
    for (const r of this.rand) r.setVisible(sichtbar)
    if (!sichtbar) return
    const radius = Math.max(0.01, this.offen * this.offen * Math.hypot(a.breite, a.hoehe))
    const halb = (radius * LOCH_BILD) / LOCH / 2
    this.loch.setPosition(x, y).setDisplaySize(halb * 2, halb * 2)
    const [l, r, o, u] = this.rand as [Phaser.GameObjects.Image, ...Phaser.GameObjects.Image[]]
    const m = 1
    const setze = (b: Phaser.GameObjects.Image, x0: number, y0: number, x1: number, y1: number) =>
      b.setPosition(x0, y0).setDisplaySize(Math.max(0, x1 - x0), Math.max(0, y1 - y0))
    setze(l, -m, -m, x - halb + m, a.hoehe + m)
    setze(r!, x + halb - m, -m, a.breite + m, a.hoehe + m)
    setze(o!, -m, -m, a.breite + m, y - halb + m)
    setze(u!, -m, y + halb - m, a.breite + m, a.hoehe + m)
  }
}

export class Ladeanzeige {
  private readonly teile: (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] = []
  private readonly balken: Phaser.GameObjects.Image
  private readonly spur: Phaser.GameObjects.Image
  private readonly grund: Phaser.GameObjects.Image
  private readonly text: Phaser.GameObjects.BitmapText
  private soll = 0
  private ist = 0

  constructor(szene: Phaser.Scene) {
    const bild = (farbe: number) =>
      szene.add.image(0, 0, 'voll', '0').setScrollFactor(0).setOrigin(0, 0.5).setTint(farbe).setDepth(40)
    this.grund = bild(DUNKEL).setOrigin(0)
    this.spur = bild(0x4a3d59)
    this.balken = bild(0xffd93d)
    this.text = szene.add
      .bitmapText(0, 0, SCHRIFT, SPIEL.laden, 34)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(40)
    this.teile.push(this.grund, this.spur, this.balken, this.text)
  }
  setze(anteil: number): void {
    this.soll = Math.max(this.soll, anteil)
  }
  zeichne(a: Ansicht, zeit: number, dt: number): void {
    this.ist += (this.soll - this.ist) * (1 - Math.exp(-dt * 12))
    const x = a.breite / 2 - 160
    const y = a.hoehe / 2 + 30
    this.grund.setDisplaySize(a.breite, a.hoehe)
    this.spur.setPosition(x, y).setDisplaySize(320, 16)
    this.balken.setPosition(x, y).setDisplaySize(Math.max(1, 320 * this.ist), 16)
    this.text.setPosition(a.breite / 2, y - 48 - Math.abs(Math.sin(zeit * 5)) * 8)
  }
  fehler(): void {
    this.text.setText(SPIEL.ladefehler)
    this.spur.setVisible(false)
    this.balken.setVisible(false)
  }
  weg(): void {
    for (const t of this.teile) t.destroy()
  }
}
