// Hintergrund, Boden, Wasser, Zierde und Wetter. Gezeichnet wird nur, was im Bild ist.
import type Phaser from 'phaser'
import { ROWS, TILE } from '../sim/constants'
import { fest, kachel } from '../sim/entities'
import type { LevelDef, RandArt, TileArt, WorldId } from '../shared/types'
import type { Ansicht } from './ansicht'
import { streueDeko, streuwert, type Deko } from './deko'
import { EBENE } from './effekte'
import type { Kamera } from './kamera'
import { bildNummer, zeigeBild, type Bildfolge, type Kunst } from './kunst'
import { F, FX } from './zeichen'

/** Wie schnell die drei Ebenen mitziehen, hinten bis vorne. */
const TIEFE = [0.12, 0.3, 0.55]
/**
 * Hinterste Ebene, wo sie etwas Einmaliges zeigt: Beginn (Anteil der Bildbreite) und Tempo so gewählt, dass
 * das Haus im Garten nie zweimal im Bild steht.
 */
const FERNE: Partial<Record<WorldId, { ab: number; tiefe: number }>> = { garten: { ab: -0.25, tiefe: 0.055 } }
/** Bodenlinie der Ebenen, Anteil ihrer Höhe. Darunter zeigt die vorderste das Erdreich hinter den Lücken. */
const BODENLINIE = 0.822
/** Oberkante des Bodens auf Grundhöhe. */
const BODEN_Y = (ROWS - 2) * TILE
/** Reihen unter dem Level, für hohe Bildschirme */
const REIHEN = ROWS + 6
const WELLE_B = 192

interface Flocke {
  bild: Phaser.GameObjects.Image
  vx: number
  vy: number
  phase: number
}
const WETTER: Record<WorldId, { frame: string; n: number; vx: number; vy: number; farben: number[] }> = {
  haus: { frame: F.funke, n: 10, vx: 6, vy: -5, farben: [0xffffff] },
  garten: { frame: F.funke, n: 12, vx: -14, vy: -8, farben: [0xfff6b0, 0xffffff] },
  wald: { frame: F.blatt, n: 14, vx: -46, vy: 62, farben: [0xe98a2b, 0xd8572a, 0xf2b736] },
  bach: { frame: F.funke, n: 12, vx: -10, vy: -10, farben: [0xd8f6ff] },
  dorf: { frame: F.blatt, n: 8, vx: -40, vy: 48, farben: [0x7fae58, 0xd98d3a] },
  berge: { frame: F.schnee, n: 34, vx: -52, vy: 82, farben: [0xffffff] },
}

export class Welt {
  private readonly ebenen: Phaser.GameObjects.TileSprite[]
  private readonly deko: Deko[]
  private readonly dekoFolgen: Bildfolge[]
  private dekoBilder: Phaser.GameObjects.Image[] = []
  /** Ring von Spalten: Spalte c liegt auf Platz c % Anzahl. */
  private spalten: { c: number; bilder: Phaser.GameObjects.Image[] }[] = []
  private wasser: Phaser.GameObjects.TileSprite[] = []
  private wellen: Phaser.GameObjects.TileSprite[] = []
  private readonly wasserLaeufe: { von: number; bis: number; r: number }[] = []
  private readonly wetter: Flocke[]
  private readonly art: Record<TileArt, string>
  private readonly rand: Record<RandArt, string | null>
  private readonly ferne: { ab: number; tiefe: number }
  /** Spalten ohne Boden: Dort wird es nach unten dunkel, damit keine Lücke wie ein Weg aussieht. */
  private readonly abgruende: { von: number; bis: number }[] = []
  private tiefen: Phaser.GameObjects.Image[] = []

  constructor(
    private readonly szene: Phaser.Scene,
    private readonly level: LevelDef,
    kunst: Kunst,
    wetterAn: boolean,
  ) {
    this.ebenen = TIEFE.map((_, i) =>
      szene.add.tileSprite(0, 0, 16, 16, kunst.ebene(i)).setOrigin(0).setScrollFactor(0).setDepth(i),
    )
    const k = (a: TileArt) => kunst.kachel(a)
    this.art = {
      boden: k('boden'),
      boden_oben: k('boden_oben'),
      einweg: k('einweg'),
      wasser: k('wasser'),
      eis: k('eis'),
    }
    this.rand = {
      rand_links: kunst.rand('rand_links'),
      rand_rechts: kunst.rand('rand_rechts'),
      rand_links_tief: kunst.rand('rand_links_tief'),
      rand_rechts_tief: kunst.rand('rand_rechts_tief'),
    }
    this.ferne = FERNE[level.world] ?? { ab: 0, tiefe: TIEFE[0]! }
    this.dekoFolgen = kunst.deko()
    this.deko = streueDeko(level, this.dekoFolgen.length)
    this.sucheWasser()
    this.sucheAbgruende()

    const w = WETTER[level.world]
    this.wetter = Array.from({ length: wetterAn ? w.n : 0 }, (_, i) => ({
      bild: szene.add
        .image(0, 0, FX, w.frame)
        .setScrollFactor(0)
        .setDepth(EBENE.wetter)
        .setTint(w.farben[i % w.farben.length]!)
        .setScale((0.12 + streuwert(i) * 0.16) * (w.frame === F.blatt ? 1.4 : 1))
        .setAlpha(0.75)
        .setPosition(streuwert(i * 3 + 1) * 1200, streuwert(i * 5 + 2) * 540),
      vx: w.vx * (0.7 + streuwert(i * 7) * 0.6),
      vy: w.vy * (0.7 + streuwert(i * 11) * 0.6),
      phase: streuwert(i * 13) * 6.28,
    }))
  }

  private sucheWasser(): void {
    const { level } = this
    for (let r = 0; r < ROWS; r++) {
      let von = -1
      for (let c = 0; c <= level.width; c++) {
        const oben =
          c < level.width &&
          kachel(level, r, c) === 'wasser' &&
          (r === 0 || kachel(level, r - 1, c) !== 'wasser')
        if (oben && von < 0) von = c
        if (!oben && von >= 0) {
          this.wasserLaeufe.push({ von, bis: c, r })
          von = -1
        }
      }
    }
    this.wasserLaeufe.sort((a, b) => a.von - b.von)
  }

  private sucheAbgruende(): void {
    const { level } = this
    let von = -1
    for (let c = 0; c <= level.width; c++) {
      const unten = c < level.width ? kachel(level, ROWS - 1, c) : 'boden'
      const offen = !fest(unten) && unten !== 'wasser'
      if (offen && von < 0) von = c
      if (!offen && von >= 0) {
        this.abgruende.push({ von, bis: c })
        von = -1
      }
    }
  }

  /** Nach jeder Grössenänderung. */
  richteEin(a: Ansicht): void {
    this.ebenen.forEach((e, i) => {
      const s = a.hoehe / 1024
      // Die Ferne füllt die ganze Breite, sonst stünde am Rand schon ihre Wiederholung. Die Bodenlinie bleibt.
      const z = i === 0 ? Math.max(1, a.breite / (2048 * s)) : 1
      e.setSize(a.breite, a.hoehe + 1).setTileScale(s * z, s * z)
      e.tilePositionY = 1024 * BODENLINIE * (1 - 1 / z)
    })
    const n = Math.ceil(a.breite / TILE) + 2
    while (this.spalten.length < n) this.spalten.push({ c: -1, bilder: [] })
    // Der Ring passt nur zu seiner Länge, darum alle Plätze neu belegen.
    for (const s of this.spalten) {
      s.c = -1
      for (const b of s.bilder) b.setVisible(false)
    }
  }

  zeichne(a: Ansicht, kam: Kamera, zeit: number, dt: number): void {
    const hub = kam.ruhe - kam.y
    for (let i = 0; i < 3; i++) {
      const e = this.ebenen[i]!
      const zug = i === 0 ? this.ferne.tiefe : TIEFE[i]!
      e.tilePositionX = ((kam.x * zug) / e.tileScaleX + (i === 0 ? this.ferne.ab * 2048 : 0)) % 2048
      e.y = i === 0 ? 0 : hub * TIEFE[i]!
    }

    const n = this.spalten.length
    const links = Math.floor(kam.x / TILE) - 1
    for (let c = links; c < links + n; c++) {
      const platz = this.spalten[((c % n) + n) % n]!
      if (platz.c !== c) this.belege(platz, c)
    }
    this.zeichneAbgruende(kam, a, hub)
    this.zeichneWasser(kam.x, a.breite, zeit)
    this.zeichneDeko(kam.x, a.breite, zeit)

    for (const f of this.wetter) {
      const b = f.bild
      f.phase += dt * 1.6
      b.x += (f.vx + Math.sin(f.phase) * 22) * dt
      b.y += f.vy * dt
      b.rotation += dt * (0.6 + f.vy * 0.01)
      if (b.x < -20) b.x += a.breite + 40
      else if (b.x > a.breite + 20) b.x -= a.breite + 40
      if (b.y > a.hoehe + 20) b.y -= a.hoehe + 40
      else if (b.y < -20) b.y += a.hoehe + 40
    }
  }

  /** Setzt die Bilder einer Spalte neu. */
  private belege(platz: { c: number; bilder: Phaser.GameObjects.Image[] }, c: number): void {
    platz.c = c
    let n = 0
    const setze = (key: string, frame: string | undefined, x: number, y: number, tiefe: number) => {
      let b = platz.bilder[n]
      if (!b) platz.bilder.push((b = this.szene.add.image(0, 0, key, frame).setOrigin(0)))
      n++
      return b
        .setTexture(key, frame)
        .setPosition(x, y)
        .setDepth(tiefe)
        .setFlipX(false)
        .setDisplaySize(TILE, TILE)
        .setVisible(true)
    }
    const { level } = this
    if (c >= 0 && c < level.width) {
      const x = c * TILE
      const f = String(c % 4)
      // Unter dem Level geht die unterste Reihe weiter.
      const art = (r: number, k: number) => kachel(level, Math.min(r, ROWS - 1), k)
      for (let r = 0; r < REIHEN; r++) {
        const k = art(r, c)
        const y = r * TILE
        if (k === 'leer') continue
        if (k === 'wasser') {
          // Die oberste Reihe zeichnet zeichneWasser, damit sie sich bewegt.
          if (r > 0 && art(r - 1, c) === 'wasser') setze(this.art.wasser, f, x, y, EBENE.wasser)
          continue
        }
        if (k === 'einweg') {
          setze(this.art.einweg, f, x, y, EBENE.kachel)
          continue
        }
        const oben = r === 0 || !fest(art(r - 1, c))
        setze(
          oben ? (k === 'eis' ? this.art.eis : this.art.boden_oben) : this.art.boden,
          f,
          x,
          y,
          EBENE.kachel,
        )
        for (const seite of [-1, 1]) {
          if (fest(art(r, c + seite))) continue
          const eigen = this.rand[`${seite < 0 ? 'rand_links' : 'rand_rechts'}${oben ? '' : '_tief'}`]
          if (eigen) setze(eigen, undefined, x, y, EBENE.kachel + 0.2)
          else
            setze('klippe', '0', seite < 0 ? x : x + TILE - 16, y, EBENE.kachel + 0.1)
              .setDisplaySize(16, TILE)
              .setFlipX(seite > 0)
        }
      }
    }
    for (let i = n; i < platz.bilder.length; i++) platz.bilder[i]!.setVisible(false)
  }

  private zeichneAbgruende(kam: Kamera, a: Ansicht, hub: number): void {
    // Die vorderste Ebene hebt sich langsamer als die Welt; das Dunkel klebt an ihrer Bodenlinie, ragt aber nie
    // über den Boden hinaus.
    const oben = Math.max(kam.y + BODENLINIE * a.hoehe + hub * TIEFE[2]!, BODEN_Y)
    let n = 0
    for (const { von, bis } of this.abgruende) {
      if (bis * TILE < kam.x || von * TILE > kam.x + a.breite) continue
      let b = this.tiefen[n]
      if (!b) this.tiefen.push((b = this.szene.add.image(0, 0, 'abgrund', '0').setOrigin(0).setDepth(2.5)))
      b.setPosition(von * TILE, oben)
        .setDisplaySize((bis - von) * TILE, Math.max(1, kam.y + a.hoehe - oben + 2))
        .setVisible(true)
      n++
    }
    for (let i = n; i < this.tiefen.length; i++) this.tiefen[i]!.setVisible(false)
  }

  private zeichneWasser(x: number, breite: number, zeit: number): void {
    let n = 0
    const wogen = Math.sin(zeit * 2.1) * 2
    for (const w of this.wasserLaeufe) {
      const l = w.von * TILE
      const r = w.bis * TILE
      if (r < x || l > x + breite) continue
      if (n === this.wasser.length) {
        this.wasser.push(
          this.szene.add
            .tileSprite(0, 0, 16, 16, this.art.wasser, '__BASE')
            .setOrigin(0)
            .setTileScale(0.5)
            .setDepth(EBENE.wasser),
        )
        this.wellen.push(
          this.szene.add
            .tileSprite(0, 0, 16, 16, 'welle', '__BASE')
            .setOrigin(0)
            .setTileScale(0.5)
            .setDepth(EBENE.wasser + 0.1),
        )
      }
      const y = w.r * TILE
      const f = this.wasser[n]!
      f.setPosition(l, y + 8 + wogen)
        .setSize(r - l, TILE - 8 - wogen)
        .setVisible(true)
      f.tilePositionX = l * 2 + zeit * 26
      f.tilePositionY = 16 + wogen * 2
      const k = this.wellen[n]!
      k.setPosition(l, y + wogen)
        .setSize(r - l, 16)
        .setVisible(true)
      k.tilePositionX = l * 2 - ((zeit * 44) % WELLE_B)
      n++
    }
    for (let i = n; i < this.wasser.length; i++) {
      this.wasser[i]!.setVisible(false)
      this.wellen[i]!.setVisible(false)
    }
  }

  private zeichneDeko(x: number, breite: number, zeit: number): void {
    let n = 0
    for (const d of this.deko) {
      if (d.x < x - 260) continue
      if (d.x > x + breite + 260) break
      let b = this.dekoBilder[n]
      if (!b) this.dekoBilder.push((b = this.szene.add.image(0, 0, FX).setDepth(EBENE.deko)))
      const f = this.dekoFolgen[d.art]!
      zeigeBild(b, f, f.frame.length > 1 ? bildNummer(f, zeit) : 0)
      b.setPosition(d.x, d.y + 2)
        .setScale(0.5)
        .setFlipX(d.spiegeln)
        .setVisible(true)
      n++
    }
    for (let i = n; i < this.dekoBilder.length; i++) this.dekoBilder[i]!.setVisible(false)
  }
}
