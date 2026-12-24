// Aufwind: eine helle Säule, darin steigen Blätter oder Flocken und geschwungene Pfeile. Alles hängt nur an der Zeit.
import type Phaser from 'phaser'
import { SIZE } from '../sim/constants'
import type { LevelDef, WorldId } from '../shared/types'
import { streuwert } from './deko'
import { EBENE } from './effekte'
import { F, FX } from './zeichen'

const [BREIT, HOCH] = SIZE.wind
/** Säulen, die so nah beieinander stehen, sehen aus wie eine. */
const VERBUNDEN = BREIT + 12

export interface Saeule {
  von: number
  bis: number
  unten: number
  /** Mitte jedes Aufwinds darin */
  winde: number[]
}

export function saeulen(level: LevelDef): Saeule[] {
  const alle: Saeule[] = []
  for (const e of level.entities.filter((e) => e.kind === 'wind').sort((a, b) => a.x - b.x)) {
    const s = alle.find((s) => s.unten === e.y && e.x - s.winde.at(-1)! <= VERBUNDEN)
    if (s) {
      s.winde.push(e.x)
      s.bis = e.x + BREIT / 2
    } else alle.push({ von: e.x - BREIT / 2, bis: e.x + BREIT / 2, unten: e.y, winde: [e.x] })
  }
  return alle
}

export interface Schwebend {
  /** Abstand von der Mitte und Höhe über dem Fuss der Säule */
  x: number
  hoch: number
  dreh: number
  alpha: number
}
const bruch = (n: number) => n - Math.floor(n)

/** Wo Teilchen `i` von `n` im Aufwind Nummer `wind` zur Zeit `zeit` schwebt. Bei gleicher Zeit immer gleich verteilt über die ganze Höhe. */
export function schwebt(i: number, n: number, zeit: number, wind = 0): Schwebend {
  const s = streuwert(i * 17 + 5 + wind * 101)
  const weg = bruch((i + 0.5) / n + zeit * (0.42 + s * 0.2))
  const kreis = weg * 7 + s * 6.28
  return {
    x: Math.sin(kreis) * (22 + streuwert(i * 29 + 1 + wind * 101) * 34),
    hoch: weg * HOCH,
    dreh: kreis * 1.3,
    alpha: Math.min(1, weg * 7, (1 - weg) * 5),
  }
}

const LAUB = { frame: F.blatt, farben: [0x8ecb5a, 0xb9dc6a], gross: 0.34 }
const ART: Partial<Record<WorldId, { frame: string; farben: number[]; gross: number }>> = {
  wald: { frame: F.blatt, farben: [0xe98a2b, 0xd8572a, 0xf2b736], gross: 0.36 },
  berge: { frame: F.flocke, farben: [0xffffff], gross: 0.4 },
}
const TEILCHEN = 11
const PFEILE = 2
/** Jedes wievielte Teilchen vor Ronja schwebt, der Rest dahinter. */
const VORNE = 4

interface Wind {
  teile: Phaser.GameObjects.Image[]
  pfeile: Phaser.GameObjects.Image[]
}

export class Aufwind {
  private readonly saeulen: Saeule[]
  private readonly licht: Phaser.GameObjects.NineSlice[] = []
  private readonly winde: Wind[] = []
  private readonly art: { frame: string; farben: number[]; gross: number }

  constructor(
    private readonly szene: Phaser.Scene,
    level: LevelDef,
    /** Wenig Bewegung gewünscht: Alles steht, Säule und Pfeile bleiben sichtbar. */
    private readonly ruhig: boolean,
  ) {
    this.saeulen = saeulen(level)
    this.art = ART[level.world] ?? LAUB
  }

  zeichne(x: number, breite: number, zeit: number): void {
    const t = this.ruhig ? 0 : zeit
    let n = 0
    let w = 0
    for (const s of this.saeulen) {
      if (s.bis < x || s.von > x + breite) continue
      const licht = (this.licht[n++] ??= this.szene.add
        .nineslice(0, 0, 'aufwind', '0', 288, HOCH * 2, 60, 60, 0, 0)
        .setOrigin(0, 1)
        .setScale(0.5)
        .setDepth(EBENE.deko + 0.5))
      licht
        .setSize((s.bis - s.von) * 2, HOCH * 2)
        .setPosition(s.von, s.unten)
        .setAlpha(0.9 + Math.sin(t * 3) * 0.1)
        .setVisible(true)
      for (const mitte of s.winde) {
        const nr = Math.round(mitte / BREIT)
        this.zeichneWind((this.winde[w++] ??= this.neu()), nr, mitte, s.unten, t)
      }
    }
    for (let i = n; i < this.licht.length; i++) this.licht[i]!.setVisible(false)
    for (let i = w; i < this.winde.length; i++)
      for (const b of [...this.winde[i]!.teile, ...this.winde[i]!.pfeile]) b.setVisible(false)
  }

  private neu(): Wind {
    const { frame, farben, gross } = this.art
    return {
      teile: Array.from({ length: TEILCHEN }, (_, i) =>
        this.szene.add
          .image(0, 0, FX, frame)
          .setTint(farben[i % farben.length]!)
          .setScale(gross * (0.75 + streuwert(i * 7) * 0.5))
          .setDepth(i % VORNE === 0 ? EBENE.ronja + 0.5 : EBENE.schatten - 0.2),
      ),
      pfeile: Array.from({ length: PFEILE }, () =>
        this.szene.add
          .image(0, 0, 'windpfeil', '0')
          .setScale(0.5)
          .setDepth(EBENE.schatten - 0.3),
      ),
    }
  }

  private zeichneWind({ teile, pfeile }: Wind, nr: number, mitte: number, unten: number, t: number): void {
    teile.forEach((b, i) => {
      const p = schwebt(i, TEILCHEN, t, nr)
      b.setPosition(mitte + p.x, unten - p.hoch)
        .setRotation(p.dreh)
        .setAlpha(p.alpha)
        .setVisible(true)
    })
    pfeile.forEach((b, i) => {
      const weg = bruch((i + 0.5) / PFEILE + streuwert(nr) * 0.4 + t * 0.5)
      b.setPosition(mitte + (i % 2 ? 30 : -30), unten - 30 - weg * (HOCH - 60))
        .setAlpha(Math.min(1, weg * 5, (1 - weg) * 5) * 0.95)
        .setVisible(true)
    })
  }
}
