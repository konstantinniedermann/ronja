// Ronja: Bildfolge, Quetschen und Strecken, Schatten, Sturz und Umarmung.
import type Phaser from 'phaser'
import { HZ, INVULNERABLE_TICKS, MAX_FALL, SIZE, SPIN_TICKS } from '../sim/constants'
import type { LevelDef, PlayerAnim, SimState } from '../shared/types'
import { EBENE } from './effekte'
import { bildNummer, zeigeBild, type Bildfolge, type Kunst } from './kunst'
import { flaecheUnter, legeSchatten } from './schatten'
import { umarmung } from './umarmung'
import { FX, F } from './zeichen'

const S = 0.5
const STEIFE = 420
const DAEMPFUNG = 17
/** Bei diesem Lauftempo spielt die Laufanimation in ihrer eigenen Geschwindigkeit. */
const LAUFTEMPO = 300
const ARM_HOEHE = { checkpoint: 32, ziel: 26 }
/** So lange nach einem Treffer bleibt sie voll sichtbar, damit man den Schreck sieht. */
const SCHRECK_TICKS = 18
const ARTEN: PlayerAnim[] = ['lauf', 'sprung', 'fall', 'pirouette', 'sitz', 'schmusen', 'treffer']

export class RonjaBild {
  readonly bild: Phaser.GameObjects.Image
  private readonly schatten: Phaser.GameObjects.Image
  private readonly glanz: Phaser.GameObjects.Image
  private readonly folgen = {} as Record<PlayerAnim, Bildfolge>
  private streckung = 0
  private schwung = 0
  private neigung = 0
  /** Springt sie aus der Luft in die Arme? Dann fällt sie, statt zu hüpfen. */
  private ausLuft = false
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

    const u = umarmung(s, anteil)
    if (!u || u.phase === 'los') this.ausLuft = false
    else if (u.phase === 'anflug' && this.ueberMensch(s)) this.ausLuft = true
    let pose = p.anim
    if (u) pose = this.ausLuft || (u.phase === 'los' && u.weg > 0.5) ? 'fall' : 'sprung'
    // Im ersten Tick nach der Umarmung meldet die Simulation noch «schmusen».
    else if (pose === 'schmusen') pose = 'lauf'
    const folge = this.folgen[pose] ?? this.folgen.lauf
    const t = (p.animTick + anteil) / HZ
    let nr: number
    if (p.anim === 'pirouette')
      nr = Math.floor((((SPIN_TICKS - s.spinTicks) % SPIN_TICKS) / SPIN_TICKS) * folge.frame.length)
    else nr = bildNummer(folge, p.anim === 'lauf' ? (t * this.level.speed) / LAUFTEMPO : t)
    zeigeBild(b, folge, Math.min(nr, folge.frame.length - 1))

    let alpha = 1
    let hoch = 0
    let gross = 1
    if (u) {
      const h = u.phase === 'los' || !this.amZiel(p.x) ? ARM_HOEHE.checkpoint : ARM_HOEHE.ziel
      if (u.phase === 'arme') alpha = 0
      else {
        const drin = u.phase === 'anflug' ? u.weg : 1 - u.weg
        // Vom Boden im Bogen hoch, aus der Luft gerade hinein.
        hoch = h * drin + (this.ausLuft ? 0 : Math.sin(u.weg * Math.PI) * 24)
        gross = 1 - 0.25 * drin
      }
    } else if (p.invulnerable === 0) this.blinkt = false
    else if (this.blinkt && p.invulnerable < INVULNERABLE_TICKS - SCHRECK_TICKS && p.invulnerable % 12 < 6)
      alpha = 0.4

    const inLuft = !p.onGround && p.anim !== 'pirouette' && p.anim !== 'schmusen'
    const flug = u ? (pose === 'fall' ? 0.1 : -0.12) : 0
    const soll = inLuft ? (Math.max(-MAX_FALL, Math.min(MAX_FALL, p.vy)) / MAX_FALL) * 0.2 : flug
    this.neigung += (soll - this.neigung) * (1 - Math.exp(-dt * 16))
    const k = this.streckung
    b.setPosition(x, y - hoch)
      .setScale(S * gross * (1 - k * 0.7), S * gross * (1 + k))
      .setRotation(this.neigung)
      .setAlpha(alpha)

    const f = alpha > 0.2 ? flaecheUnter(this.level, s.entities, x, y, SIZE.ronja[0] / 2, 48) : null
    const nah = f ? Math.max(0.35, 1 - (f.y - y) / 340) : 0
    legeSchatten(this.schatten, f, x, 0.6 * nah, 0.5 * nah, nah)
    const geschuetzt = p.invulnerable > 0 && !this.blinkt && s.status === 'laeuft'
    this.glanz.setVisible(geschuetzt)
    if (geschuetzt)
      this.glanz
        .setPosition(x, y - 24)
        .setAlpha(Math.min(1, p.invulnerable / 20) * (0.6 + 0.15 * Math.sin(zeit * 9)))
  }

  /** Höher als der Mensch, zu dem sie gerade springt? */
  private ueberMensch(s: SimState): boolean {
    const p = s.player
    return this.level.entities.some(
      (e) =>
        (e.kind === 'checkpoint' || e.kind === 'ziel') && Math.abs(e.x - p.x) < SIZE.ziel[0] && p.y < e.y - 2,
    )
  }
  private amZiel(x: number): boolean {
    for (const e of this.level.entities) if (e.kind === 'ziel') return Math.abs(e.x - x) < SIZE.ziel[0]
    return false
  }
}
