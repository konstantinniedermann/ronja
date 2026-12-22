// Ronja: Bildfolge, Quetschen und Strecken, Schatten, Sturz und Umarmung.
import type Phaser from 'phaser'
import { HUG_TICKS, HZ, INVULNERABLE_TICKS, MAX_FALL, ROWS, SIZE, SPIN_TICKS, TILE } from '../sim/constants'
import { fest, kachel } from '../sim/entities'
import type { LevelDef, PlayerAnim, SimState } from '../shared/types'
import { EBENE } from './effekte'
import { bildNummer, zeigeBild, type Bildfolge, type Kunst } from './kunst'
import { IN_DIE_ARME, LOSLASSEN } from './objekte'
import { FX, F } from './zeichen'

const S = 0.5
const STEIFE = 420
const DAEMPFUNG = 17
/** Bei diesem Lauftempo spielt die Laufanimation in ihrer eigenen Geschwindigkeit. */
const LAUFTEMPO = 300
const ARM_HOEHE = { checkpoint: 32, ziel: 26 }
/** So lange nach einem Treffer bleibt sie voll sichtbar, damit man den Schreck sieht. */
const BLINKPAUSE_TICKS = 18
const ARTEN: PlayerAnim[] = ['lauf', 'sprung', 'fall', 'pirouette', 'sitz', 'schmusen', 'treffer']

export class RonjaBild {
  readonly bild: Phaser.GameObjects.Image
  private readonly schatten: Phaser.GameObjects.Image
  private readonly glanz: Phaser.GameObjects.Image
  private readonly folgen = {} as Record<PlayerAnim, Bildfolge>
  private streckung = 0
  private schwung = 0
  private neigung = 0
  /** Unverwundbar wegen Treffer oder Sturz: blinkt. Nach dem Schmusen leuchtet sie nur sanft. */
  private blinkt = false
  /** Seit wann sie stürzt, -1 = stürzt nicht */
  private sturz = -1
  private sturzX = 0
  private sturzY = 0

  constructor(
    szene: Phaser.Scene,
    private readonly level: LevelDef,
    kunst: Kunst,
  ) {
    for (const a of ARTEN) this.folgen[a] = kunst.ronja(a)
    this.schatten = szene.add.image(0, 0, 'schatten', '0').setDepth(EBENE.schatten)
    this.glanz = szene.add
      .image(0, 0, FX, F.funke)
      .setDepth(EBENE.ronja - 0.1)
      .setScale(2.6)
      .setTint(0xffd6e0)
    this.bild = szene.add.image(0, 0, FX).setDepth(EBENE.ronja)
  }

  /** Positiv streckt, negativ staucht. */
  stosse(kraft: number): void {
    this.streckung = kraft
    this.schwung = 0
  }
  blinke(an: boolean): void {
    this.blinkt = an
  }
  stuerze(x: number, y: number): void {
    this.sturz = 0
    this.sturzX = x
    this.sturzY = y
  }
  /** Wieder am Checkpoint. */
  zurueck(): void {
    this.sturz = -1
    this.streckung = this.schwung = this.neigung = 0
  }

  zeichne(s: SimState, x: number, y: number, anteil: number, zeit: number, dt: number): void {
    // Gedämpfte Feder, in kleinen Schritten, damit sie auch bei 30 Bildern/s ruhig bleibt.
    for (let rest = Math.min(dt, 0.05); rest > 0; rest -= 0.008) {
      const h = Math.min(rest, 0.008)
      this.schwung += (-STEIFE * this.streckung - DAEMPFUNG * this.schwung) * h
      this.streckung += this.schwung * h
    }
    const p = s.player
    const b = this.bild
    if (this.sturz >= 0) {
      this.sturz += dt
      zeigeBild(b, this.folgen.fall, bildNummer(this.folgen.fall, this.sturz))
      b.setPosition(this.sturzX, this.sturzY + 60 + this.sturz * 340)
        .setRotation(this.sturz * 2)
        .setAlpha(Math.max(0, 1 - this.sturz * 2.2))
        .setScale(S)
      this.schatten.setVisible(false)
      this.glanz.setVisible(false)
      return
    }

    const folge = this.folgen[p.anim] ?? this.folgen.lauf
    const t = (p.animTick + anteil) / HZ
    let nr: number
    if (p.anim === 'pirouette')
      nr = Math.floor((((SPIN_TICKS - s.spinTicks) % SPIN_TICKS) / SPIN_TICKS) * folge.frame.length)
    else nr = bildNummer(folge, p.anim === 'lauf' ? (t * this.level.speed) / LAUFTEMPO : t)
    zeigeBild(b, folge, Math.min(nr, folge.frame.length - 1))

    let alpha = 1
    let hoch = 0
    let gross = 1
    if (s.status === 'schmust' || s.status === 'ziel') {
      const ziel = s.status === 'ziel' || this.amZiel(p.x)
      const seit = HUG_TICKS - s.hugTicks + anteil
      const rein = Math.min(1, seit / IN_DIE_ARME)
      const raus = ziel ? 1 : Math.min(1, (s.hugTicks - anteil) / LOSLASSEN)
      const h = ziel ? ARM_HOEHE.ziel : ARM_HOEHE.checkpoint
      hoch = h * Math.min(rein, raus) + Math.sin(rein * Math.PI) * 20
      gross = 1 - 0.25 * Math.min(rein, raus)
      alpha = Math.max(1 - Math.max(0, (seit - IN_DIE_ARME + 2) / 6), ziel ? 0 : 1 - raus)
      alpha = Math.min(1, Math.max(0, alpha))
    } else if (p.invulnerable === 0) this.blinkt = false
    else if (this.blinkt && p.invulnerable < INVULNERABLE_TICKS - BLINKPAUSE_TICKS && p.invulnerable % 12 < 6)
      alpha = 0.4

    const inLuft = !p.onGround && p.anim !== 'pirouette' && p.anim !== 'schmusen'
    const soll = inLuft ? (Math.max(-MAX_FALL, Math.min(MAX_FALL, p.vy)) / MAX_FALL) * 0.2 : 0
    this.neigung += (soll - this.neigung) * (1 - Math.exp(-dt * 16))
    const k = this.streckung
    b.setPosition(x, y - hoch)
      .setScale(S * gross * (1 - k * 0.7), S * gross * (1 + k))
      .setRotation(this.neigung)
      .setAlpha(alpha)

    const boden = this.bodenUnter(x, y)
    this.schatten.setVisible(boden < Infinity && alpha > 0.2)
    if (boden < Infinity) {
      const nah = Math.max(0.35, 1 - (boden - y) / 340)
      this.schatten
        .setPosition(x, boden + 1)
        .setScale(0.6 * nah, 0.5 * nah)
        .setAlpha(nah)
    }
    const geschuetzt = p.invulnerable > 0 && !this.blinkt && s.status === 'laeuft'
    this.glanz.setVisible(geschuetzt)
    if (geschuetzt)
      this.glanz
        .setPosition(x, y - 24)
        .setAlpha(Math.min(1, p.invulnerable / 20) * (0.6 + 0.15 * Math.sin(zeit * 9)))
  }

  private amZiel(x: number): boolean {
    for (const e of this.level.entities) if (e.kind === 'ziel') return Math.abs(e.x - x) < SIZE.ziel[0]
    return false
  }

  private bodenUnter(x: number, y: number): number {
    const c = Math.floor(x / TILE)
    for (let r = Math.max(0, Math.ceil((y - 2) / TILE)); r < ROWS; r++) {
      const k = kachel(this.level, r, c)
      if (fest(k) || k === 'einweg') return r * TILE
      if (k === 'wasser') return Infinity
    }
    return Infinity
  }
}
