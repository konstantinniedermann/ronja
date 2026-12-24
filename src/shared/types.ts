// Verträge zwischen Simulation, Levels, Darstellung, Menüs und Grafik.
// Koordinaten: px, y nach unten, Zeile 0 oben. Alle Positionen (auch Ronja) meinen die Mitte der Unterkante.

export type LevelId = 0 | 1 | 2 | 3 | 4 | 5
export const LETZTES_LEVEL: LevelId = 5
export type WorldId = 'haus' | 'garten' | 'wald' | 'bach' | 'dorf' | 'berge'
export type EnemyKind = 'waschmaschine' | 'tumbler' | 'geschirrspueler' | 'backofen'
export type TileKind = 'leer' | 'boden' | 'einweg' | 'wasser' | 'eis' | 'strom_vor' | 'strom_zurueck'
/** Was Ronja in einem Level kann, siehe docs/spec.md §13. */
export type Faehigkeit = 'segeln' | 'wandsprung'
export type EntityKind =
  EnemyKind | 'knochen' | 'kissen' | 'checkpoint' | 'ziel' | 'sofa' | 'plattform' | 'wind' | 'schneeball'

export interface EntityDef {
  id: number
  kind: EntityKind
  x: number
  y: number
}
export interface Hint {
  fromX: number
  textKey: string
  waitForTap: boolean
}
export interface LevelDef {
  id: LevelId
  world: WorldId
  /** px/s */
  speed: number
  /** Kacheln */
  width: number
  height: 11
  /** tiles[row][col] */
  tiles: TileKind[][]
  start: { x: number; y: number }
  entities: EntityDef[]
  hints: Hint[]
  kann: readonly Faehigkeit[]
  /** Familienhund neben der Stelle, an der er etwas vormacht: Sprite `hund_<name>`. Reine Dekoration. */
  lehrer?: { name: string; x: number; y: number }
}

export interface Input {
  down: boolean
  /** neuer Tipp in diesem Tick */
  pressed: boolean
}
export type PlayerAnim =
  'lauf' | 'sprung' | 'fall' | 'pirouette' | 'sitz' | 'schmusen' | 'treffer' | 'fenster' | 'segeln' | 'wand'
export type SimEvent = {
  type:
    | 'sprung'
    | 'pirouette'
    | 'landung'
    | 'knochen'
    | 'kissen'
    | 'ko'
    | 'treffer'
    | 'checkpoint'
    | 'ziel'
    | 'sofa'
    | 'sturz'
    | 'leer'
    | 'segeln'
    | 'wandsprung'
    | 'schneeball'
    | 'blase'
    | 'gerettet'
  x: number
  y: number
  id?: number
}
export interface EntityState {
  id: number
  kind: EntityKind
  x: number
  y: number
  alive: boolean
  vx: number
  vy: number
  timer: number
  phase: 'ruhe' | 'warnung' | 'aktiv'
}
export interface SimState {
  tick: number
  timeMs: number
  status: 'laeuft' | 'wartet' | 'schmust' | 'leer' | 'ziel'
  player: {
    x: number
    y: number
    vx: number
    vy: number
    onGround: boolean
    anim: PlayerAnim
    animTick: number
    invulnerable: number
  }
  entities: EntityState[]
  hearts: number
  bones: number
  pillows: number
  kos: number
  chain: number
  serie: number
  noHit: boolean
  helped: boolean
  /** Ereignisse genau dieses Ticks */
  events: SimEvent[]
  spinUsed: boolean
  spinTicks: number
  coyote: number
  buffer: number
  ownJump: boolean
  hugTicks: number
  checkpointId: number | null
  hintsDone: number[]
  /** Nummern der in diesem Lauf geholten Kissen, 0 bis 2 von links */
  kissen: number[]
  /** So viele Ticks kann Ronja in diesem Flug noch segeln. */
  segelRest: number
  /** In diesem Flug schon gesegelt; das Ereignis kommt nur einmal. */
  gesegelt: boolean
  /** Laufrichtung, nur nach einem Wandsprung -1 */
  richtung: 1 | -1
  /** Rutscht gerade an einer Wand. */
  wand: boolean
  /** So viele Ticks lang geht der Wandsprung noch, nachdem Ronja unten von der Wand gerutscht ist. */
  wandRest: number
  /** Mit Rettungsblase: weiteste Wand, die sie nach links zurückwarf, und wie oft seither. */
  wurfX: number
  wuerfe: number
  /** Tempofaktor aus der Strömung, sonst 1 */
  schub: number
  /** Verlorene Herzen seit dem letzten Menschen */
  patzer: number
  /** Rettungsblase bis zum nächsten Menschen */
  blase: boolean
  /** So viele Ticks lang meldet eine weitere Rettung nichts. */
  rettungStill: number
}
export interface RunResult {
  level: LevelId
  timeMs: number
  bones: number
  pillows: number
  /** Nummern der geholten Kissen, 0 bis 2 von links */
  kissen: number[]
  kos: number
  serie: number
  hearts: number
  noHit: boolean
  helped: boolean
}

/** Wer am Ziel sitzt und wedelt: Sprite `hund_<name>`, 80 px rechts vom Ziel. */
export const GAST: Record<LevelId, string> = {
  0: 'ava',
  1: 'hera',
  2: 'gaius',
  3: 'yuki',
  4: 'tschiggi',
  5: 'ivy',
}

// --- Grafik: public/assets/manifest.json -------------------------------------------------------
// Alle Pfade relativ zu public/assets/. Atlas = Phaser-JSON-Hash (WebP daneben, Name in meta.image),
// beschnittene Bilder mit spriteSourceSize/sourceSize.
// Massstab: 2 Bildpixel = 1 Weltpixel. Standlinie jeder Figur: 16 Bildpixel über dem unteren Bildrand,
// waagrecht mittig. Das gilt für DogAtlas und sprites.

interface Animation {
  frames: string[]
  fps: number
  loop: boolean
}
export interface DogAtlas {
  atlas: string[]
  frameSize: 256
  /** `segeln` und `wand` dürfen fehlen, dann gilt `fall`. */
  anims: Record<Exclude<PlayerAnim, 'segeln' | 'wand'>, Animation> &
    Partial<Record<'segeln' | 'wand', Animation>>
}
export type TileArt = 'boden' | 'boden_oben' | 'einweg' | 'wasser' | 'eis'
export type UiArt =
  | 'herz'
  | 'herz_leer'
  | 'knochen'
  | 'kissen'
  | 'kissen_leer'
  | 'stern'
  | 'stern_leer'
  | 'pause'
  | 'ton_an'
  | 'ton_aus'
export interface SpriteDef {
  atlas: string
  frames: string[]
  fps: number
}
/** rand_links/rand_rechts an der obersten Bodenkachel, `_tief` für die Reihen darunter. */
export type RandArt = 'rand_links' | 'rand_rechts' | 'rand_links_tief' | 'rand_rechts_tief'
export interface WorldArt {
  /** hinten, Mitte, vorne; je 2048 × 1024, waagrecht nahtlos, die hinterste deckend */
  layers: [string, string, string]
  /** Weitere Bilder der mittleren Ebene. Gezeigt wird layers[1], mitte[0], mitte[1], … und von vorn; jede Kante passt an jede. */
  mitte?: string[]
  /** Bilddateien 384 × 96 (4 Kacheln breit, nahtlos): Kachel in Spalte c zeigt Ausschnitt c % 4 */
  tiles: Record<TileArt, string> & Partial<Record<RandArt | 'strom_vor' | 'strom_zurueck', string>>
  /**
   * Füllung der Bodenlücken, 512 × 512, waagrecht nahtlos, Massstab wie `tiles`. Beginnt an der Bodenoberkante
   * mit einer unregelmässigen Kante; die unterste Zeile ist einfarbig und wird nach unten fortgesetzt.
   */
  abgrund?: string
  /**
   * Rückwand für Senken und am Wasser, wo der Boden tiefer als die Grundhöhe liegt: 512 × 256, waagrecht nahtlos,
   * Massstab wie die Kacheln, Oberkante auf Grundhöhe. Die letzte Zeile ist einfarbig und wird nach unten fortgesetzt.
   */
  senke?: string
  /** Schlüssel in `sprites`. rand_*: 96 × 96, transparent, über der äussersten Bodenkachel */
  deko: string[]
}
export interface Manifest {
  ronja: DogAtlas
  /** nur in Welt 'bach', erst dort laden */
  ronjaWeste: DogAtlas
  /** Gibt es `<name>_<welt>`, gilt es in dieser Welt statt `<name>`. */
  sprites: Record<string, SpriteDef>
  worlds: Record<WorldId, WorldArt>
  /** Vorschaubild je Welt für die Levelauswahl, 384 × 384 */
  orte: Record<WorldId, string>
  story: [string, string, string, string]
  /** Bild vor dem Level, 1600 × 900 */
  kapitel?: Partial<Record<LevelId, string>>
  /** story[3] ohne die Hunde, gleiche Masse */
  schlussGrund?: string
  /** Die sieben Hunde aus story[3] als Schleife. `sourceSize` 1600 × 900 deckt sich mit `schlussGrund`. */
  schluss?: SpriteDef
  /** Hintergrund der Levelauswahl, 2048 × 1152. Der Weg führt durch die Orte aus src/ui/screens/levelauswahl.ts. */
  karte?: string
  /** Hintergrund des Titelbilds ohne Ronja, 2048 × 1152 */
  titel?: string
  /** Ronja am Fenster in 512 × 512 fürs Titelbild, gleicher Ausschnitt wie `fenster`; fehlt sie, gilt `fenster` */
  titelRonja?: SpriteDef
  ui: Record<UiArt, string>
}

// --- Testzugang --------------------------------------------------------------------------------
/** `window.__ronja`, nur mit `?test` in der Adresse. */
export interface TestApi {
  /** Startet einen Lauf mit fester Tastenfolge (Taste gehalten je Tick, danach losgelassen). */
  spieleBand(level: LevelId | LevelDef, band: boolean[]): void
  /** Ticks pro Bild vervielfachen, damit Tests kürzer dauern. 1 = normal. */
  tempo(faktor: number): void
  zustand(): SimState | null
  /** Rechenzeit der letzten Bilder in ms (Simulation und Szenen-Update). */
  bildzeiten(): number[]
}
declare global {
  interface Window {
    __ronja?: TestApi
  }
}
