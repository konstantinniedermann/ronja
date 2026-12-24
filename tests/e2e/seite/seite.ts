// Startet das Spiel ohne Menüs und schreibt mit, was es meldet.
import Phaser from 'phaser'
import { startGame } from '../../../src/game/main'
import type { GameHandle } from '../../../src/game/vertrag'
import { HINWEISE } from '../../../src/ui/texte'
import type { LevelDef, RunResult } from '../../../src/shared/types'

export interface Gezeichnet {
  key: string
  frame: string
  x: number
  y: number
  alpha: number
  flipX: boolean
  /** Verschiebung einer gekachelten Fläche */
  lauf: number
  /** Inhalt eines Texts */
  text: string
  /** linke Bildkante in der Welt */
  kamera: number
}
export interface Protokoll {
  spiel: GameHandle
  pausen: string[]
  ziele: RunResult[]
  resultate: RunResult[]
  leer: number
  ereignisse: string[]
  laden: number[]
  hinweise: Record<string, string>
  /** Was `play` lädt */
  level: LevelDef | null
  /** Schlüssel aller Texturen im Speicher */
  texturen(): string[]
  /** Was die Szene gerade zeichnet, in Weltpixeln */
  bilder(): Gezeichnet[]
}
declare global {
  interface Window {
    __p: Protokoll
  }
}

// Das Spiel gibt seine Texturen nicht heraus, darum hier beim Entstehen gemerkt.
let texturen = (): string[] => []
let bilder = (): Gezeichnet[] => []
const verwaltung = Phaser.Textures.TextureManager.prototype as unknown as { boot(): void }
const boot = verwaltung.boot
verwaltung.boot = function (this: Phaser.Textures.TextureManager) {
  texturen = () => this.getTextureKeys()
  bilder = () => {
    const szene = this.game.scene.getScene('spiel')
    return (szene.children.list as unknown as (Phaser.GameObjects.TileSprite & { text?: string })[])
      .filter((o) => o.visible && o.alpha > 0)
      .map((o) => ({
        key: o.texture?.key ?? '',
        frame: String(o.frame?.name ?? ''),
        x: o.x,
        y: o.y,
        alpha: o.alpha,
        flipX: o.flipX,
        lauf: o.tilePositionX,
        text: o.text ?? '',
        kamera: szene.cameras.main.scrollX,
      }))
  }
  boot.call(this)
}

const p: Omit<Protokoll, 'spiel'> = {
  pausen: [],
  ziele: [],
  resultate: [],
  leer: 0,
  ereignisse: [],
  laden: [],
  hinweise: HINWEISE,
  level: null,
  texturen: () => texturen(),
  bilder: () => bilder(),
}
const spiel = startGame(
  document.getElementById('app')!,
  {
    onPause: (g) => p.pausen.push(g),
    onZiel: (r) => p.ziele.push(r),
    onFinish: (r) => p.resultate.push(r),
    onEmpty: () => p.leer++,
    onEvent: (e) => p.ereignisse.push(e.type),
  },
  { ladeLevel: async () => window.__p.level!, onLaden: (a) => p.laden.push(a) },
)
window.__p = Object.assign(p, { spiel })
