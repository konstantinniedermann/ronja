// Spielszene: rechnet die Simulation in festen Schritten und zeichnet den Zustand dazwischen.
import Phaser from 'phaser'
import { TILE } from '../sim/constants'
import { kachel } from '../sim/entities'
import { continueRun, createSim, step, toResult } from '../sim/sim'
import { PUNKTE } from '../shared/score'
import { SPIEL } from '../ui/texte'
import { LETZTES_LEVEL, type Input, type LevelDef, type SimEvent, type SimState } from '../shared/types'
import { berechneAnsicht, type Ansicht } from './ansicht'
import { Blende, Ladeanzeige } from './blende'
import { EBENE, Effekte } from './effekte'
import type { TapInput } from './eingabe'
import { Hinweisleiste } from './hinweisleiste'
import { Hud } from './hud'
import { Kamera } from './kamera'
import { Kunst } from './kunst'
import { hudMasse, vorAnzeige, type HudMasse, type Notch } from './masse'
import type { Messung } from './messung'
import { FERN, naehe, type Naehe } from './naehe'
import { Objekte } from './objekte'
import { Rettungsblase } from './rettungsblase'
import { RonjaBild } from './ronja'
import { SCHRIFT, schriftAnlegen } from './schrift'
import { Stau } from './stau'
import { Takt } from './takt'
import { kontakt, umarmung } from './umarmung'
import type { GameCallbacks } from './vertrag'
import { Welt } from './welt'
import { F, zeichenAnlegen } from './zeichen'

export interface Auftrag {
  lade: () => Promise<LevelDef>
  /** Test: feste Tastenfolge statt Eingabe */
  band: boolean[] | null
  /** Kissen früherer Läufe, 0 bis 2 von links */
  gefunden: readonly number[]
}

/** Was die Szene von aussen braucht und mit main.ts teilt. */
export interface Umgebung {
  cb: GameCallbacks
  tap: TapInput
  feld: HTMLElement
  schriftart: string
  messung: Messung
  tempo: number
  notch(): Notch
  ruhig(): boolean
  onLaden(anteil: number): void
  /** Level ist geladen: Hier werden Pausen eingelöst, die während des Ladens kamen. */
  bereit(): void
}

type Phase = 'laden' | 'fehler' | 'laeuft' | 'sturz' | 'ende' | 'fertig'

const ZU = 0.34
const AUF = 0.42
/** Kurzes Innehalten bei k.o. und Treffer in Sekunden. Ein Tipp beendet es sofort. */
const HALT_KO = 0.05
const HALT_TREFFER = 0.07
const ENDE_ZIEL = 1.5
/** Im letzten Level: Die Geräte fliehen, die Decke fällt. Ein Tipp geht weiter, aber nicht der letzte Sprungtipp. */
const ENDE_FINALE = 2.3
const FINALE_MINDESTENS = 0.5
const ENDE_LEER = 1
/** Countdown nach einer Pause */
const ANLAUF = 1.05
const LAENGSTES_BILD = 100
/** So hoch reicht Ronjas Bild über ihre Füsse. */
const RONJA_HOCH = 100
/** Bildmitte am Ende der Fahrt: so weit über der Bank */
const NAH_HOCH = 105
const BUNT = [0xff5d73, 0xffd93d, 0x5ec8f2, 0x7ed36a, 0xc58bf2]
const GOLD = 0xffd93d
/** Abstand der Spritzer und Staubwolken unter den Pfoten in Sekunden */
const SPUR_TAKT = 0.09
const SPRITZER = { weite: 0.7, g: 800, dauer: 0.45, gross: 0.24, um: 8 }

export class SpielSzene extends Phaser.Scene {
  private phase: Phase = 'laden'
  private auftrag: Auftrag | null = null
  pausiert = false
  private frisch = true
  private neueGroesse = true
  private bilderBisSchlaf = 2

  private level!: LevelDef
  private alt!: SimState
  private neu!: SimState
  /** Zustand nach dem Sturz, solange die Blende sich noch schliesst */
  private danach: SimState | null = null
  private bandStelle = 0
  private readonly takt = new Takt()
  private zeit = 0
  private halt = 0
  private rest = 0
  /** Sekunden bis es nach einer Pause weitergeht */
  private anlauf = 0
  private boden = 0
  private herzTakt = 0
  private gehuepft = false
  private amZiel = false
  /** Die Rettungsblase wird in jedem Lauf nur einmal erklärt. */
  private blaseErklaert = false
  private spurTakt = 0

  private a: Ansicht = berechneAnsicht(844, 390, 1)
  private readonly kam: Kamera
  /** Zweite Kamera für alles Feste, nur solange die erste näher heranfährt */
  private vorneKam: Phaser.Cameras.Scene2D.Camera | null = null
  private nah: Naehe = FERN
  /** Sekunden seit dem Kontakt am Ziel, -1 davor */
  private seitZiel = -1
  private kunst!: Kunst
  private welt!: Welt
  private objekte!: Objekte
  private ronja!: RonjaBild
  private huelle!: Rettungsblase
  private fx!: Effekte
  private hud!: Hud
  private masse!: HudMasse
  private countdown!: Phaser.GameObjects.BitmapText
  private stau!: Stau
  private hinweise!: Hinweisleiste
  private blende!: Blende
  private schreck!: Phaser.GameObjects.Image
  private raender: Phaser.GameObjects.Image[] = []
  private lader: Ladeanzeige | null = null

  constructor(private readonly u: Umgebung) {
    super('spiel')
    this.kam = new Kamera(() => u.ruhig())
  }

  // --- Aufbau ------------------------------------------------------------------------------------

  init(auftrag: Auftrag): void {
    this.wecke()
    this.auftrag = auftrag
    this.phase = 'laden'
    this.pausiert = false
    this.danach = null
    this.amZiel = this.blaseErklaert = false
    this.vorneKam = null
    this.nah = FERN
    this.seitZiel = -1
    this.lader = null
    this.raender = []
    this.bandStelle = 0
    this.halt = this.rest = this.zeit = this.anlauf = 0
    this.takt.leeren()
    this.neueGroesse = this.frisch = true
    this.u.messung.leeren()
  }

  create(): void {
    const ab = new AbortController()
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => ab.abort())
    this.events.once(Phaser.Scenes.Events.DESTROY, () => ab.abort())
    void this.baue(this.auftrag!, ab.signal)
  }

  private async baue(auftrag: Auftrag, abbruch: AbortSignal): Promise<void> {
    const nochAktuell = () => !abbruch.aborted
    try {
      zeichenAnlegen(this.textures)
      await schriftAnlegen(this, this.u.schriftart)
      if (!nochAktuell()) return
      this.lader = new Ladeanzeige(this)
      const level = await auftrag.lade()
      if (!nochAktuell()) return
      this.level = level
      this.kunst = new Kunst(this, level, abbruch)
      await this.kunst.lade((anteil) => {
        if (!nochAktuell()) return
        this.lader?.setze(anteil)
        this.u.onLaden(anteil)
      })
      if (!nochAktuell()) return
      this.stelleAuf()
    } catch (fehler) {
      if (!nochAktuell()) return
      console.error('Level konnte nicht geladen werden', fehler)
      this.phase = 'fehler'
      this.lader?.fehler()
      this.pausiert = true
      this.u.cb.onPause('app')
    }
  }

  private stelleAuf(): void {
    const { level, kunst } = this
    this.fx = new Effekte(this)
    this.welt = new Welt(this, level, kunst, this.u.ruhig())
    this.objekte = new Objekte(this, level, kunst, this.fx, this.u.ruhig(), this.auftrag!.gefunden)
    this.ronja = new RonjaBild(this, level, kunst, this.u.ruhig())
    this.huelle = new Rettungsblase(this, this.u.ruhig())
    this.hud = new Hud(this, kunst)
    this.countdown = this.add
      .bitmapText(0, 0, SCHRIFT, '', 150)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(EBENE.countdown)
      .setTint(GOLD)
      .setVisible(false)
    this.stau = new Stau()
    this.hinweise = new Hinweisleiste(this, level, this.stau, this.u.schriftart)
    this.schreck = this.add
      .image(0, 0, 'schreck', '0')
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(EBENE.rand)
      .setAlpha(0)
      .setVisible(false)
    this.raender = [0, 1].map((i) =>
      this.add
        .image(0, 0, 'verlauf', '0')
        .setOrigin(i, 0)
        .setFlipX(i === 1)
        .setScrollFactor(0)
        .setDepth(EBENE.rand)
        .setVisible(false),
    )
    this.blende = new Blende(this)
    if (kunst.fehlend.size > 0) console.warn(`Platzhalter aktiv: ${[...kunst.fehlend].join(', ')}`)

    this.alt = this.neu = createSim(level)
    this.boden = this.neu.player.y
    this.lader?.weg()
    this.lader = null
    this.phase = 'laeuft'
    this.neueGroesse = this.frisch = true
    this.richteEin()
    this.kam.springe(this.a, level.width * TILE, this.neu.player.x, this.boden)
    this.blende.oeffne(AUF)
    this.u.tap.cancelAll()
    this.u.bereit()
  }

  // --- Von aussen --------------------------------------------------------------------------------

  /** Nimmt das Spiel gerade Tipps an? */
  get spielt(): boolean {
    return !this.pausiert && (this.phase === 'laeuft' || this.phase === 'sturz' || this.imFinale)
  }
  private get imFinale(): boolean {
    return this.phase === 'ende' && this.neu.status === 'ziel' && this.level.id === LETZTES_LEVEL
  }
  /** Läuft etwas, das eine Pause anhalten kann? */
  get haltbar(): boolean {
    return !this.pausiert && this.phase !== 'fertig' && this.phase !== 'laden' && this.phase !== 'fehler'
  }
  get laedt(): boolean {
    return this.phase === 'laden'
  }
  /** Ist nichts mehr zu zeichnen, darf die Schleife schlafen. */
  get schlaeft(): boolean {
    return this.bilderBisSchlaf <= 0
  }

  halteAn(): void {
    this.pausiert = true
    this.u.tap.cancelAll()
  }
  /** Ein neues Level kommt; ab jetzt gilt alles für dieses. */
  erwarte(): void {
    this.phase = 'laden'
  }
  /** Vor dem nächsten Bild: nicht gleich wieder einschlafen. */
  wecke(): void {
    this.bilderBisSchlaf = 2
  }
  /** Nach einer Pause. Mitten im Lauf zählt es erst herunter, damit niemand überrumpelt wird. */
  setzeFort(): void {
    if (this.phase === 'fehler') {
      this.scene.restart(this.auftrag!)
      return
    }
    this.pausiert = false
    this.zaehleHerunter()
    // Die Zeit der Pause zählt nicht; der angefangene Tick bleibt, sonst spränge das Bild zurück.
    this.frisch = true
    this.u.tap.cancelAll()
  }
  private zaehleHerunter(): void {
    const { status, entities } = this.neu
    const amZiel = entities.some((e) => e.kind === 'ziel' && e.phase === 'aktiv')
    if (this.phase === 'laeuft' && (status === 'laeuft' || (status === 'schmust' && !amZiel)))
      this.anlauf = ANLAUF
  }
  nochmal(): void {
    if (this.phase !== 'fertig' || this.neu.status !== 'leer') return
    this.neu = this.alt = continueRun(this.neu, this.level)
    this.ronja.blinke(true)
    this.erscheine()
    this.setzeFort()
    this.anlauf = 0
    // Beim dritten verlorenen Herz bringt schon der Neubeginn die Rettungsblase mit.
    for (const e of this.neu.events) this.melde(e, 0)
  }
  groesseGeaendert(): void {
    this.neueGroesse = true
  }
  zustand(): SimState | null {
    return this.phase === 'laden' || this.phase === 'fehler' ? null : (this.danach ?? this.neu)
  }
  aufPause(cssX: number, cssY: number): boolean {
    return this.hud.aufPause(cssX / this.a.css, cssY / this.a.css)
  }

  // --- Bild für Bild -----------------------------------------------------------------------------

  private richteEin(): void {
    this.neueGroesse = false
    const { feld, messung } = this.u
    const a = (this.a = berechneAnsicht(
      feld.clientWidth,
      feld.clientHeight,
      window.devicePixelRatio || 1,
      messung.stufe,
    ))
    const b = Math.max(1, Math.round(a.breite * a.zoom))
    const h = Math.max(1, Math.round(a.hoehe * a.zoom))
    if (this.scale.width !== b || this.scale.height !== h) this.scale.resize(b, h)
    // Phaser setzt feste Pixelmasse; der Bildschirm gibt die Grösse vor, nicht die Auflösung.
    Object.assign(this.game.canvas.style, { width: '100%', height: '100%', margin: '0' })
    this.cameras.main.setViewport(0, 0, b, h).setOrigin(0, 0).setZoom(a.zoom).setScroll(0, 0)
    if (!this.welt || this.lader || this.phase === 'laden') return
    this.welt.richteEin(a)
    const masse = (this.masse = hudMasse(a, this.u.notch()))
    this.hud.richteEin(a, masse)
    this.hinweise.richteEin(a, masse.leiste)
    this.schreck.setDisplaySize(a.breite, a.hoehe)
    this.raender.forEach((r, i) =>
      r
        .setVisible(a.rand > 1)
        .setPosition(i * a.breite, 0)
        .setDisplaySize(a.rand * 1.2, a.hoehe),
    )
  }

  override update(): void {
    const start = performance.now()
    let ms = Math.min(this.game.loop.rawDelta, LAENGSTES_BILD)
    if (this.frisch) ms = 0
    this.frisch = false
    if (this.neueGroesse) this.richteEin()

    if (this.phase === 'laden' || this.phase === 'fehler') {
      this.zeit += ms / 1000
      if (this.phase === 'fehler') this.bilderBisSchlaf--
      else this.bilderBisSchlaf = 2
      this.lader?.zeichne(this.a, this.zeit, ms / 1000)
      return
    }
    if (this.pausiert || this.phase === 'fertig') {
      this.bilderBisSchlaf--
      this.zeichne(0, 0)
      return
    }
    this.bilderBisSchlaf = 2

    this.anlauf = Math.max(0, this.anlauf - ms / 1000)
    if (this.anlauf > 0) {
      this.u.tap.cancelAll()
      // Alles steht, nur die Blende geht weiter auf.
      this.zeichne(0, 0, ms / 1000)
      return
    }
    const dt = (ms / 1000) * this.u.tempo
    const ruht = this.laufe(dt)
    this.zeichne(ruht ? 0 : dt, dt)
    if (this.u.messung.bild(performance.now() - start, ms)) this.neueGroesse = true
  }

  /** Rechnet weiter. true: Das Bild bleibt gerade kurz stehen. */
  private laufe(dt: number): boolean {
    const { tap } = this.u
    if (this.phase === 'sturz') {
      tap.cancelAll()
      if (this.blende.zu) {
        this.alt = this.neu = this.danach!
        this.danach = null
        this.erscheine()
        for (const e of this.neu.events) if (e.type === 'blase') this.melde(e, 0)
      }
      return false
    }
    if (this.phase === 'ende') {
      this.rest -= dt
      if (this.neu.status === 'ziel') this.feiere(dt)
      const tippt = tap.wartend
      tap.cancelAll()
      if (this.rest <= 0 || (tippt && this.imFinale && this.rest < ENDE_FINALE - FINALE_MINDESTENS))
        this.beende()
      return false
    }

    const tipp = tap.wartend && !this.auftrag!.band
    if (this.halt > 0) {
      this.halt = tipp ? 0 : this.halt - dt
      if (this.halt > 0) return true
    }
    this.gehuepft = false
    const n = this.takt.schritte(dt * 1000, tipp, this.u.tempo)
    for (let i = 0; i < n && this.phase === 'laeuft'; i++) this.tick()
    if (this.phase !== 'laeuft') this.takt.leeren()
    // Auch ein Tipp, der erst bei der Landung wirkt, zeigt sofort etwas.
    if (tipp && !this.gehuepft && this.phase === 'laeuft') {
      const p = this.neu.player
      this.ronja.stosse(0.12)
      this.fx.streue(F.funke, 3, p.x, p.y - 6, { tempo: 90, dauer: 0.3, gross: 0.4 })
    }
    if (umarmung(this.neu)?.phase === 'arme') this.feiere(dt)
    return false
  }

  private lies(): Input {
    const band = this.auftrag!.band
    if (!band) return this.u.tap.read()
    const i = this.bandStelle++
    const down = band[i] ?? false
    return { down, pressed: down && !(band[i - 1] ?? false) }
  }

  private tick(): void {
    this.alt = this.neu
    this.neu = step(this.alt, this.level, this.lies())
    const s = this.neu
    if (s.player.onGround) this.boden = s.player.y
    let kos = 0
    for (const e of s.events) if (e.type === 'ko') kos++
    for (const e of s.events) {
      if (e.type === 'ko') kos--
      // Nach einem Sturz ist Ronja noch nicht zu sehen; die Blase kommt mit ihr am Checkpoint, siehe laufe.
      if (e.type === 'blase' && this.phase === 'sturz') continue
      this.melde(e, s.chain - kos)
      // Ab der Berührung ändert sich nichts mehr am Resultat; wer jetzt geht, behält es.
      if (e.type === 'ziel') this.u.cb.onZiel(toResult(s, this.level))
    }
    if (kontakt(s)) this.zeigeKontakt()
    this.stau.tick(s)
    if (s.status === 'ziel' || s.status === 'leer') {
      this.phase = 'ende'
      this.rest = s.status === 'leer' ? ENDE_LEER : this.imFinale ? ENDE_FINALE : ENDE_ZIEL
      this.u.tap.cancelAll()
    } else if (this.phase === 'sturz') {
      // Das Spiel ist schon wieder am Checkpoint; gezeigt wird noch der Sturz.
      this.danach = s
      this.neu = this.alt
    }
  }

  private melde(e: SimEvent, kette: number): void {
    this.zeigeEreignis(e, kette)
    this.u.cb.onEvent(e)
  }

  private beende(): void {
    this.phase = 'fertig'
    if (this.neu.status === 'ziel') this.u.cb.onFinish(toResult(this.neu, this.level))
    else this.u.cb.onEmpty()
  }

  /** Ronja steht am Checkpoint, die Blende geht um sie herum auf. */
  private erscheine(): void {
    const p = this.neu.player
    this.boden = p.y
    this.kam.springe(this.a, this.level.width * TILE, p.x, p.y)
    this.ronja.zurueck()
    this.blende.oeffne(AUF)
    this.phase = 'laeuft'
    this.u.tap.cancelAll()
    this.takt.leeren()
  }

  private feiere(dt: number): void {
    this.herzTakt -= dt
    if (this.herzTakt > 0) return
    this.herzTakt = 0.13
    const p = this.neu.player
    // Über den Köpfen, damit die Gesichter frei bleiben.
    this.fx.streue(F.herz, 1, p.x, p.y - 104, {
      weite: 1.6,
      tempo: 110,
      g: -40,
      dauer: 1,
      gross: 0.42,
      ende: 0.2,
      um: 26,
    })
    if (!this.amZiel || this.u.ruhig()) return
    this.fx.streue(F.schnipsel, 3, p.x, p.y - 210, {
      winkel: Math.PI / 2,
      weite: 2.6,
      tempo: 120,
      g: 200,
      dauer: 1.3,
      gross: 0.3,
      ende: 0.2,
      um: 230,
      farben: BUNT,
    })
  }

  private zeigeEreignis(e: SimEvent, kette: number): void {
    const { fx, ronja, hud } = this
    const wer = e.id === undefined ? undefined : this.neu.entities.find((x) => x.id === e.id)
    const x = wer?.x ?? e.x
    const y = wer?.y ?? e.y
    switch (e.type) {
      case 'sprung':
        this.gehuepft = true
        ronja.stosse(0.16)
        fx.staub(e.x - 12, this.boden, 6, -2.4, 130)
        break
      case 'pirouette':
        this.gehuepft = true
        ronja.stosse(0.2)
        fx.streue(F.stern, 6, e.x, e.y - 26, { tempo: 170, dauer: 0.45, gross: 0.26 })
        fx.streue(F.staub, 4, e.x, e.y, {
          winkel: Math.PI / 2,
          weite: 1.8,
          tempo: 120,
          dauer: 0.35,
          gross: 0.3,
        })
        break
      case 'landung': {
        const wucht = Math.min(1, Math.max(0.35, this.alt.player.vy / 800))
        ronja.stosse(-0.28 * wucht)
        fx.staub(e.x - 14, e.y, 3, Math.PI + 0.35, 130 * wucht)
        fx.staub(e.x + 14, e.y, 3, -0.35, 130 * wucht)
        break
      }
      case 'knochen':
        fx.streue(F.funke, 4, x, y - 16, { tempo: 120, dauer: 0.35, gross: 0.5 })
        this.sammle('knochen', x, y - 16, hud.zielKnochen, 0.42)
        break
      case 'kissen':
        fx.streue(F.herz, 7, x, y - 18, { tempo: 220, dauer: 0.7, gross: 0.4, g: 120 })
        fx.streue(F.stern, 7, x, y - 18, { tempo: 260, dauer: 0.6, gross: 0.34, g: 120 })
        fx.zeigePunkte(`+${PUNKTE.kissen}`, x, y - 60, 0xff9fbb, 1.25)
        this.sammle('kissen', x, y - 18, hud.zielKissen(this.neu.pillows - 1), 0.42)
        break
      case 'ko':
        if (wer) fx.purzelbaum(this.kunst.sprite(`${wer.kind}_ko`), x, y)
        fx.streue(F.stern, 8, x, y - 40, { tempo: 280, dauer: 0.6, gross: 0.42, g: 300 })
        fx.staub(x, y - 24, 4)
        if (kette >= 2)
          fx.zeigePunkte(
            `${hud.serienText(kette)} +${(kette - 1) * PUNKTE.serie}`,
            x,
            y - 118,
            GOLD,
            1.15,
            true,
          )
        fx.zeigePunkte(`+${PUNKTE.ko}`, x, y - 74)
        ronja.stosse(0.24)
        this.kam.wackle(5)
        this.halt = HALT_KO
        break
      case 'treffer':
        ronja.stosse(-0.3)
        // In der Rettungsblase kostet es kein Herz: Sie wackelt, sonst erschrickt niemand.
        ronja.blinke(!this.alt.blase)
        if (this.alt.blase) this.huelle.stosse(-0.3)
        fx.streue(F.stern, 7, e.x + 16, e.y - 30, {
          tempo: 230,
          dauer: 0.5,
          gross: 0.36,
          farben: [0xffffff, 0xff9a8a],
        })
        if (!this.alt.blase) this.schreck.setAlpha(0.85)
        this.kam.wackle(this.alt.blase ? 4 : 9)
        this.halt = HALT_TREFFER
        break
      case 'checkpoint':
      case 'ziel':
        ronja.blinke(false)
        if (this.alt.blase) {
          this.huelle.platze()
          fx.streue(F.tropfen, 12, e.x, e.y - 34, { tempo: 300, g: 500, dauer: 0.55, gross: 0.32, um: 40 })
        }
        // Alles Weitere erst, wenn sie in den Armen ist: zeigeKontakt.
        hud.unterwegs.herzen = this.neu.hearts - this.alt.hearts
        break
      case 'sofa':
        this.objekte.stoss(e.id)
        ronja.stosse(0.36)
        fx.staub(e.x - 26, e.y, 3, Math.PI + 0.5, 150)
        fx.staub(e.x + 26, e.y, 3, -0.5, 150)
        break
      case 'sturz': {
        const nass = this.nass(e.x)
        ronja.stuerze(this.alt.player.x, this.alt.player.y)
        ronja.blinke(true)
        const oben = nass ?? this.kam.y + this.a.hoehe - 20
        if (nass !== null)
          fx.streue(F.tropfen, 16, e.x, oben, {
            weite: 1.5,
            tempo: 420,
            g: 1100,
            dauer: 0.75,
            gross: 0.4,
            um: 16,
          })
        else fx.staub(e.x, oben, 9, -Math.PI / 2, 240)
        this.schreck.setAlpha(0.7)
        this.kam.wackle(7)
        if (this.neu.status !== 'leer') {
          this.phase = 'sturz'
          this.blende.schliesse(ZU)
        }
        break
      }
      case 'segeln':
        ronja.stosse(-0.14)
        fx.streue(F.staub, 5, e.x, e.y - 8, {
          winkel: Math.PI / 2,
          weite: 2,
          tempo: 130,
          dauer: 0.4,
          gross: 0.3,
        })
        break
      case 'wandsprung': {
        this.gehuepft = true
        ronja.stosse(0.22)
        // Der neue Zustand schaut schon weg, die Wand war davor.
        const seite = this.alt.richtung
        fx.staub(e.x + seite * 28, e.y - 14, 6, seite > 0 ? Math.PI : 0, 150)
        break
      }
      case 'schneeball':
        fx.streue(F.schnee, 8, x - 20, y - 10, { tempo: 190, g: 500, dauer: 0.6, gross: 0.45, um: 24 })
        this.kam.wackle(4)
        break
      case 'blase':
        this.huelle.stosse(0.3)
        fx.streue(F.funke, 10, e.x, e.y - 34, { tempo: 170, dauer: 0.7, gross: 0.5 })
        // Die Blase schützt und ist gut zu sehen, da braucht Ronja nicht zu blinken.
        ronja.blinke(false)
        if (!this.blaseErklaert) this.hinweise.melde('blase')
        this.blaseErklaert = true
        break
      case 'gerettet': {
        // Kein Sturz: keine Blende, kein Schreck. Sie schnellt in der Blase wieder hoch.
        const nass = this.nass(e.x)
        this.huelle.stosse(0.34)
        ronja.stosse(0.2)
        const oben = nass ?? this.kam.y + this.a.hoehe - 16
        fx.streue(nass === null ? F.funke : F.tropfen, 12, e.x, oben, {
          weite: 1.4,
          tempo: 380,
          g: 900,
          dauer: 0.7,
          gross: 0.4,
          um: 20,
        })
        break
      }
      case 'leer':
        break
    }
  }

  /** Ronja ist in den Armen angekommen. */
  private zeigeKontakt(): void {
    const { fx, hud, neu } = this
    const { x, y } = neu.player
    fx.streue(F.herz, 9, x, y - 112, { weite: 3.6, tempo: 210, dauer: 0.9, gross: 0.46, g: 60 })
    if (neu.entities.some((e) => e.kind === 'ziel' && e.phase === 'aktiv')) {
      this.amZiel = true
      this.seitZiel = 0
      this.objekte.feiere()
    } else if (hud.unterwegs.herzen > 0) {
      const ziel = hud.zielHerz(neu.hearts - 1)
      const f = { key: ['fx'], frame: [F.herz], fps: 1, loop: true }
      fx.fliege(f, ...this.imBild(x, y - 80), ziel.x, ziel.y, 0.6, () => (hud.unterwegs.herzen = 0))
    }
  }

  private sammle(
    art: 'knochen' | 'kissen',
    x: number,
    y: number,
    ziel: Phaser.GameObjects.Image,
    gross: number,
  ): void {
    this.hud.unterwegs[art]++
    this.fx.fliege(this.kunst.sprite(art), ...this.imBild(x, y), ziel.x, ziel.y, gross, () => {
      this.hud.unterwegs[art]--
    })
  }
  private imBild(x: number, y: number): [number, number] {
    return [x - this.kam.x, y - this.kam.y]
  }
  /** Wasserspiegel an dieser Stelle, null über einem Abgrund. */
  private nass(x: number): number | null {
    for (const c of [Math.floor(x / TILE), Math.floor((x + 29) / TILE), Math.floor((x - 29) / TILE)]) {
      const r = this.level.tiles.findIndex((reihe) => reihe[c] === 'wasser')
      if (r >= 0) return r * TILE
    }
    return null
  }
  /** dt: Zeit für alles Bewegte, dtKamera läuft auch beim kurzen Innehalten weiter. */
  private zeichne(dt: number, dtKamera: number, dtBlende = dt): void {
    const { a, alt, neu, kam } = this
    this.zeit += dt
    const t = this.takt.anteil
    // Am Checkpoint abgesetzt: nicht quer durchs Level gleiten.
    const weit = Math.abs(neu.player.x - alt.player.x) > 60 || Math.abs(neu.player.y - alt.player.y) > 60
    const x = weit ? neu.player.x : alt.player.x + (neu.player.x - alt.player.x) * t
    const y = weit ? neu.player.y : alt.player.y + (neu.player.y - alt.player.y) * t
    if (this.phase !== 'sturz')
      kam.folge(a, this.level.width * TILE, x, Math.min(y, this.boden), this.boden, dtKamera)
    this.cameras.main.setScroll(kam.x + kam.wackelX, kam.y + kam.wackelY)
    this.fahreHeran(dt)

    this.welt.zeichne(a, kam, this.nah.k, this.zeit, dt)
    this.objekte.zeichne(alt, neu, t, kam.x, this.masse.anzeige.links, a, this.zeit, dt)
    this.ronja.zeichne(neu, x, y, t, this.zeit, dt)
    const imLauf = this.phase === 'laeuft' && (neu.status === 'laeuft' || neu.status === 'wartet')
    this.huelle.zeichne(neu.blase && imLauf, x, y, this.zeit, dt)
    if (imLauf) this.streueSpur(x, y, dt)
    else this.welt.stroemung?.zeichneSpur(0, x, y, this.zeit)
    const { nah } = this
    const oben = kam.y + nah.y + this.masse.anzeige.unten / nah.k
    this.fx.bewege(dt, { x, oben: y - RONJA_HOCH }, oben)
    this.hud.zeichne(this.danach ?? neu, this.zeit, dt)
    this.hud.weiche(this.stehtVorAnzeige(x, y), dt)
    this.hinweise.zeichne(neu, a, this.zeit, dt)
    this.blende.zeichne(a, x - kam.x, Math.min(y - 24 - kam.y, a.hoehe - 40), dtBlende)
    this.zeichneCountdown()
    this.verteile()
    const rot = this.schreck
    rot.setVisible(rot.alpha > 0.02)
    if (rot.visible) rot.alpha *= Math.exp(-dt * 4)
  }

  /** Spritzer beim Lauf durch die Strömung, Staub beim Rutschen an der Wand. */
  private streueSpur(x: number, y: number, dt: number): void {
    const { player, wand, richtung } = this.neu
    const strom = player.onGround && player.vx > 0 ? this.stromBei(x, y) : 0
    this.welt.stroemung?.zeichneSpur(strom, x, y, this.zeit)
    this.spurTakt -= dt
    if (this.spurTakt > 0) return
    this.spurTakt = SPUR_TAKT
    if (wand) this.fx.staub(x + richtung * 29, y - 44, 1, -Math.PI / 2, 60)
    // Mit dem Strom flach nach hinten, dagegen nach vorn: schneller als Ronja, sonst flögen sie ihr ins Gesicht.
    else if (strom > 0)
      this.fx.streue(F.tropfen, 1, x - 40, y - 8, { ...SPRITZER, winkel: Math.PI + 0.25, tempo: 230 })
    else if (strom < 0)
      this.fx.streue(F.tropfen, 2, x + 62, y - 12, {
        ...SPRITZER,
        winkel: -0.6,
        tempo: player.vx * 1.6,
        dauer: 0.3,
      })
  }
  private stromBei(x: number, y: number): -1 | 0 | 1 {
    const k = kachel(this.level, Math.round(y / TILE), Math.floor(x / TILE))
    return k === 'strom_vor' ? 1 : k === 'strom_zurueck' ? -1 : 0
  }

  private stehtVorAnzeige(x: number, y: number): boolean {
    const { kam, nah } = this
    const imBild = (o: { x: number; y: number }) => ({
      x: (o.x - kam.x - nah.x) * nah.k,
      y: (o.y - kam.y - nah.y) * nah.k,
    })
    const kissen = this.neu.entities.filter((e) => e.kind === 'kissen' && e.alive)
    return vorAnzeige(this.masse, imBild({ x, y }), kissen.map(imBild), nah.k)
  }

  /** Im Finale rückt die Welt näher; die Anzeige bleibt, wo sie ist. */
  private fahreHeran(dt: number): void {
    if (this.seitZiel < 0 || this.level.id !== LETZTES_LEVEL) return
    this.seitZiel += dt
    const { a, kam } = this
    const p = this.neu.player
    this.nah = naehe(this.seitZiel, p.x - kam.x, p.y - NAH_HOCH - kam.y, a, this.u.ruhig())
    const { k, x, y } = this.nah
    if (k === 1) return
    const zoom = a.zoom * k
    // Ein grösseres, verschobenes Fenster: So vergrössert sich alles samt Hintergrund um denselben Punkt.
    this.cameras.main
      .setZoom(zoom)
      .setViewport(
        -Math.round(x * zoom),
        -Math.round(y * zoom),
        Math.ceil(a.breite * zoom),
        Math.ceil(a.hoehe * zoom),
      )
    this.vorneKam ??= this.cameras.add(0, 0, 1, 1).setOrigin(0, 0)
    this.vorneKam.setViewport(0, 0, this.scale.width, this.scale.height).setZoom(a.zoom)
  }

  /** Jede Kamera zeichnet nur ihren Teil. Auch Bilder, die gerade erst entstanden sind. */
  private verteile(): void {
    const vorne = this.vorneKam
    if (!vorne) return
    for (const o of this.children.list as (Phaser.GameObjects.GameObject & { depth: number })[])
      o.cameraFilter = o.depth >= EBENE.rand || this.hud.gehoert(o) ? this.cameras.main.id : vorne.id
  }

  private zeichneCountdown(): void {
    const da = this.anlauf > 0 && !this.pausiert
    this.countdown.setVisible(da)
    if (!da) return
    const n = SPIEL.countdown.length
    const stelle = (1 - this.anlauf / ANLAUF) * n
    const nr = Math.min(n - 1, Math.floor(stelle))
    this.countdown
      .setText(SPIEL.countdown[nr]!)
      .setPosition(this.a.breite / 2, this.a.hoehe * 0.42)
      .setScale(1.25 - (stelle - nr) * 0.35)
  }
}
