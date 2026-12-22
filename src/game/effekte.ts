// Staub, Sterne, Herzchen, Punkte, fliegende Knochen und k.o.-Purzelbäume. Alles aus festen Vorräten.
import type Phaser from 'phaser'
import { SCHRIFT } from './schrift'
import { F, FX } from './zeichen'
import { bildNummer, zeigeBild, type Bildfolge } from './kunst'
import { haltUnter } from './punktetexte'

export const EBENE = {
  deko: 3,
  kachel: 4,
  schatten: 5,
  /** Die Anzeige oben, solange Ronja oder ein Kissen davor steht */
  hudHinten: 5.5,
  mensch: 6,
  objekt: 7,
  ronja: 10,
  wasser: 12,
  effekt: 13,
  punkte: 14,
  wetter: 15,
  rand: 18,
  hud: 20,
  blase: 24,
  blende: 30,
  /** Auch über der zugehenden oder noch geschlossenen Blende */
  countdown: 31,
} as const

interface Teil {
  bild: Phaser.GameObjects.Image
  vx: number
  vy: number
  g: number
  dreh: number
  alter: number
  dauer: number
  s0: number
  s1: number
}
interface Punkte {
  text: Phaser.GameObjects.BitmapText
  alter: number
  y: number
  gross: number
  /** Weicht nach oben aus, wo Ronja ist. */
  ueberRonja: boolean
}
interface Flieger {
  bild: Phaser.GameObjects.Image
  alter: number
  x0: number
  y0: number
  x1: number
  y1: number
  gross: number
  da: (() => void) | null
}
interface Purzler {
  bild: Phaser.GameObjects.Image
  folge: Bildfolge | null
  alter: number
  vx: number
  vy: number
}

export interface Streuung {
  /** Richtung in Bogenmass und Öffnung */
  winkel?: number
  weite?: number
  tempo?: number
  g?: number
  dauer?: number
  gross?: number
  ende?: number
  farben?: readonly number[]
  /** Streuung des Startorts */
  um?: number
}

const zufall = (a: number, b: number) => a + Math.random() * (b - a)
const FLUG = 0.5
const PUNKTE_DAUER = 1
const PURZEL_DAUER = 1.1
const RONJA_HALB = 45

export class Effekte {
  private readonly teile: Teil[]
  private readonly punkte: Punkte[]
  private readonly flieger: Flieger[]
  private readonly purzler: Purzler[]
  private naechstes = 0

  constructor(szene: Phaser.Scene) {
    const bild = (key: string, tiefe: number) =>
      szene.add.image(0, 0, key).setVisible(false).setActive(false).setDepth(tiefe)
    this.teile = Array.from({ length: 110 }, () => ({
      bild: bild(FX, EBENE.effekt),
      vx: 0,
      vy: 0,
      g: 0,
      dreh: 0,
      alter: 0,
      dauer: 0,
      s0: 0,
      s1: 0,
    }))
    this.punkte = Array.from({ length: 8 }, () => ({
      text: szene.add
        .bitmapText(0, 0, SCHRIFT, '', 34)
        .setOrigin(0.5)
        .setVisible(false)
        .setDepth(EBENE.punkte),
      alter: PUNKTE_DAUER,
      y: 0,
      gross: 1,
      ueberRonja: false,
    }))
    this.flieger = Array.from({ length: 12 }, () => ({
      bild: bild(FX, EBENE.hud + 1).setScrollFactor(0),
      alter: FLUG,
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 0,
      gross: 1,
      da: null,
    }))
    this.purzler = Array.from({ length: 5 }, () => ({
      bild: bild(FX, EBENE.effekt),
      folge: null,
      alter: PURZEL_DAUER,
      vx: 0,
      vy: 0,
    }))
  }

  /** Streut n Teilchen in der Welt. */
  streue(frame: string, n: number, x: number, y: number, s: Streuung = {}): void {
    const { winkel = -Math.PI / 2, weite = Math.PI * 2, tempo = 160, g = 0, dauer = 0.5 } = s
    const { gross = 0.4, ende = 0, farben, um = 0 } = s
    const aufrecht = frame === F.herz || frame === F.tropfen
    for (let i = 0; i < n; i++) {
      const t = this.teile[this.naechstes]!
      this.naechstes = (this.naechstes + 1) % this.teile.length
      const w = winkel + (Math.random() - 0.5) * weite
      const v = tempo * zufall(0.5, 1.1)
      t.vx = Math.cos(w) * v
      t.vy = Math.sin(w) * v
      t.g = g
      t.dreh = zufall(-5, 5)
      t.alter = 0
      t.dauer = dauer * zufall(0.7, 1.15)
      t.s0 = gross * zufall(0.75, 1.15)
      t.s1 = ende
      t.bild
        .setFrame(frame)
        .setPosition(x + zufall(-um, um), y + zufall(-um, um) * 0.4)
        .setRotation(aufrecht ? 0 : zufall(-3, 3))
        .setScale(t.s0)
        .setAlpha(1)
        .setVisible(true)
        .setTint(farben ? farben[i % farben.length]! : 0xffffff)
      if (aufrecht) t.dreh = zufall(-0.6, 0.6)
    }
  }

  staub(x: number, y: number, n: number, winkel = -Math.PI / 2, tempo = 110): void {
    this.streue(F.staub, n, x, y - 4, { winkel, weite: 1.6, tempo, dauer: 0.42, gross: 0.34, g: -60, um: 8 })
  }

  zeigePunkte(text: string, x: number, y: number, farbe = 0xffffff, gross = 1, ueberRonja = false): void {
    let p = this.punkte[0]!
    for (const q of this.punkte) if (q.alter > p.alter) p = q
    p.alter = 0
    p.gross = gross
    p.ueberRonja = ueberRonja
    p.y = y
    // Zwei gleichzeitige Meldungen am selben Ort nicht übereinander
    for (const q of this.punkte)
      if (q !== p && q.alter < 0.3 && Math.abs(q.text.x - x) < 90 && Math.abs(q.y - p.y) < 34) p.y = q.y - 40
    p.text.setText(text).setScale(gross).setPosition(x, p.y).setTint(farbe).setVisible(true).setAlpha(1)
    // Eine neue Meldung löst die alten ab, die sie verdecken würde. `width` ist schon mit der Skalierung gerechnet.
    for (const q of this.punkte)
      if (
        q !== p &&
        q.alter >= 0.3 &&
        q.alter < PUNKTE_DAUER &&
        Math.abs(q.text.x - x) < (q.text.width + p.text.width) / 2 &&
        Math.abs(q.text.y - p.y) < 70
      ) {
        q.alter = PUNKTE_DAUER
        q.text.setVisible(false)
      }
  }

  /** Lässt ein Bild von (x0, y0) zur Anzeige fliegen, beides in Bildkoordinaten. */
  fliege(f: Bildfolge, x0: number, y0: number, x1: number, y1: number, gross: number, da: () => void): void {
    const frei = this.flieger.find((q) => q.alter >= FLUG)
    if (!frei) return da()
    zeigeBild(frei.bild, f, 0)
    frei.bild.setOrigin(0.5).setVisible(true).setPosition(x0, y0).setAlpha(1)
    Object.assign(frei, { alter: 0, x0, y0, x1, y1, gross, da })
  }

  purzelbaum(f: Bildfolge, x: number, y: number): void {
    let p = this.purzler[0]!
    for (const q of this.purzler) if (q.alter > p.alter) p = q
    p.folge = f
    p.alter = 0
    p.vx = 190
    p.vy = -430
    zeigeBild(p.bild, f, 0)
    p.bild
      .setPosition(x, y - 30)
      .setRotation(0)
      .setAlpha(1)
      .setVisible(true)
  }

  /** `ronja`: Mitte und Oberkante ihres Bildes. `grenze`: Unterkante der Anzeige, höher steigt kein Text. */
  bewege(dt: number, ronja: { x: number; oben: number }, grenze: number): void {
    for (const t of this.teile) {
      if (!t.bild.visible) continue
      t.alter += dt
      const a = t.alter / t.dauer
      if (a >= 1) {
        t.bild.setVisible(false)
        continue
      }
      t.vy += t.g * dt
      const b = t.bild
      b.x += t.vx * dt * (1 - a * 0.6)
      b.y += t.vy * dt * (t.g > 0 ? 1 : 1 - a * 0.6)
      b.rotation += t.dreh * dt
      b.setScale(t.s0 + (t.s1 - t.s0) * a * a)
      b.alpha = a < 0.6 ? 1 : (1 - a) / 0.4
    }
    for (const p of this.punkte) {
      if (p.alter >= PUNKTE_DAUER) continue
      p.alter += dt
      const a = Math.min(1, p.alter / PUNKTE_DAUER)
      const auf = Math.min(1, p.alter / 0.12)
      p.text.setScale(p.gross * (auf < 1 ? 0.4 + auf * 0.85 : 1 + Math.max(0, 0.25 - (a - 0.12) * 2)))
      p.text.y = p.y - 52 * (1 - (1 - a) * (1 - a))
      if (p.ueberRonja && Math.abs(p.text.x - ronja.x) < p.text.width / 2 + RONJA_HALB) {
        const hoechstens = ronja.oben - p.text.height / 2
        // Bleibt oben, auch wenn sie wieder sinkt.
        if (p.text.y > hoechstens) {
          p.y -= p.text.y - hoechstens
          p.text.y = hoechstens
        }
      }
      p.text.alpha = a < 0.7 ? 1 : (1 - a) / 0.3
      if (a >= 1) p.text.setVisible(false)
    }
    const texte = this.punkte.filter((p) => p.alter < PUNKTE_DAUER).map((p) => p.text)
    haltUnter(texte, grenze).forEach((y, i) => (texte[i]!.y = y))
    for (const f of this.flieger) {
      if (f.alter >= FLUG) continue
      f.alter += dt
      const a = Math.min(1, f.alter / FLUG)
      const e = a * a * (3 - 2 * a)
      f.bild.setPosition(f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e - Math.sin(a * Math.PI) * 46)
      f.bild.setScale(f.gross * (1 + Math.sin(a * Math.PI) * 0.35))
      f.bild.rotation = a * 6.283
      if (a >= 1) {
        f.bild.setVisible(false)
        f.da?.()
        f.da = null
      }
    }
    for (const p of this.purzler) {
      if (p.alter >= PURZEL_DAUER) continue
      p.alter += dt
      p.vy += 1500 * dt
      const b = p.bild
      b.x += p.vx * dt
      b.y += p.vy * dt
      // Um die Mitte drehen: Der Ursprung liegt an den Füssen.
      zeigeBild(b, p.folge!, bildNummer(p.folge!, p.alter))
      b.setOrigin(0.5, 1 - 76 / b.frame.realHeight)
      b.rotation = p.alter * 8.5
      b.setScale(0.5 * Math.max(0.5, 1 - p.alter * 0.4))
      b.alpha = Math.min(1, (PURZEL_DAUER - p.alter) * 4)
      if (p.alter >= PURZEL_DAUER) b.setVisible(false)
    }
  }
}
