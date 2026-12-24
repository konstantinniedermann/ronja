// Geräte, Menschen, Knochen, Kissen, Sofas und Plattformen. Zeichnet den Zustand, entscheidet nichts.
import type Phaser from 'phaser'
import {
  KLAPPE_ZU,
  OFEN_AUS,
  OFEN_WARNUNG,
  SIZE,
  WASCHMASCHINE_FLUG,
  WASCHMASCHINE_TAKT,
} from '../sim/constants'
import { kissenNummer } from '../sim/entities'
import { GAST, LETZTES_LEVEL, type EntityState, type LevelDef, type SimState } from '../shared/types'
import type { Ansicht } from './ansicht'
import { EBENE, type Effekte } from './effekte'
import { bildNummer, zeigeBild, type Bildfolge, type Kunst } from './kunst'
import { flaecheUnter, legeSchatten } from './schatten'
import { umarmung } from './umarmung'
import { F, FX } from './zeichen'

const S = 0.5
/** So viele Sekunden federt eine Umarmung nach. */
const STAUCHEN = 0.35
const RUETTELN = 26
/** Kuscheldecke neben dem Ziel: wo sie liegt, wie hoch sie fliegt und wo sie auf Ronja landet. */
const DECKE = { start: -112, x: -20, hoch: 250, y: -32 }
const KLAPPE_WARNT = 20
const RAND = 320
/** Schon in einem früheren Lauf gefunden: blass, aber weiter zu holen. */
const BLASS = 0.45
/** So weit rollt der Schneeball je Umdrehung. */
const UMFANG = Math.PI * SIZE.schneeball[0]
/** Das Warnschild vor dem Schneeball bleibt so weit vom linken Rand weg im Bild. */
const SCHILD_RAND = 34
/** Sekunden, die ein zerplatzter Schneeball liegen bleibt */
const LIEGT = 1.3
/** So nah freut sich der Lehrerhund über Ronja. */
const LEHRER_NAH = 170

interface Figur {
  i: number
  bild: Phaser.GameObjects.Image
  /** Mensch mit Ronja in den Armen */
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

/** Der Aufwind hat kein Bild, ihn zeichnet aufwind.ts. */
const LEERES_BILD: Bildfolge = { key: [FX], frame: [F.funke], fps: 1, loop: true }
const LEER: Folgen = { ruhe: LEERES_BILD, aktiv: LEERES_BILD, warnung: LEERES_BILD, umarmt: LEERES_BILD }
const SCHNEESPUR = { winkel: -2.5, weite: 1, tempo: 130, g: 420, dauer: 0.5, gross: 0.34, um: 8 }

const TIEFE: Partial<Record<EntityState['kind'], number>> = {
  checkpoint: EBENE.mensch,
  ziel: EBENE.mensch,
  sofa: EBENE.mensch,
  plattform: EBENE.kachel + 0.5,
}
const GERAETE = new Set<string>(['waschmaschine', 'tumbler', 'geschirrspueler', 'backofen'])
const MIT_SCHATTEN = new Set<string>([...GERAETE, 'checkpoint', 'schneeball'])

export class Objekte {
  private readonly frei: Figur[] = []
  private readonly belegt: (Figur | null)[]
  private readonly folgen: Folgen[]
  private readonly gast: Phaser.GameObjects.Image
  private readonly gastFolge: Bildfolge
  private readonly decke: Phaser.GameObjects.Image | null = null
  private readonly deckeFolge: Bildfolge | null = null
  private readonly ziel: { x: number; y: number }
  /** Sekunden seit Ankunft am Ziel, -1 davor */
  private feier = -1
  private puff = 0
  /** Sekunden seit Beginn der Flucht im letzten Level, -1 davor */
  private flucht = -1
  /** Kissen aus früheren Läufen, Stelle in `level.entities` */
  private readonly blass = new Set<number>()
  private readonly lehrer: Phaser.GameObjects.Image | null = null
  private readonly lehrerSchatten: Phaser.GameObjects.Image | null = null
  private readonly lehrerFolge: Bildfolge | null = null
  private readonly haufen: Phaser.GameObjects.Image
  private haufenSeit = LIEGT
  /** Linke Grenze für das Warnschild */
  private links = 0

  constructor(
    private readonly szene: Phaser.Scene,
    private readonly level: LevelDef,
    private readonly kunst: Kunst,
    private readonly fx: Effekte,
    /** Das Gerät wünscht wenig Bewegung: Im Finale blendet alles über, nichts hüpft oder pendelt. */
    private readonly ruhig: boolean,
    /** Nummern der Kissen, die dieser Spieler schon hat */
    gefunden: readonly number[],
  ) {
    this.belegt = level.entities.map(() => null)
    this.folgen = level.entities.map(({ kind }) => {
      if (kind === 'wind') return LEER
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
    level.entities.forEach((e, i) => {
      if (e.kind === 'kissen' && gefunden.includes(kissenNummer(level, i))) this.blass.add(i)
    })
    this.haufen = szene.add.image(0, 0, FX).setDepth(EBENE.objekt).setScale(S).setVisible(false)
    if (level.lehrer) {
      const { name, x, y } = level.lehrer
      this.lehrerFolge = kunst.sprite(`hund_${name}`)
      this.lehrerSchatten = szene.add.image(0, 0, 'schatten', '0').setDepth(EBENE.schatten)
      legeSchatten(this.lehrerSchatten, flaecheUnter(level, [], x, y, 30, 60), x, 0.62, 0.45)
      this.lehrer = szene.add
        .image(x, y, FX)
        .setDepth(EBENE.mensch + 0.5)
        .setScale(S)
    }
    if (level.id === LETZTES_LEVEL) {
      this.decke = szene.add.image(this.ziel.x + DECKE.start, this.ziel.y, FX).setDepth(EBENE.mensch + 0.6)
      this.deckeFolge = kunst.sprite('decke')
      zeigeBild(this.decke, this.deckeFolge, 0)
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
    if (this.decke) this.flucht = 0
  }

  /** `x`: linke Bildkante in der Welt, `frei`: so viel davon verdecken Notch oder Rand */
  zeichne(
    alt: SimState,
    neu: SimState,
    anteil: number,
    x: number,
    frei: number,
    a: Ansicht,
    zeit: number,
    dt: number,
  ) {
    this.links = x + frei + SCHILD_RAND
    const mitte = x + a.breite / 2
    const weit = a.breite / 2 + RAND
    this.puff += dt
    if (this.flucht >= 0) this.flucht += dt
    const puffen = this.puff > 0.13
    if (puffen) this.puff = 0
    for (let i = 0; i < neu.entities.length; i++) {
      const e = neu.entities[i]!
      if (e.kind === 'wind') continue
      let f = this.belegt[i]!
      if (f && !e.alive && e.kind === 'schneeball') this.zerplatze(e)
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
      this.stelle(f, e, ex, ey, neu, anteil, zeit + i * 0.37, puffen)
    }
    this.zeichneGast(mitte, weit, zeit, dt)
    this.zeichneLehrer(mitte, weit, neu.player.x, zeit)
    this.zeichneHaufen(dt)
  }

  /** Getroffen oder am Ende seiner Bahn: Der Ball fällt zu einem Häufchen zusammen. */
  private zerplatze(e: EntityState): void {
    this.haufenSeit = 0
    this.haufen.setPosition(e.x, e.y).setVisible(true)
    const schnee = { tempo: 300, g: 700, dauer: 0.7, um: 30 }
    this.fx.streue(F.schnee, 14, e.x, e.y - 48, { ...schnee, gross: 0.55 })
    this.fx.streue(F.staub, 3, e.x, e.y - 50, { tempo: 170, dauer: 0.4, gross: 0.5, um: 30 })
  }

  private zeichneHaufen(dt: number): void {
    const b = this.haufen
    if (!b.visible) return
    this.haufenSeit += dt
    const t = this.haufenSeit
    if (t >= LIEGT) return void b.setVisible(false)
    const f = this.kunst.sprite('schneeball_ko')
    zeigeBild(b, f, bildNummer(f, t))
    const platsch = Math.cos(t * 22) * Math.exp(-t * 9) * 0.3
    b.setScale(S * (1 + platsch), S * (1 - platsch)).setAlpha(Math.min(1, (LIEGT - t) * 4))
  }

  private zeichneLehrer(mitte: number, weit: number, ronjaX: number, zeit: number): void {
    const b = this.lehrer
    if (!b) return
    const { x, y } = this.level.lehrer!
    const da = Math.abs(x - mitte) < weit
    b.setVisible(da)
    this.lehrerSchatten!.setVisible(da)
    if (!da) return
    const huepft = !this.ruhig && Math.abs(ronjaX - x) < LEHRER_NAH
    zeigeBild(b, this.lehrerFolge!, bildNummer(this.lehrerFolge!, zeit * (huepft ? 1.7 : 1)))
    // Er schaut Ronja entgegen und dann nach.
    b.setY(y - (huepft ? Math.abs(Math.sin(zeit * 8)) * 16 : 0)).setFlipX(ronjaX < x)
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
    const alpha = this.blass.has(i) ? BLASS : 1
    f.bild.setDepth(tiefe).setVisible(true).setAlpha(alpha).setRotation(0).setScale(S)
    f.ueber.setDepth(tiefe + 0.1).setVisible(false)
    f.schatten.setVisible(false)
    if (MIT_SCHATTEN.has(e.kind)) this.lege(f, e, e.x)
    f.schild.setVisible(false)
    this.belegt[i] = f
    return f
  }

  private lege(f: Figur, e: EntityState, x: number): void {
    const breite = SIZE[e.kind][0]
    // Nur der Schneeball wechselt die Höhe, ohne zu hüpfen.
    const boden = e.kind === 'schneeball' ? e.y : this.level.entities[f.i]!.y
    const flaeche = flaecheUnter(this.level, [], x, boden, breite / 2, breite)
    legeSchatten(f.schatten, flaeche, x, (breite + 14) / 128, 0.45)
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

  private stelle(
    f: Figur,
    e: EntityState,
    x: number,
    y: number,
    s: SimState,
    anteil: number,
    zeit: number,
    puffen: boolean,
  ) {
    const folgen = this.folgen[f.i]!
    const b = f.bild
    let folge = folgen.ruhe
    let sx = 1
    let sy = 1
    let dreh = 0
    let dx = 0
    let dy = 0
    let warnt = 0
    /** Bild der Folge; null: nach der Zeit */
    let nr: number | null = null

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
        if (puffen && !this.blass.has(f.i) && Math.random() < 0.3)
          this.fx.streue(F.funke, 1, x, y - 18, { tempo: 26, um: 24, dauer: 0.7, gross: 0.3 })
        break
      case 'schneeball': {
        const n = folge.frame.length
        const weg = x - this.level.entities[f.i]!.x
        nr = Math.floor((weg / UMFANG) * n) % n
        if (e.phase !== 'aktiv') break
        warnt = 1
        dy = -Math.abs(Math.sin(weg * 0.035)) * 3
        if (puffen) this.fx.streue(F.schnee, 2, x - 30, y - 6, SCHNEESPUR)
        break
      }
      case 'sofa': {
        const w = Math.sin(f.wucht * 14) * f.wucht * 0.2
        sy = 1 - w
        sx = 1 + w * 0.5
        break
      }
      case 'checkpoint':
      case 'ziel':
        this.umarme(f, e, x, y, s, anteil, zeit)
        return
    }

    const weicht = this.flucht >= 0 && GERAETE.has(e.kind)
    const flieht = weicht && !this.ruhig
    if (weicht && this.ruhig) {
      folge = folgen.ruhe
      sx = sy = 1
      warnt = dx = dy = dreh = 0
      b.setAlpha(Math.max(0, 1 - this.flucht / 0.6))
      f.schatten.setAlpha(0.45 * b.alpha)
    }
    if (flieht) {
      // Kurz erschrecken, dann hüpfend nach links davon.
      const t = Math.max(0, this.flucht - 0.15)
      folge = folgen.ruhe
      sx = sy = 1
      warnt = this.flucht < 0.5 ? 1 : 0
      dx = -300 * t - 420 * t * t
      dy = -Math.abs(Math.sin(this.flucht * 13)) * 22
      dreh = -0.14 + Math.sin(this.flucht * 13) * 0.08
      if (puffen && t > 0) this.fx.staub(x + dx + 24, y, 1, -0.5, 90)
    }

    const bild = folge === folgen.ruhe ? zeit : f.seit
    zeigeBild(b, folge, nr ?? (folge.frame.length > 1 ? bildNummer(folge, bild) : 0))
    b.setPosition(x + dx, y + dy)
      .setScale(S * sx, S * sy)
      .setRotation(dreh)
    if (flieht || (e.vx !== 0 && !weicht)) this.lege(f, e, x + dx)

    f.schild.setVisible(warnt > 0)
    if (warnt > 0) {
      if (f.schild.texture.key !== 'achtung') f.schild.setTexture('achtung', '0')
      const h = SIZE[e.kind][1]
      f.schild
        .setPosition(
          e.kind === 'schneeball' ? Math.max(x, this.links) : x + dx,
          y + dy - h * sy - 26 - Math.abs(Math.sin(zeit * 12)) * 5,
        )
        .setScale(0.36 + 0.06 * Math.sin(zeit * 18))
    }
  }

  private umarme(f: Figur, e: EntityState, x: number, y: number, s: SimState, anteil: number, zeit: number) {
    const folgen = this.folgen[f.i]!
    zeigeBild(f.bild, folgen.ruhe, bildNummer(folgen.ruhe, zeit))
    f.bild.setPosition(x, y)

    const hier = e.phase === 'aktiv' && Math.abs(s.player.x - e.x) < SIZE[e.kind][0]
    const u = hier ? umarmung(s, anteil) : null
    const drin = u?.phase === 'arme'
    f.ueber.setVisible(drin)
    f.bild.setVisible(!drin)
    if (drin) {
      zeigeBild(f.ueber, folgen.umarmt, bildNummer(folgen.umarmt, zeit))
      // Der Schwung des Aufpralls staucht beide kurz.
      const wucht = Math.max(0, 1 - u.weg / STAUCHEN)
      const druck = 1 + Math.sin(zeit * 9) * 0.012 + Math.cos(u.weg * 22) * wucht * 0.13
      f.ueber.setPosition(x, y).setScale(S * druck, S * (2 - druck))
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
    zeigeBild(this.gast, this.gastFolge, bildNummer(this.gastFolge, zeit * (froh && !this.ruhig ? 1.7 : 1)))
    this.gast
      .setPosition(x + 80, y - (froh && !this.ruhig ? Math.abs(Math.sin(this.feier * 8)) * 20 : 0))
      .setScale(S)
    if (this.decke && froh) this.bewegeDecke(this.decke, x, y)
  }

  /** Die fliehenden Geräte lassen die Decke los: Sie fliegt hoch, schwebt pendelnd herab und legt sich über Ronja. */
  private bewegeDecke(b: Phaser.GameObjects.Image, x: number, y: number): void {
    if (this.ruhig) {
      // Blendet neben der Bank aus und über Ronja wieder ein.
      const t = this.feier / 0.5
      zeigeBild(b, this.deckeFolge!, t < 1 ? 0 : this.deckeFolge!.frame.length - 1)
      b.setPosition(x + (t < 1 ? DECKE.start : DECKE.x), y + (t < 1 ? 0 : DECKE.y))
        .setAlpha(Math.min(1, Math.abs(1 - t)))
        .setDepth(t < 1 ? EBENE.mensch + 0.6 : EBENE.effekt)
      return
    }
    const hoch = Math.min(1, Math.max(0, (this.feier - 0.15) / 0.45))
    const ab = Math.min(1, Math.max(0, (this.feier - 0.6) / 1))
    const liegt = Math.max(0, this.feier - 1.6)
    const auf = 1 - (1 - hoch) * (1 - hoch)
    const sanft = ab * ab * (3 - 2 * ab)
    const pendel = Math.sin(ab * Math.PI * 3) * (1 - ab)
    // Beim Hinlegen gibt sie weich nach.
    const weich = liegt > 0 ? Math.cos(liegt * 20) * Math.exp(-liegt * 8) * 0.16 : pendel * 0.08
    const f = this.deckeFolge!
    zeigeBild(b, f, Math.round((f.frame.length - 1) * sanft))
    b.setPosition(
      x + DECKE.start + (DECKE.x - DECKE.start) * auf + pendel * 34,
      y - DECKE.hoch * auf + (DECKE.hoch + DECKE.y) * sanft,
    )
      .setScale(S * (1 + weich), S * (1 - weich))
      .setRotation(pendel * 0.22)
      .setDepth(EBENE.effekt)
  }
}
