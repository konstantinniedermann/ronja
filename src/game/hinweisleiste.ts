// Hinweise als Sprechblase, dazu der tippende Finger, wenn das Spiel wartet.
import type Phaser from 'phaser'
import type { LevelDef, SimState } from '../shared/types'
import { HINWEISE } from '../ui/texte'
import type { Ansicht } from './ansicht'
import { EBENE } from './effekte'
import { TINTE } from './stift'

const DAUER = 4.2
const NACH_TIPP = 0.5
const INNEN = 22
const TEXTBREITE = 430

export class Sprechblase {
  private readonly grund: Phaser.GameObjects.NineSlice
  private readonly zipfel: Phaser.GameObjects.Image
  private readonly text: Phaser.GameObjects.Text
  private readonly finger: Phaser.GameObjects.Image
  private readonly ringe: Phaser.GameObjects.Image[]
  private gesehen = 0
  private rest = 0
  private auf = 0
  private breite = 0
  private hoehe = 0
  private oben = 0

  constructor(
    szene: Phaser.Scene,
    private readonly level: LevelDef,
    schriftart: string,
  ) {
    const bild = (key: string) =>
      szene.add.image(0, 0, key, '0').setScrollFactor(0).setDepth(EBENE.blase).setVisible(false)
    this.grund = szene.add
      .nineslice(0, 0, 'blase', '0', 200, 100, 40, 40, 40, 40)
      .setScrollFactor(0)
      .setDepth(EBENE.blase)
      .setVisible(false)
    this.zipfel = bild('zipfel')
      .setOrigin(0.3, 0)
      .setDepth(EBENE.blase + 0.1)
      .setScale(0.5)
    this.text = szene.add
      .text(0, 0, '', {
        fontFamily: schriftart,
        fontSize: '27px',
        fontStyle: '800',
        color: TINTE,
        align: 'center',
        wordWrap: { width: TEXTBREITE },
        lineSpacing: 2,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(EBENE.blase + 0.2)
      .setVisible(false)
    this.ringe = [0, 1].map(() => bild('ring'))
    this.finger = bild('finger')
      .setOrigin(0.45, 0.08)
      .setDepth(EBENE.blase + 0.3)
  }

  richteEin(a: Ansicht, obenCss: number): void {
    this.oben = obenCss / a.css + 78 * Math.min(1.5, Math.max(1, 0.72 / a.css))
    this.text.setResolution(a.zoom)
  }

  /** Nach Rückkehr zum Checkpoint kommen Hinweise nochmals. */
  zeichne(s: SimState, a: Ansicht, ronjaX: number, zeit: number, dt: number): void {
    const n = s.hintsDone.length
    if (n > this.gesehen) this.zeige(this.level.hints[s.hintsDone[n - 1]!]!.textKey)
    this.gesehen = n

    const wartet = s.status === 'wartet'
    if (wartet) this.rest = NACH_TIPP
    else this.rest -= dt
    const ziel = this.rest > 0 ? 1 : 0
    this.auf += (ziel - this.auf) * (1 - Math.exp(-dt * 16))
    // Beim Schliessen früher weg, sonst bleibt ein winziger Strich stehen.
    const da = this.auf > (ziel ? 0.02 : 0.2)
    this.grund.setVisible(da)
    this.zipfel.setVisible(da)
    this.text.setVisible(da)
    if (da) {
      const links = a.rand + 16 + this.breite / 2
      const x = Math.min(
        Math.max(ronjaX + this.breite * 0.28, links),
        a.breite - a.rand - 16 - this.breite / 2,
      )
      const y = this.oben + this.hoehe / 2 + Math.sin(zeit * 2.4) * 2
      const g = this.auf * (1 + 0.12 * Math.sin(this.auf * Math.PI))
      this.grund.setPosition(x, y).setScale(0.5 * g)
      this.text.setPosition(x, y).setScale(g)
      this.zipfel
        .setPosition(
          x + (Math.max(ronjaX + 14, x - this.breite / 2 + 34) - x) * g,
          y + (this.hoehe / 2 - 4.2) * g,
        )
        .setScale(0.5 * g)
    }

    this.finger.setVisible(wartet)
    for (const r of this.ringe) r.setVisible(wartet)
    if (wartet) {
      const x = a.breite - a.rand - Math.min(300, a.breite * 0.27)
      const y = a.hoehe * 0.56
      const takt = (zeit * 1.25) % 1
      const druck = takt < 0.3 ? Math.sin((takt / 0.3) * Math.PI) : 0
      this.finger.setPosition(x, y + 16 - druck * 16).setScale(0.86 - druck * 0.1)
      this.ringe.forEach((r, i) => {
        const p = (takt + 0.85 - i * 0.18 + 1) % 1
        r.setPosition(x, y)
          .setScale(0.25 + p * 1.15)
          .setAlpha((1 - p) * 0.95)
      })
    }
  }

  private zeige(textKey: string): void {
    const text = HINWEISE[textKey]
    if (!text) return
    this.text.setWordWrapWidth(TEXTBREITE).setText(text)
    // Zeilen ähnlich lang statt eines einzelnen Worts am Schluss.
    const hoch = this.text.height
    for (let b = this.text.width - 12; b > 120; b -= 12)
      if (this.text.setWordWrapWidth(b).height > hoch) {
        this.text.setWordWrapWidth(b + 12)
        break
      }
    this.breite = this.text.width + INNEN * 2
    this.hoehe = this.text.height + INNEN * 1.4
    this.grund.setSize(this.breite * 2, this.hoehe * 2)
    this.rest = DAUER
    this.auf = 0
  }
}
