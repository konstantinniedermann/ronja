// Gerenderte Grafik für die Menüs.
import type { Manifest, WorldId } from '../shared/types'

export const wenigBewegung = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const ORDNER = 'assets/'

type Teilmanifest = Partial<Manifest>
export interface Bildfolge {
  atlas: string[]
  frames: string[]
  fps: number
  loop: boolean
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
interface Atlas {
  frames: Record<string, AtlasBild>
  bild: HTMLImageElement
}

const NEUER_VERSUCH_MS = 600

/** Ein kurzer Aussetzer im Netz soll keine leere Fläche hinterlassen: nach einer Pause ein zweiter Versuch. */
const zweimal = <T>(tun: () => Promise<T>): Promise<T> =>
  tun().catch(() => new Promise((ok) => setTimeout(ok, NEUER_VERSUCH_MS)).then(tun))

let manifest: Promise<Teilmanifest> | undefined
const atlanten = new Map<string, Promise<Atlas>>()
const bereit = new Map<string, string>()

export function ladeManifest(): Promise<Teilmanifest> {
  manifest ??= zweimal(async () => {
    const a = await fetch(`${ORDNER}manifest.json`)
    if (!a.ok) throw new Error(`Manifest: ${a.status}`)
    return a.json()
  }).catch(() => {
    // Beim nächsten Bildschirm nochmals versuchen.
    manifest = undefined
    return {}
  })
  return manifest
}

function ladeBild(pfad: string): Promise<HTMLImageElement> {
  return zweimal(async () => {
    const bild = new Image()
    bild.src = ORDNER + pfad
    await bild.decode()
    return bild
  })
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
  void ladeManifest()
    .then((m) => {
      const pfad = waehle(m)
      return pfad ? ladeBild(pfad) : undefined
    })
    .then((geladen) => {
      if (!geladen) return
      geladen.alt = ''
      el.append(geladen)
    })
    .catch(() => {})
  return el
}

/** Hintergrund des Titelbilds. Fehlt er, kommt die gezeichnete Stube. */
export function titelBild(ersatz: () => Node): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'buehne'
  void ladeManifest()
    .then((m) => (m.titel ? ladeBild(m.titel) : Promise.reject(new Error('kein Titelbild'))))
    .then(
      (geladen) => {
        geladen.alt = ''
        el.classList.add('gerendert')
        el.prepend(geladen)
      },
      () => el.prepend(ersatz()),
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

/** Bild `nr` der Geschichte; das nächste lädt schon im Hintergrund. */
export function geschichtsBild(nr: number): HTMLDivElement {
  void ladeManifest()
    .then(async (m) => {
      const naechstes = m.story?.[nr + 1]
      if (naechstes) await ladeBild(naechstes)
    })
    .catch(() => {})
  return bild('comic-bild', (m) => m.story?.[nr])
}

function ladeAtlas(pfad: string): Promise<Atlas> {
  let atlas = atlanten.get(pfad)
  if (!atlas) {
    atlas = (async () => {
      const daten = await (await fetch(ORDNER + pfad)).json()
      const ordner = pfad.slice(0, pfad.lastIndexOf('/') + 1)
      return { frames: daten.frames, bild: await ladeBild(ordner + daten.meta.image) }
    })()
    atlas.catch(() => atlanten.delete(pfad))
    atlanten.set(pfad, atlas)
  }
  return atlas
}

/** Spielt eine Bildfolge aus einem Phaser-Atlas (JSON-Hash, beschnitten) auf einem Canvas ab. */
type Wahl = (m: Teilmanifest) => Bildfolge | undefined
export function figur(waehle: Wahl, klasse = '', ersatz?: Wahl): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.className = `figur ${klasse}`
  canvas.setAttribute('aria-hidden', 'true')
  canvas.hidden = true

  async function starte(wahl: Wahl) {
    const folge = wahl(await ladeManifest())
    if (!folge?.frames.length) throw new Error('keine Bildfolge')
    const seiten = await Promise.all(folge.atlas.map(ladeAtlas))
    const bilder = folge.frames.flatMap((name) => {
      const seite = seiten.find((s) => s.frames[name])
      return seite ? [{ ...seite.frames[name]!, bild: seite.bild }] : []
    })
    const ctx = canvas.getContext('2d')
    if (!bilder.length || !ctx) throw new Error('keine Bilder')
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
    zeichne(0)
    if (wenigBewegung()) return
    const takt = (t: number) => {
      if (!canvas.isConnected) return
      beginn ??= t
      const nr = Math.floor(((t - beginn) / 1000) * folge.fps)
      zeichne(folge.loop ? nr % bilder.length : Math.min(nr, bilder.length - 1))
      requestAnimationFrame(takt)
    }
    requestAnimationFrame(takt)
  }
  starte(waehle)
    .catch(() => ersatz && starte(ersatz))
    .catch(() => {})
  return canvas
}

const ronjaFolge =
  (anim: 'fenster' | 'sitz' | 'schmusen' | 'lauf'): Wahl =>
  (m) =>
    m.ronja?.anims?.[anim] && { ...m.ronja.anims[anim], atlas: m.ronja.atlas }

export const ronja = (anim: 'fenster' | 'sitz' | 'schmusen' | 'lauf', klasse = '') =>
  figur(ronjaFolge(anim), `ronja ${klasse}`)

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
