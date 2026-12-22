// Gerenderte Grafik für die Menüs. Fehlt etwas, bleibt die gezeichnete Fassung stehen.
import type { Manifest, UiArt } from '../shared/types'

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

let manifest: Promise<Teilmanifest> | undefined
const atlanten = new Map<string, Promise<Atlas>>()
const bereit = new Map<UiArt, string>()

export function ladeManifest(): Promise<Teilmanifest> {
  manifest ??= fetch(`${ORDNER}manifest.json`)
    .then((a) => {
      if (!a.ok) throw new Error(`Manifest: ${a.status}`)
      return a.json()
    })
    .catch(() => {
      // Beim nächsten Bildschirm nochmals versuchen.
      manifest = undefined
      return {}
    })
  return manifest
}

function ladeBild(pfad: string): Promise<HTMLImageElement> {
  const bild = new Image()
  bild.src = ORDNER + pfad
  return bild.decode().then(() => bild)
}

/** Lädt die Symbole vor, damit sie beim Bildschirmwechsel sofort stehen. Mehrfach aufrufbar. */
export async function ladeSymbole(): Promise<void> {
  const { ui } = await ladeManifest()
  const fehlend = Object.entries(ui ?? {}).filter(([name]) => !bereit.has(name as UiArt))
  await Promise.all(
    fehlend.map(([name, pfad]) =>
      ladeBild(pfad).then(
        () => bereit.set(name as UiArt, ORDNER + pfad),
        () => {},
      ),
    ),
  )
}

export const symbolBild = (name: string): string | undefined => bereit.get(name as UiArt)

/** Setzt ein Bild ein, sobald es geladen ist; sonst bleibt `ersatz` sichtbar. */
export function bildMitErsatz(waehle: (m: Teilmanifest) => string | undefined, ersatz: Node): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'bild'
  el.append(ersatz)
  void ladeManifest()
    .then((m) => {
      const pfad = waehle(m)
      return pfad ? ladeBild(pfad) : undefined
    })
    .then((bild) => {
      if (!bild) return
      bild.alt = ''
      el.replaceChildren(bild)
    })
    .catch(() => {})
  return el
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
export function figur(waehle: (m: Teilmanifest) => Bildfolge | undefined, klasse = ''): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.className = `figur ${klasse}`
  canvas.setAttribute('aria-hidden', 'true')
  canvas.hidden = true

  async function starte() {
    const folge = waehle(await ladeManifest())
    if (!folge?.frames.length) return
    const seiten = await Promise.all(folge.atlas.map(ladeAtlas))
    const bilder = folge.frames.flatMap((name) => {
      const seite = seiten.find((s) => s.frames[name])
      return seite ? [{ ...seite.frames[name]!, bild: seite.bild }] : []
    })
    const ctx = canvas.getContext('2d')
    if (!bilder.length || !ctx) return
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
  starte().catch(() => {})
  return canvas
}

export const ronja = (anim: 'fenster' | 'sitz' | 'schmusen' | 'lauf', klasse = '') =>
  figur((m) => m.ronja?.anims?.[anim] && { ...m.ronja.anims[anim], atlas: m.ronja.atlas }, `ronja ${klasse}`)

export const sprite = (name: string, klasse = '') =>
  figur((m) => {
    const s = m.sprites?.[name]
    return s && { ...s, atlas: [s.atlas], loop: true }
  }, klasse)
