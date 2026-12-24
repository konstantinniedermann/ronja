// Gerenderte Grafik für die Menüs.
import { ORDNER, hole, holeManifest, mehrmals } from '../shared/lader'
import type { LevelId, Manifest, WorldId } from '../shared/types'

export const wenigBewegung = () => matchMedia('(prefers-reduced-motion: reduce)').matches

type Teilmanifest = Partial<Manifest>
export interface Bildfolge {
  atlas: string[]
  frames: string[]
  fps: number
  loop: boolean
  /** Ab diesem Bild beginnt die Schleife; was davor steht, kommt nur einmal. */
  schleifeAb?: number
}
interface Rechteck {
  x: number
  y: number
  w: number
  h: number
}
interface AtlasBild {
  frame: Rechteck
  spriteSourceSize: Rechteck
  sourceSize: { w: number; h: number }
}
interface AtlasDaten {
  frames: Record<string, AtlasBild>
  meta: { image: string }
}
interface Atlas {
  frames: Record<string, AtlasBild>
  bild: HTMLImageElement
}

const atlanten = new Map<string, Promise<Atlas>>()
const bereit = new Map<string, string>()

/** Ohne Manifest bleiben die Bilder weg; der nächste Bildschirm versucht es nochmals. */
export const ladeManifest = (): Promise<Teilmanifest> => holeManifest().catch(() => ({}))

/** So lange darf ein Bild auf sich warten lassen, für das es einen Ersatz gibt. */
const FRIST_MS = 8000

/** Scheitert nach `FRIST_MS`, auch wenn die Verbindung nur hängt. */
function mitFrist<T>(arbeit: Promise<T>): Promise<T> {
  return new Promise((fertig, gescheitert) => {
    const frist = setTimeout(() => gescheitert(new Error('dauert zu lange')), FRIST_MS)
    arbeit.then(fertig, gescheitert).finally(() => clearTimeout(frist))
  })
}

function ladeBild(pfad: string): Promise<HTMLImageElement> {
  return mehrmals(async () => {
    const bild = new Image()
    bild.src = ORDNER + pfad
    await bild.decode()
    return bild
  })
}

/** Scheitert auch, wenn das Manifest das Bild nicht nennt. */
async function holeBild(waehle: (m: Teilmanifest) => string | undefined): Promise<HTMLImageElement> {
  const pfad = waehle(await ladeManifest())
  if (!pfad) throw new Error('nicht im Manifest')
  return ladeBild(pfad)
}

/** Lädt Symbole und Ortsbilder vor, damit sie beim Bildschirmwechsel sofort stehen. Mehrfach aufrufbar. */
export async function ladeVor(): Promise<void> {
  const { ui, orte } = await ladeManifest()
  const fehlend = Object.entries({ ...ui, ...orte }).filter(([name]) => !bereit.has(name))
  await Promise.all(
    fehlend.map(([name, pfad]) =>
      ladeBild(pfad).then(
        () => bereit.set(name, ORDNER + pfad),
        () => {},
      ),
    ),
  )
}

export const symbolBild = (name: string): string | undefined => bereit.get(name)

/** Bild aus dem Manifest; bis es geladen ist, bleibt die Fläche leer. */
function bild(klasse: string, waehle: (m: Teilmanifest) => string | undefined): HTMLDivElement {
  const el = document.createElement('div')
  el.className = `bild ${klasse}`
  holeBild(waehle)
    .then((geladen) => {
      geladen.alt = ''
      el.append(geladen)
    })
    .catch(() => {})
  return el
}

/** Hintergrund des Titelbilds. Fehlt er, kommt die gezeichnete Stube. Bis dahin bleibt die Bühne ganz leer. */
export function titelBild(ersatz: () => Node): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'buehne'
  mitFrist(holeBild((m) => m.titel)).then(
    (geladen) => {
      geladen.alt = ''
      el.classList.add('gerendert', 'steht')
      el.prepend(geladen)
    },
    () => {
      el.classList.add('steht')
      el.prepend(ersatz())
    },
  )
  return el
}

/** Gemalte Karte hinter der Levelauswahl. Fehlt sie, kommt die gezeichnete. */
export function kartenBild(ersatz: () => Node): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'landschaft'
  mitFrist(holeBild((m) => m.karte)).then(
    (geladen) => {
      geladen.alt = ''
      el.append(geladen)
    },
    () => el.append(ersatz()),
  )
  return el
}

/** Rundbild eines Orts. Schon vorgeladen steht es ohne Verzögerung. */
export function ortBild(welt: WorldId): HTMLDivElement {
  const da = bereit.get(welt)
  if (!da) return bild('ort-foto', (m) => m.orte?.[welt])
  const el = document.createElement('div')
  el.className = 'bild ort-foto'
  const img = new Image()
  img.decoding = 'sync'
  img.src = da
  img.alt = ''
  el.append(img)
  return el
}

/** Bild `nr` der Geschichte. */
export const geschichtsBild = (nr: number) => bild('comic-bild', (m) => m.story?.[nr])
export const ladeGeschichtsBild = (nr: number) => holeBild((m) => m.story?.[nr])

/** Bild vor dem ersten Start eines Levels. Fehlt es, kommt `ersatz`. */
export function kapitelBild(id: LevelId, ersatz: () => Node): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'bild comic-bild'
  mitFrist(ladeKapitelBild(id)).then(
    (geladen) => {
      geladen.alt = ''
      el.append(geladen)
    },
    () => el.append(ersatz()),
  )
  return el
}
export const ladeKapitelBild = (id: LevelId) => holeBild((m) => m.kapitel?.[id])

const schlussFolge: Wahl = (m) =>
  m.schlussGrund && m.schluss ? { ...m.schluss, atlas: [m.schluss.atlas], loop: true } : undefined

/** Schon während des Finales aufrufen, dann steht das Schlussbild sofort. */
export async function ladeSchluss(): Promise<void> {
  const m = await ladeManifest()
  const folge = schlussFolge(m)
  const teile = folge ? [ladeBild(m.schlussGrund!), ...folge.atlas.map(ladeAtlas)] : [ladeBild(m.story![3])]
  await Promise.all(teile)
}

/** Letztes Bild der Geschichte: Die Hunde bewegen sich vor dem leeren Grund. Fehlt etwas, kommt das Standbild. */
export function schlussBild(nr: number): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'bild comic-bild'
  const canvas = leinwand('schluss-hunde')
  const beide = async () => {
    const m = await ladeManifest()
    if (!m.schlussGrund) throw new Error('kein Grund')
    // Erst zusammen einhängen: Ein leerer Grund ohne Hunde wäre schlimmer als nichts.
    const [grund, los] = await Promise.all([ladeBild(m.schlussGrund), bereiteFigurVor(canvas, schlussFolge)])
    return { grund, los }
  }
  mitFrist(beide()).then(
    ({ grund, los }) => {
      grund.alt = ''
      el.append(grund, canvas)
      los()
    },
    () => el.replaceWith(bild('comic-bild', (m) => m.story?.[nr])),
  )
  return el
}

function ladeAtlas(pfad: string): Promise<Atlas> {
  let atlas = atlanten.get(pfad)
  if (!atlas) {
    atlas = (async () => {
      const daten = await mehrmals(() => hole(ORDNER + pfad, (r) => r.json() as Promise<AtlasDaten>))
      const ordner = pfad.slice(0, pfad.lastIndexOf('/') + 1)
      return { frames: daten.frames, bild: await ladeBild(ordner + daten.meta.image) }
    })()
    atlas.catch(() => atlanten.delete(pfad))
    atlanten.set(pfad, atlas)
  }
  return atlas
}

type Wahl = (m: Teilmanifest) => Bildfolge | undefined

function leinwand(klasse: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.className = `figur ${klasse}`
  canvas.setAttribute('aria-hidden', 'true')
  canvas.hidden = true
  return canvas
}

/** Lädt eine Bildfolge. Das Ergebnis zeigt sie auf dem Canvas, der dann schon im Dokument steht. */
async function bereiteFigurVor(canvas: HTMLCanvasElement, wahl: Wahl): Promise<() => void> {
  const folge = wahl(await ladeManifest())
  if (!folge?.frames.length) throw new Error('keine Bildfolge')
  const seiten = await Promise.all(folge.atlas.map(ladeAtlas))
  const bilder = folge.frames.flatMap((name) => {
    const seite = seiten.find((s) => s.frames[name])
    return seite ? [{ ...seite.frames[name]!, bild: seite.bild }] : []
  })
  const ctx = canvas.getContext('2d')
  if (!bilder.length || !ctx) throw new Error('keine Bilder')
  const { schleifeAb = 0 } = folge

  return () => {
    canvas.width = bilder[0]!.sourceSize.w
    canvas.height = bilder[0]!.sourceSize.h
    canvas.hidden = false

    let gezeigt = -1
    let beginn: number | undefined
    const zeichne = (nr: number) => {
      if (nr === gezeigt) return
      gezeigt = nr
      const { frame: f, spriteSourceSize: ziel, bild } = bilder[nr]!
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(bild, f.x, f.y, f.w, f.h, ziel.x, ziel.y, f.w, f.h)
    }
    if (wenigBewegung()) return zeichne(Math.min(schleifeAb, bilder.length - 1))
    zeichne(0)
    const takt = (t: number) => {
      if (!canvas.isConnected) return
      beginn ??= t
      const nr = Math.floor(((t - beginn) / 1000) * folge.fps)
      if (nr < bilder.length) zeichne(nr)
      else
        zeichne(
          folge.loop ? schleifeAb + ((nr - schleifeAb) % (bilder.length - schleifeAb)) : bilder.length - 1,
        )
      requestAnimationFrame(takt)
    }
    requestAnimationFrame(takt)
  }
}

/** Spielt eine Bildfolge aus einem Phaser-Atlas (JSON-Hash, beschnitten) auf einem Canvas ab; gelingt es nicht, kommt `ersatz`. */
export function figur(waehle: Wahl, klasse = '', ersatz?: Wahl): HTMLCanvasElement {
  const canvas = leinwand(klasse)
  const vorbereitet = bereiteFigurVor(canvas, waehle)
  ;(ersatz ? mitFrist(vorbereitet).catch(() => bereiteFigurVor(canvas, ersatz)) : vorbereitet)
    .then((los) => los())
    .catch(() => {})
  return canvas
}

const ronjaFolge =
  (anim: 'fenster' | 'sitz' | 'schmusen' | 'lauf'): Wahl =>
  (m) =>
    m.ronja?.anims?.[anim] && { ...m.ronja.anims[anim], atlas: m.ronja.atlas }

export const ronja = (anim: 'fenster' | 'sitz' | 'schmusen' | 'lauf', klasse = '') =>
  figur(ronjaFolge(anim), `ronja ${klasse}`)

/** Schüttelt sich kurz und sitzt dann vergnügt da. */
export const ronjaSchuettelt = (klasse = '') =>
  figur((m) => {
    const { treffer, sitz } = m.ronja?.anims ?? {}
    if (!m.ronja || !treffer || !sitz) return undefined
    const vorher = [...treffer.frames, ...treffer.frames, ...treffer.frames]
    return {
      ...sitz,
      atlas: m.ronja.atlas,
      frames: [...vorher, ...sitz.frames],
      loop: true,
      schleifeAb: vorher.length,
    }
  }, `ronja ${klasse}`)

/** Ronja von hinten auf dem Titelbild: scharf, wenn es das Bild gibt, sonst die aus dem Spiel. */
export const titelRonja = (klasse = '') =>
  figur(
    (m) => m.titelRonja && { ...m.titelRonja, atlas: [m.titelRonja.atlas], loop: true },
    `ronja ${klasse}`,
    ronjaFolge('fenster'),
  )

export const sprite = (name: string, klasse = '') =>
  figur((m) => {
    const s = m.sprites?.[name]
    return s && { ...s, atlas: [s.atlas], loop: true }
  }, klasse)
