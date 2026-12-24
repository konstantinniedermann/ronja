// Lädt die Bilder eines Levels, gibt nicht mehr gebrauchte frei und liefert Bildfolgen. Zierde darf fehlen; fehlt
// Nötiges, scheitert das Laden. Platzhalter gibt es nur im Entwicklungsserver.
import type Phaser from 'phaser'
import { ORDNER, hole, holeManifest, mehrmals } from '../shared/lader'
import type { LevelDef, PlayerAnim, RandArt, TileArt, UiArt } from '../shared/types'
import { HUD_BILDER, bedarf, hundAtlas, spriteNamen, variante, type ManifestTeil } from './bedarf'
import {
  platzhalterEbene,
  platzhalterKachel,
  platzhalterRonja,
  platzhalterSprite,
  platzhalterUi,
} from './platzhalter'

export interface Bildfolge {
  key: string[]
  frame: string[]
  fps: number
  loop: boolean
}

/** Bewegungen im Spiel; `fenster` gibt es nur im Menü. */
export const ARTEN: readonly PlayerAnim[] = [
  'lauf',
  'sprung',
  'fall',
  'pirouette',
  'sitz',
  'schmusen',
  'treffer',
]
/** Dürfen im Manifest fehlen, dann gilt `fall`. */
export const FREIE_ARTEN = ['segeln', 'wand'] as const satisfies readonly PlayerAnim[]
const RONJA_FPS: Record<PlayerAnim, number> = {
  lauf: 18,
  sprung: 12,
  fall: 10,
  pirouette: 27,
  sitz: 10,
  schmusen: 10,
  treffer: 10,
  fenster: 8,
  segeln: 14,
  wand: 8,
}

const EBENEN = [0, 1, 2]
const KACHELN: readonly TileArt[] = ['boden', 'boden_oben', 'einweg', 'wasser', 'eis']

const istDatei = (key: string) => /\.(json|webp|png)$/.test(key)

async function holeBild(url: string, abbruch: AbortSignal): Promise<HTMLImageElement> {
  const adresse = URL.createObjectURL(await hole(url, (r) => r.blob(), abbruch))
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

  /** Wirft, wenn nach allen Versuchen etwas Nötiges fehlt; `fortschritt(1)` kommt dann nicht. */
  async lade(fortschritt: (anteil: number) => void): Promise<void> {
    this.m = await holeManifest()
    if (this.abbruch.aborted) return
    // Ein Lebenszeichen: Der Wächter im Menü rechnet ab dem letzten Fortschritt, und das Manifest kann dauern.
    fortschritt(0.01)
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
        if (!this.abbruch.aborted) fortschritt(++fertig / (offen.length + 1))
      }),
    )
    if (this.abbruch.aborted) return
    const fehlt = this.fehlt()
    if (fehlt.length > 0 && !import.meta.env.DEV) throw new Error(`Bilder fehlen: ${fehlt.join(', ')}`)
    fortschritt(1)
  }

  /** Nötiges, für das es kein Bild gibt. */
  private fehlt(): string[] {
    const welt = this.m.worlds?.[this.level.world]
    return [
      ...spriteNamen(this.level).filter((n) => !this.findeSprite(n)),
      ...ARTEN.filter((a) => !this.findeRonja(a)).map((a) => `ronja_${a}`),
      ...EBENEN.filter((i) => !this.da(welt?.layers?.[i])).map((i) => `ebene_${i}`),
      ...KACHELN.filter((k) => !this.da(welt?.tiles?.[k])),
      // Freiwillig, aber was das Manifest nennt, muss da sein.
      ...[
        ...(welt?.mitte ?? []),
        welt?.abgrund,
        welt?.senke,
        welt?.tiles?.strom_vor,
        welt?.tiles?.strom_zurueck,
      ].flatMap((key) => (key && !this.da(key) ? [key] : [])),
      ...FREIE_ARTEN.filter(
        (a) => hundAtlas(this.m, this.level.world)?.anims?.[a] && !this.findeRonja(a),
      ).map((a) => `ronja_${a}`),
      ...HUD_BILDER.filter((u) => !this.da(this.m.ui?.[u])).map((u) => `ui_${u}`),
    ]
  }

  /** Bild oder Atlas. Scheitern alle Versuche, bleibt die Textur weg. */
  private async ladeDatei(key: string): Promise<void> {
    const { abbruch } = this
    try {
      const [bild, daten] = await Promise.all([
        mehrmals(() => holeBild(ORDNER + key.replace(/\.json$/, '.webp'), abbruch), abbruch),
        key.endsWith('.json')
          ? mehrmals(() => hole(ORDNER + key, (r) => r.json() as Promise<object>, abbruch), abbruch)
          : null,
      ])
      // Ab hier ohne Unterbruch: Nach einem Abbruch entsteht nichts mehr.
      if (abbruch.aborted) return
      if (daten) this.texturen.addAtlas(key, bild, daten)
      else this.texturen.addImage(key, bild)
    } catch {
      // `lade` prüft am Schluss, ob es ohne geht.
    }
  }

  /** Figur oder Gegenstand, Variante der Welt zuerst. */
  sprite(name: string): Bildfolge {
    let f = this.folgen.get(name)
    if (!f) this.folgen.set(name, (f = this.findeSprite(name) ?? this.ersatzSprite(name)))
    return f
  }

  private findeSprite(name: string): Bildfolge | null {
    const s = this.m.sprites?.[variante(this.m.sprites, name, this.level.world)]
    if (!s?.frames.length || !this.hat(s.atlas, s.frames)) return null
    return { key: s.frames.map(() => s.atlas), frame: s.frames, fps: s.fps, loop: true }
  }

  private ersatzSprite(name: string): Bildfolge {
    this.fehlend.add(name)
    return this.ausBogen(platzhalterSprite(this.texturen, name, this.level.world), 8, true)
  }

  ronja(art: PlayerAnim): Bildfolge {
    const name = `ronja:${art}`
    let f = this.folgen.get(name)
    if (!f) this.folgen.set(name, (f = this.findeRonja(art) ?? this.ersatzRonja(art)))
    return f
  }

  /** `segeln` und `wand`, notfalls `fall`. */
  freieRonja(art: (typeof FREIE_ARTEN)[number]): Bildfolge {
    return this.findeRonja(art) ?? this.ronja('fall')
  }

  private findeRonja(art: PlayerAnim): Bildfolge | null {
    const hund = hundAtlas(this.m, this.level.world)
    const a = hund?.anims?.[art]
    if (!hund || !a?.frames.length) return null
    const key = a.frames.map((f) => hund.atlas.find((seite) => this.hat(seite, [f])))
    return key.every((k) => k !== undefined) ? { key, frame: a.frames, fps: a.fps, loop: a.loop } : null
  }

  private ersatzRonja(art: PlayerAnim): Bildfolge {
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

  /** Was unter der Bodenlinie steht, wo kein Boden ist; freiwillig. Bild 'unten' ist die einfarbige unterste Zeile. */
  fuellung(art: 'abgrund' | 'senke'): string | null {
    const key = this.m.worlds?.[this.level.world]?.[art]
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
    return this.vierteile(key)
  }

  /** Strömung, wie `kachel`; freiwillig, null: Es gilt der gewöhnliche Boden. */
  strom(art: 'strom_vor' | 'strom_zurueck'): string | null {
    const key = this.m.worlds?.[this.level.world]?.tiles?.[art]
    return this.da(key) ? this.vierteile(key) : null
  }

  private vierteile(key: string): string {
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
    return this.da(key) ? key : null
  }

  /** Zierde am Boden, freiwillig. */
  deko(): Bildfolge[] {
    const namen = this.m.worlds?.[this.level.world]?.deko ?? []
    return namen.flatMap((n) => this.findeSprite(n) ?? [])
  }

  ui(art: UiArt): string {
    return this.bild(this.m.ui?.[art], `ui_${art}`) ?? platzhalterUi(this.texturen, art)
  }

  private bild(key: string | undefined, name: string): string | null {
    if (this.da(key)) return key
    this.fehlend.add(name)
    return null
  }

  private da(key: string | undefined): key is string {
    return key !== undefined && this.texturen.exists(key)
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
