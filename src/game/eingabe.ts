// Der ganze Bildschirm ist die Taste.
import type { Input } from '../shared/types'

/** Sammelt Finger und Tasten zwischen zwei Ticks. */
export class TapInput {
  private finger = new Set<number>()
  private tipps = 0

  down(id: number): void {
    this.finger.add(id)
    this.tipps++
  }
  up(id: number): void {
    this.finger.delete(id)
  }
  cancelAll(): void {
    this.finger.clear()
    this.tipps = 0
  }
  /** Gibt es einen Tipp, den noch kein Tick gesehen hat? */
  get wartend(): boolean {
    return this.tipps > 0
  }
  /** Einmal pro Tick. */
  read(): Input {
    const pressed = this.tipps > 0
    if (pressed) this.tipps--
    return { down: pressed || this.finger.size > 0, pressed }
  }
}

const TASTE = -1
const SPRUNGTASTEN = new Set(['Space', 'ArrowUp'])
const PAUSETASTEN = new Set(['Escape', 'KeyP'])

export interface EingabeZiel {
  /** false: Pause, Menü oder Laden, dann gehört die Eingabe den Menüs */
  aktiv(): boolean
  /** Liegt der Punkt (CSS-Pixel im Spielfeld) auf dem Pause-Knopf? */
  aufPause(x: number, y: number): boolean
  pause(): void
}

/** Verbindet Zeiger und Tastatur mit `tap`. Gibt die Funktion zum Lösen zurück. */
export function bindeEingabe(feld: HTMLElement, tap: TapInput, ziel: EingabeZiel): () => void {
  const ab = new AbortController()
  const opt = { signal: ab.signal }

  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!ziel.aktiv()) return
      const r = feld.getBoundingClientRect()
      if (ziel.aufPause(e.clientX - r.left, e.clientY - r.top)) ziel.pause()
      else tap.down(e.pointerId)
    },
    opt,
  )
  const los = (e: PointerEvent) => tap.up(e.pointerId)
  // Vor allen Menüs: Die behalten Ereignisse auf ihren Knöpfen für sich, der Finger ist trotzdem weg.
  const zuerst = { ...opt, capture: true }
  window.addEventListener('pointerup', los, zuerst)
  window.addEventListener('pointercancel', los, zuerst)

  window.addEventListener(
    'keydown',
    (e) => {
      if (!ziel.aktiv()) return
      if (SPRUNGTASTEN.has(e.code)) {
        e.preventDefault()
        if (!e.repeat) tap.down(TASTE)
      } else if (PAUSETASTEN.has(e.code) && !e.repeat) {
        ziel.pause()
      }
    },
    opt,
  )
  window.addEventListener('keyup', (e) => SPRUNGTASTEN.has(e.code) && tap.up(TASTE), opt)

  // Sonst zeigt das Handy bei langem Druck Lupe oder Menü und zoomt beim Doppeltipp.
  feld.addEventListener('touchstart', (e) => e.preventDefault(), { ...opt, passive: false })
  feld.addEventListener('contextmenu', (e) => e.preventDefault(), opt)
  return () => ab.abort()
}
