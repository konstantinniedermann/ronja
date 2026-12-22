// Lädt die Bilder eines Levels, gibt nicht mehr gebrauchte frei und liefert Bildfolgen. Was fehlt, wird Platzhalter.
import type Phaser from 'phaser'
import type { LevelDef, PlayerAnim, RandArt, TileArt, UiArt } from '../shared/types'
import { bedarf, hundAtlas, variante, type ManifestTeil } from './bedarf'
import {
  platzhalterEbene,
  platzhalterKachel,
  platzhalterRonja,
  platzhalterSprite,
  platzhalterUi,
} from './platzhalter'

const ORDNER = 'assets/'

export interface Bildfolge {
  key: string[]
  frame: string[]
  fps: number
  loop: boolean
}

const RONJA_FPS: Record<PlayerAnim, number> = {
  lauf: 18,
  sprung: 12,
  fall: 10,
  pirouette: 27,
  sitz: 10,
  schmusen: 10,
  treffer: 10,
  fenster: 8,
}

let manifest: Promise<ManifestTeil> | null = null

/** Fehlt das Manifest, spielt man mit Platzhaltern; beim nächsten Level wird es nochmals versucht. */
function ladeManifest(): Promise<ManifestTeil> {
  manifest ??= fetch(`${ORDNER}manifest.json`)
    .then((r) => (r.ok ? (r.json() as Promise<ManifestTeil>) : Promise.reject(new Error(String(r.status)))))
    .catch(() => {
      manifest = null
      return {}
    })
  return manifest
}

const FRIST_MS = 25_000
const istDatei = (key: string) => /\.(json|webp|png)$/.test(key)

async function hole<T>(url: string, abbruch: AbortSignal, lies: (r: Response) => Promise<T>): Promise<T> {
  const ab = new AbortController()
  const stopp = () => ab.abort()
  const frist = setTimeout(stopp, FRIST_MS)
  abbruch.addEventListener('abort', stopp)
  try {
    const r = await fetch(url, { signal: ab.signal })
    if (!r.ok) throw new Error(`${url}: ${r.status}`)
    return await lies(r)
  } finally {
    clearTimeout(frist)
    abbruch.removeEventListener('abort', stopp)
  }
}

async function holeBild(url: string, abbruch: AbortSignal): Promise<HTMLImageElement> {
  const adresse = URL.createObjectURL(await hole(url, abbruch, (r) => r.blob()))
  try {
    const bild = new Image()
    bild.src = adresse
    await bild.decode()
    return bild
  } finally {
    URL.revokeObjectURL(adresse)
  }
}

export class Kunst {
  private m: ManifestTeil = {}
  private readonly folgen = new Map<string, Bildfolge>()
  /** Namen, für die ein Platzhalter gezeigt wird */
  readonly fehlend = new Set<string>()

  /** `abbruch` gilt, sobald ein anderes Level geladen wird; danach kommt keine Textur mehr dazu. */
  constructor(
    private readonly szene: Phaser.Scene,
    private readonly level: LevelDef,
    private readonly abbruch: AbortSignal,
  ) {}

  private get texturen() {
    return this.szene.textures
  }

  async lade(fortschritt: (anteil: number) => void): Promise<void> {
    this.m = await ladeManifest()
    if (this.abbruch.aborted) return
    const { atlanten, bilder } = bedarf(this.m, this.level)
    const noetig = new Set([...atlanten, ...bilder])
    // Auch Reste eines abgebrochenen Ladens. Platzhalter hängen an der Welt; neu zeichnen ist billiger als behalten.
    for (const key of this.texturen.getTextureKeys())
      if (key.startsWith('platzhalter:') || (istDatei(key) && !noetig.has(key))) this.texturen.remove(key)

    const offen = [...noetig].filter((key) => !this.texturen.exists(key))
    let fertig = 0
    await Promise.all(
      offen.map(async (key) => {
        await this.ladeDatei(key)
        if (!this.abbruch.aborted) fortschritt(++fertig / offen.length)
      }),
    )
    if (this.abbruch.aborted) return
    fortschritt(1)
  }

  /** Bild oder Atlas. Scheitert es auch beim zweiten Mal, bleibt die Textur weg und der Platzhalter kommt. */
  private async ladeDatei(key: string): Promise<void> {
    const atlas = key.endsWith('.json')
    for (let versuch = 0; versuch < 2 && !this.abbruch.aborted; versuch++) {
      try {
        const [bild, daten] = await Promise.all([
          holeBild(ORDNER + key.replace(/\.json$/, '.webp'), this.abbruch),
          atlas ? hole(ORDNER + key, this.abbruch, (r) => r.json() as Promise<object>) : null,
        ])
        // Ab hier ohne Unterbruch: Nach einem Abbruch entsteht nichts mehr.
        if (this.abbruch.aborted) return
        if (daten) this.texturen.addAtlas(key, bild, daten)
        else this.texturen.addImage(key, bild)
        return
      } catch {
        // nächster Versuch oder Platzhalter
      }
    }
  }

  /** Figur oder Gegenstand, Variante der Welt zuerst. */
  sprite(name: string): Bildfolge {
    let f = this.folgen.get(name)
    if (!f) this.folgen.set(name, (f = this.baueSprite(name)))
    return f
  }

  private baueSprite(name: string): Bildfolge {
    const s = this.m.sprites?.[variante(this.m.sprites, name, this.level.world)]
    if (s?.frames.length && this.hat(s.atlas, s.frames))
      return { key: s.frames.map(() => s.atlas), frame: s.frames, fps: s.fps, loop: true }
    this.fehlend.add(name)
    return this.ausBogen(platzhalterSprite(this.texturen, name, this.level.world), 8, true)
  }

  ronja(art: PlayerAnim): Bildfolge {
    const name = `ronja:${art}`
    let f = this.folgen.get(name)
    if (!f) this.folgen.set(name, (f = this.baueRonja(art)))
    return f
  }

  private baueRonja(art: PlayerAnim): Bildfolge {
    const hund = hundAtlas(this.m, this.level.world)
    const a = hund?.anims?.[art]
    if (hund && a?.frames.length) {
      const key = a.frames.map((f) => hund.atlas.find((seite) => this.hat(seite, [f])))
      if (key.every((k) => k !== undefined)) return { key, frame: a.frames, fps: a.fps, loop: a.loop }
    }
    this.fehlend.add(`ronja_${art}`)
    const b = platzhalterRonja(this.texturen, art, this.level.world === 'bach')
    return this.ausBogen(b, RONJA_FPS[art], art !== 'sprung' && art !== 'fall')
  }

  ebene(i: number): string {
    return (
      this.bild(this.m.worlds?.[this.level.world]?.layers?.[i], `ebene_${i}`) ??
      platzhalterEbene(this.texturen, i, this.level.world)
    )
  }

  /** Bilder der mittleren Ebene in der Reihenfolge, in der sie nebeneinander stehen. */
  mitte(): string[] {
    const mehr = this.m.worlds?.[this.level.world]?.mitte ?? []
    return [this.ebene(1), ...mehr.filter((key) => this.texturen.exists(key))]
  }

  /** Füllung der Bodenlücken, freiwillig. Bild 'unten' ist die einfarbige unterste Zeile. */
  abgrund(): string | null {
    const key = this.m.worlds?.[this.level.world]?.abgrund
    if (!key || !this.texturen.exists(key)) return null
    const t = this.texturen.get(key)
    const { width, height } = t.getSourceImage()
    if (!t.has('unten')) t.add('unten', 0, 0, height - 1, width, 1)
    return key
  }

  /** Textur mit den vier Ausschnitten '0' bis '3'. */
  kachel(art: TileArt): string {
    const key =
      this.bild(this.m.worlds?.[this.level.world]?.tiles?.[art], art) ??
      platzhalterKachel(this.texturen, art, this.level.world)
    const t = this.texturen.get(key)
    if (!t.has('3')) {
      const { width, height } = t.getSourceImage()
      for (let i = 0; i < 4; i++)
        if (!t.has(String(i))) t.add(String(i), 0, (i * width) / 4, 0, width / 4, height)
        else t.get(String(i)).setSize(width / 4, height, (i * width) / 4, 0)
    }
    return key
  }

  /** Klippenrand, freiwillig. */
  rand(seite: RandArt): string | null {
    const key = this.m.worlds?.[this.level.world]?.tiles?.[seite]
    return key && this.texturen.exists(key) ? key : null
  }

  deko(): Bildfolge[] {
    const namen = this.m.worlds?.[this.level.world]?.deko
    if (namen?.length) return namen.map((n) => this.sprite(n))
    return ['deko0', 'deko1', 'deko2'].map((n) => this.sprite(n))
  }

  ui(art: UiArt): string {
    return this.bild(this.m.ui?.[art], `ui_${art}`) ?? platzhalterUi(this.texturen, art)
  }

  private bild(key: string | undefined, name: string): string | null {
    if (key && this.texturen.exists(key)) return key
    this.fehlend.add(name)
    return null
  }

  private hat(key: string, frames: readonly string[]): boolean {
    if (!this.texturen.exists(key)) return false
    const t = this.texturen.get(key)
    return frames.every((f) => t.has(f))
  }

  private ausBogen({ key, bilder }: { key: string; bilder: number }, fps: number, loop: boolean): Bildfolge {
    const frame = Array.from({ length: bilder }, (_, i) => String(i))
    return { key: frame.map(() => key), frame, fps, loop }
  }
}

/** Bildnummer nach `sekunden`. */
export function bildNummer(f: Bildfolge, sekunden: number): number {
  const n = Math.floor(sekunden * f.fps)
  return f.loop ? n % f.frame.length : Math.min(n, f.frame.length - 1)
}

/** Standlinie aller Figuren: so viele Bildpixel über dem unteren Bildrand. */
const STANDLINIE = 16

/** Zeigt Bild i einer Folge, Ursprung auf der Standlinie. Tut nichts, wenn es schon gezeigt wird. */
export function zeigeBild(ziel: Phaser.GameObjects.Image, f: Bildfolge, i: number): void {
  const key = f.key[i]!
  const frame = f.frame[i]!
  if (ziel.texture.key !== key) ziel.setTexture(key, frame)
  else if (ziel.frame.name !== frame) ziel.setFrame(frame)
  else return
  ziel.setOrigin(0.5, 1 - STANDLINIE / ziel.frame.realHeight)
}
