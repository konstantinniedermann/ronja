// Geräte, Menschen, Knochen, Kissen, Sofas und Plattformen. Zeichnet den Zustand, entscheidet nichts.
import type Phaser from 'phaser'
import {
  HUG_TICKS,
  KLAPPE_ZU,
  OFEN_AUS,
  OFEN_WARNUNG,
  SIZE,
  WASCHMASCHINE_FLUG,
  WASCHMASCHINE_TAKT,
} from '../sim/constants'
import { GAST, type EntityState, type LevelDef, type SimState } from '../shared/types'
import type { Ansicht } from './ansicht'
import { LETZTES_LEVEL } from './bedarf'
import { EBENE, type Effekte } from './effekte'
import { bildNummer, zeigeBild, type Bildfolge, type Kunst } from './kunst'
import { F, FX } from './zeichen'

const S = 0.5
/** Ticks, bis Ronja in den Armen liegt, und Ticks fürs Loslassen am Ende. */
export const IN_DIE_ARME = 12
export const LOSLASSEN = 9
const RUETTELN = 26
const KLAPPE_WARNT = 20
const RAND = 320

interface Figur {
  i: number
  bild: Phaser.GameObjects.Image
  /** zweites Bild zum weichen Überblenden (Umarmung) */
  ueber: Phaser.GameObjects.Image
  schatten: Phaser.GameObjects.Image
  schild: Phaser.GameObjects.Image
  phase: EntityState['phase']
  /** Sekunden seit dem letzten Phasenwechsel */
  seit: number
  wucht: number
}

interface Folgen {
  ruhe: Bildfolge
  aktiv: Bildfolge
  warnung: Bildfolge
  umarmt: Bildfolge
}

const TIEFE: Partial<Record<EntityState['kind'], number>> = {
  checkpoint: EBENE.mensch,
  ziel: EBENE.mensch,
  sofa: EBENE.mensch,
  plattform: EBENE.kachel + 0.5,
}
const MIT_SCHATTEN = new Set(['waschmaschine', 'tumbler', 'geschirrspueler', 'backofen', 'checkpoint'])

export class Objekte {
  private readonly frei: Figur[] = []
  private readonly belegt: (Figur | null)[]
  private readonly folgen: Folgen[]
  private readonly gast: Phaser.GameObjects.Image
  private readonly gastFolge: Bildfolge
  private readonly decke: Phaser.GameObjects.Image | null = null
  private readonly ziel: { x: number; y: number }
  /** Sekunden seit Ankunft am Ziel, -1 davor */
  private feier = -1
  private puff = 0

  constructor(
    private readonly szene: Phaser.Scene,
    private readonly level: LevelDef,
    kunst: Kunst,
    private readonly fx: Effekte,
  ) {
    this.belegt = level.entities.map(() => null)
    this.folgen = level.entities.map(({ kind }) => {
      const ruhe = kunst.sprite(kind)
      const mensch = kind === 'checkpoint' || kind === 'ziel'
      return {
        ruhe,
        aktiv: kind === 'geschirrspueler' || kind === 'backofen' ? kunst.sprite(`${kind}_aktiv`) : ruhe,
        warnung: kind === 'backofen' ? kunst.sprite('backofen_warnung') : ruhe,
        umarmt: mensch ? kunst.sprite(`${kind}_umarmt`) : ruhe,
      }
    })
    this.ziel = level.entities.find((e) => e.kind === 'ziel') ?? { x: -9999, y: 0 }
    this.gastFolge = kunst.sprite(`hund_${GAST[level.id]}`)
    this.gast = szene.add.image(0, 0, FX).setDepth(EBENE.mensch + 0.5)
    if (level.id === LETZTES_LEVEL) {
      this.decke = szene.add.image(this.ziel.x - 112, this.ziel.y, FX).setDepth(EBENE.mensch + 0.6)
      zeigeBild(this.decke, kunst.sprite('decke'), 0)
      this.decke.setScale(S)
    }
  }

  /** Startet Bewegungen, die ein Ereignis auslöst. */
  stoss(id: number | undefined): void {
    const f = this.belegt[this.level.entities.findIndex((e) => e.id === id)]
    if (f) f.wucht = 1
  }
  feiere(): void {
    this.feier = 0
  }

  zeichne(alt: SimState, neu: SimState, anteil: number, x: number, a: Ansicht, zeit: number, dt: number) {
    const mitte = x + a.breite / 2
    const weit = a.breite / 2 + RAND
    this.puff += dt
    const puffen = this.puff > 0.13
    if (puffen) this.puff = 0
    for (let i = 0; i < neu.entities.length; i++) {
      const e = neu.entities[i]!
      let f = this.belegt[i]!
      if (!e.alive || Math.abs(e.x - mitte) > weit) {
        if (f) this.gibFrei(i, f)
        continue
      }
      f ??= this.nimm(i, e)
      const v = alt.entities[i]!
      const sprung = Math.abs(e.x - v.x) > 40 || Math.abs(e.y - v.y) > 40
      const ex = sprung ? e.x : v.x + (e.x - v.x) * anteil
      const ey = sprung ? e.y : v.y + (e.y - v.y) * anteil
      if (f.phase !== e.phase) {
        this.wechsel(f, e)
        f.phase = e.phase
        f.seit = 0
      }
      f.seit += dt
      f.wucht = Math.max(0, f.wucht - dt * 2.6)
      this.stelle(f, e, ex, ey, neu, zeit + i * 0.37, puffen)
    }
    this.zeichneGast(mitte, weit, zeit, dt)
  }

  private nimm(i: number, e: EntityState): Figur {
    let f = this.frei.pop()
    if (!f) {
      const bild = () => this.szene.add.image(0, 0, FX).setVisible(false)
      f = {
        i,
        bild: bild(),
        ueber: bild(),
        schatten: bild().setTexture('schatten', '0').setDepth(EBENE.schatten),
        schild: bild().setDepth(EBENE.objekt + 1),
        phase: e.phase,
        seit: 9,
        wucht: 0,
      }
    }
    f.i = i
    f.phase = e.phase
    f.seit = 9
    f.wucht = 0
    const tiefe = TIEFE[e.kind] ?? EBENE.objekt
    f.bild.setDepth(tiefe).setVisible(true).setAlpha(1).setRotation(0).setScale(S)
    f.ueber.setDepth(tiefe + 0.1).setVisible(false)
    f.schatten.setVisible(MIT_SCHATTEN.has(e.kind)).setPosition(e.x, this.level.entities[i]!.y + 1)
    f.schatten.setScale((SIZE[e.kind][0] + 14) / 128, 0.45)
    f.schild.setVisible(false)
    this.belegt[i] = f
    return f
  }

  private gibFrei(i: number, f: Figur): void {
    f.bild.setVisible(false)
    f.ueber.setVisible(false)
    f.schatten.setVisible(false)
    f.schild.setVisible(false)
    this.belegt[i] = null
    this.frei.push(f)
  }

  private wechsel(f: Figur, e: EntityState): void {
    const boden = this.level.entities[f.i]!.y
    if (e.kind === 'waschmaschine') {
      this.fx.staub(e.x - 26, boden, 3, Math.PI + 0.4)
      this.fx.staub(e.x + 26, boden, 3, -0.4)
    }
    if (e.kind === 'geschirrspueler' && e.phase === 'aktiv')
      this.fx.streue(F.dampf, 4, e.x - 44, e.y - 16, { tempo: 60, g: -90, dauer: 0.6, gross: 0.3, ende: 0.5 })
    if (e.kind === 'backofen' && e.phase === 'ruhe')
      this.fx.streue(F.dampf, 4, e.x - 30, e.y - 44, {
        tempo: 40,
        g: -120,
        dauer: 0.7,
        gross: 0.3,
        ende: 0.55,
      })
  }

  private stelle(f: Figur, e: EntityState, x: number, y: number, s: SimState, zeit: number, puffen: boolean) {
    const folgen = this.folgen[f.i]!
    const b = f.bild
    let folge = folgen.ruhe
    let sx = 1
    let sy = 1
    let dreh = 0
    let dx = 0
    let dy = 0
    let warnt = 0

    switch (e.kind) {
      case 'waschmaschine': {
        const bis = WASCHMASCHINE_TAKT - WASCHMASCHINE_FLUG - e.timer
        if (bis > 0 && bis <= RUETTELN) {
          // Immer stärkeres Rütteln, kurz vor dem Hüpfer duckt sie sich.
          warnt = 1 - bis / RUETTELN
          dx = Math.sin(e.timer * 2.4) * (1 + warnt * 3)
          dreh = Math.sin(e.timer * 1.9) * 0.05 * warnt
          if (bis < 8) sy = 0.86 + bis * 0.0175
        } else if (e.phase === 'aktiv') {
          sy = 1 + Math.min(0.14, Math.abs(e.vy) * 0.0005)
          dreh = Math.sin(e.timer * 0.4) * 0.05
        } else if (f.seit < 0.2) sy = 0.84 + f.seit * 0.8
        sx = 2 - sy
        break
      }
      case 'tumbler':
        if (e.vx !== 0) {
          dreh = -0.07 + Math.sin(zeit * 13) * 0.05
          dy = -Math.abs(Math.sin(zeit * 13)) * 3
          if (puffen) this.fx.staub(x + 22, y, 1, -0.5, 70)
          if (f.seit < 0.7) warnt = 1
        }
        break
      case 'geschirrspueler':
        if (e.phase === 'aktiv') {
          folge = folgen.aktiv
          if (f.seit < 0.16) {
            sx = 1.14 - f.seit * 0.9
            sy = 0.9 + f.seit * 0.6
          }
        } else {
          const bis = KLAPPE_ZU - e.timer
          if (bis <= KLAPPE_WARNT) {
            warnt = 1 - bis / KLAPPE_WARNT
            dreh = Math.sin(e.timer * 1.7) * 0.06
            sx = 1 + warnt * 0.05
          }
        }
        break
      case 'backofen':
        if (e.phase === 'warnung') {
          // Bläht sich auf: Form und Bewegung, nicht nur Farbe.
          folge = folgen.warnung
          warnt = Math.max(0.3, 1 - (OFEN_AUS - e.timer) / OFEN_WARNUNG)
          sx = sy = 1 + warnt * 0.12
          dx = Math.sin(e.timer * 2.6) * 2.5
        } else if (e.phase === 'aktiv') {
          folge = folgen.aktiv
          dx = Math.sin(e.timer * 1.8) * 1.2
          if (f.seit < 0.12) sx = 0.6 + f.seit * 3.4
        }
        break
      case 'knochen':
        dy = -5 + Math.sin(zeit * 3.4 + e.x * 0.012) * 4
        break
      case 'kissen':
        dy = -6 + Math.sin(zeit * 2.6) * 5
        dreh = Math.sin(zeit * 1.7) * 0.08
        if (puffen && Math.random() < 0.3)
          this.fx.streue(F.funke, 1, x, y - 18, { tempo: 26, um: 24, dauer: 0.7, gross: 0.3 })
        break
      case 'sofa': {
        const w = Math.sin(f.wucht * 14) * f.wucht * 0.2
        sy = 1 - w
        sx = 1 + w * 0.5
        break
      }
      case 'checkpoint':
      case 'ziel':
        this.umarme(f, e, x, y, s, zeit)
        return
    }

    const bild = folge === folgen.ruhe ? zeit : f.seit
    zeigeBild(b, folge, folge.frame.length > 1 ? bildNummer(folge, bild) : 0)
    b.setPosition(x + dx, y + dy)
      .setScale(S * sx, S * sy)
      .setRotation(dreh)
    if (f.schatten.visible) f.schatten.x = x

    f.schild.setVisible(warnt > 0)
    if (warnt > 0) {
      if (f.schild.texture.key !== 'achtung') f.schild.setTexture('achtung', '0')
      const h = SIZE[e.kind][1]
      f.schild
        .setPosition(x, y + dy - h * sy - 26 - Math.abs(Math.sin(zeit * 12)) * 5)
        .setScale(0.36 + 0.06 * Math.sin(zeit * 18))
    }
  }

  private umarme(f: Figur, e: EntityState, x: number, y: number, s: SimState, zeit: number) {
    const folgen = this.folgen[f.i]!
    zeigeBild(f.bild, folgen.ruhe, bildNummer(folgen.ruhe, zeit))
    f.bild.setPosition(x, y)

    const hier = e.phase === 'aktiv' && Math.abs(s.player.x - e.x) < SIZE[e.kind][0]
    const drin = hier && (s.status === 'schmust' || (e.kind === 'ziel' && s.status === 'ziel'))
    let deck = 0
    if (drin) {
      const t = HUG_TICKS - s.hugTicks
      deck = Math.min(1, Math.max(0, (t - IN_DIE_ARME + 4) / 6))
      if (e.kind === 'checkpoint') deck = Math.min(deck, s.hugTicks / LOSLASSEN)
    }
    f.ueber.setVisible(deck > 0)
    f.bild.setAlpha(deck >= 1 ? 0 : 1)
    if (deck > 0) {
      zeigeBild(f.ueber, folgen.umarmt, bildNummer(folgen.umarmt, zeit))
      const druck = 1 + Math.sin(zeit * 9) * 0.012
      f.ueber
        .setPosition(x, y)
        .setAlpha(deck)
        .setScale(S * druck, S * (2 - druck))
    }

    // Davor winkt ein Herz, danach nicht mehr.
    const lockt = e.phase !== 'aktiv'
    f.schild.setVisible(lockt)
    if (lockt) {
      if (f.schild.texture.key !== FX || f.schild.frame.name !== F.herz) f.schild.setTexture(FX, F.herz)
      const p = 1 + Math.max(0, Math.sin(zeit * 5)) * 0.18
      f.schild.setPosition(x, y - 128 + Math.sin(zeit * 2.5) * 4).setScale(0.55 * p)
    }
  }

  private zeichneGast(mitte: number, weit: number, zeit: number, dt: number): void {
    const { x, y } = this.ziel
    const da = Math.abs(x - mitte) < weit + 100
    this.gast.setVisible(da)
    this.decke?.setVisible(da)
    if (!da) return
    if (this.feier >= 0) this.feier += dt
    const froh = this.feier >= 0
    zeigeBild(this.gast, this.gastFolge, bildNummer(this.gastFolge, zeit * (froh ? 1.7 : 1)))
    this.gast.setPosition(x + 80, y - (froh ? Math.abs(Math.sin(this.feier * 8)) * 20 : 0)).setScale(S)
    if (this.decke && froh) {
      // Die Kuscheldecke fliegt auf den Schoss.
      const t = Math.min(1, this.feier / 0.8)
      this.decke
        .setPosition(x - 112 + 122 * t, y - 18 * t - Math.sin(t * Math.PI) * 90)
        .setScale(S * (1 - 0.2 * t))
        .setRotation(Math.sin(t * Math.PI) * 0.5)
        .setDepth(EBENE.effekt)
    }
  }
}
