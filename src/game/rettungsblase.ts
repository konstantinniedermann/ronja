// Rettungsblase: umhüllt Ronja bis zum nächsten Menschen, federt bei jeder Rettung und zerplatzt in seinen Armen.
import type Phaser from 'phaser'
import { EBENE } from './effekte'

const S = 0.5
/** Mitte über Ronjas Füssen */
const HOCH = 42

export class Rettungsblase {
  private readonly bild: Phaser.GameObjects.Image
  private auf = 0
  private schwung = 0
  private streckung = 0

  constructor(
    szene: Phaser.Scene,
    private readonly ruhig: boolean,
  ) {
    this.bild = szene.add
      .image(0, 0, 'rettungsblase', '0')
      .setDepth(EBENE.ronja + 0.3)
      .setVisible(false)
  }

  /** Positiv streckt, negativ staucht. */
  stosse(kraft: number): void {
    this.streckung = kraft
    this.schwung = 0
  }
  /** Sofort weg; Funken streut der Aufrufer. */
  platze(): void {
    this.auf = 0
    this.bild.setVisible(false)
  }

  zeichne(an: boolean, x: number, y: number, zeit: number, dt: number): void {
    if (!an) return this.platze()
    this.auf += (1 - this.auf) * (1 - Math.exp(-dt * 9))
    for (let rest = Math.min(dt, 0.05); rest > 0; rest -= 0.008) {
      const h = Math.min(rest, 0.008)
      this.schwung += (-260 * this.streckung - 9 * this.schwung) * h
      this.streckung += this.schwung * h
    }
    // Eine Seifenblase steht nie ganz still, ausser es ist wenig Bewegung gewünscht.
    const k = this.streckung + (this.ruhig ? 0 : Math.sin(zeit * 4.2) * 0.025)
    this.bild
      .setPosition(x, y - HOCH)
      .setScale(S * this.auf * (1 - k * 0.8), S * this.auf * (1 + k))
      .setVisible(this.auf > 0.05)
  }
}
