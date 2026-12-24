// Hinweise in einer festen Leiste oben, dazu der tippende Finger, wenn das Spiel wartet oder Ronja ansteht.
import type Phaser from 'phaser'
import type { LevelDef, SimState } from '../shared/types'
import { HINWEISE } from '../ui/texte'
import type { Ansicht } from './ansicht'
import { EBENE } from './effekte'
import type { HudMasse } from './masse'
import type { Stau } from './stau'
import { TINTE } from './stift'

/** Sekunden */
export const DAUER = 4.2
const NACH_TIPP = 0.5
/** So lange steht eine Meldung mindestens, sonst kommt sie nach dem Hinweis, der sie verdrängt, nochmals. */
const GELESEN = 2.2
const INNEN = 20
const SCHRIFT = 25
const KLEINSTE = 19
/** Phaser misst die Schrift ohne Reserve, sonst fehlen unten Teile von p und g. */
const RESERVE = 5

export class Hinweisleiste {
  private readonly grund: Phaser.GameObjects.NineSlice
  private readonly text: Phaser.GameObjects.Text
  private readonly finger: Phaser.GameObjects.Image
  private readonly ringe: Phaser.GameObjects.Image[]
  private platz: HudMasse['leiste'] = { links: 0, rechts: 400, oben: 0, hoehe: 72 }
  private gezeigt = ''
  private gesehen = 0
  private rest = 0
  /** Kommt, sobald die Leiste frei ist */
  private nachher: string | null = null
  private auf = 0
  /** Der gezeigte Text stammt aus `melde`. */
  private gemeldet = false

  constructor(
    szene: Phaser.Scene,
    private readonly level: LevelDef,
    private readonly stau: Stau,
    schriftart: string,
  ) {
    const bild = (key: string) =>
      szene.add.image(0, 0, key, '0').setScrollFactor(0).setDepth(EBENE.blase).setVisible(false)
    this.grund = szene.add
      .nineslice(0, 0, 'blase', '0', 200, 100, 40, 40, 40, 40)
      .setScrollFactor(0)
      .setDepth(EBENE.blase)
      .setVisible(false)
    this.text = szene.add
      .text(0, 0, '', {
        fontFamily: schriftart,
        fontSize: `${SCHRIFT}px`,
        fontStyle: '800',
        color: TINTE,
        align: 'center',
        padding: { top: RESERVE, bottom: RESERVE },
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

  richteEin(a: Ansicht, platz: HudMasse['leiste']): void {
    this.platz = platz
    this.text.setResolution(a.zoom)
    if (this.gezeigt) this.setze(this.gezeigt)
  }

  /** Eine Meldung aus dem Spiel statt aus dem Level. Sie löst den Hinweis ab, der gerade steht. */
  melde(textKey: string): void {
    this.nachher = textKey
    this.rest = 0
  }

  zeichne(s: SimState, a: Ansicht, zeit: number, dt: number): void {
    // Nach Rückkehr zum Checkpoint kommen Hinweise nochmals.
    const n = s.hintsDone.length
    if (n > this.gesehen) {
      if (this.gemeldet && this.rest > DAUER - GELESEN) this.nachher = this.gezeigt
      this.zeige(this.level.hints[s.hintsDone[n - 1]!]!.textKey)
    }
    this.gesehen = n
    const hilfe = this.stau.hilfe
    if (hilfe && (this.gezeigt !== hilfe || this.rest <= 0)) this.zeige(hilfe)
    if (this.nachher && this.rest <= 0 && s.status !== 'wartet') {
      this.zeige(this.nachher)
      this.nachher = null
      this.gemeldet = true
    }

    const wartet = s.status === 'wartet' || hilfe !== null
    if (wartet) this.rest = NACH_TIPP
    else this.rest -= dt
    const ziel = this.rest > 0 ? 1 : 0
    this.auf += (ziel - this.auf) * (1 - Math.exp(-dt * 16))
    // Beim Schliessen früher weg, sonst bleibt ein winziger Strich stehen.
    const da = this.auf > (ziel ? 0.02 : 0.2)
    this.grund.setVisible(da)
    this.text.setVisible(da)
    if (da) {
      const { links, rechts, oben, hoehe } = this.platz
      const x = (links + rechts) / 2
      const y = oben + hoehe / 2
      this.grund.setPosition(x, y).setScale(0.5 * this.auf)
      this.text.setPosition(x, y).setScale(this.auf)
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
    if (!HINWEISE[textKey]) return
    this.gezeigt = textKey
    this.setze(textKey)
    this.rest = DAUER
    this.auf = 0
    this.gemeldet = false
  }

  /** Text einpassen: höchstens zwei ähnlich lange Zeilen, sonst kleinere Schrift. */
  private setze(textKey: string): void {
    const { links, rechts, hoehe } = this.platz
    const weit = rechts - links - INNEN * 2
    const t = this.text.setText(HINWEISE[textKey]!)
    let gross = SCHRIFT
    do t.setFontSize(gross).setWordWrapWidth(weit)
    while ((t.height - RESERVE * 2 > hoehe - 10 || t.width > weit) && --gross >= KLEINSTE)
    const hoch = t.height
    // Zurück geht es auf die letzte Breite, die sicher passte, nicht auf die gemessene: Da rundet jeder Browser anders.
    let passt = weit
    for (let b = t.width - 12; b > 120 && t.setWordWrapWidth(b).height <= hoch; b -= 12) passt = b
    t.setWordWrapWidth(passt)
    this.grund.setSize(
      (t.width + INNEN * 2) * 2,
      Math.min(hoehe, Math.max(56, t.height - RESERVE * 2 + 18)) * 2,
    )
  }
}
