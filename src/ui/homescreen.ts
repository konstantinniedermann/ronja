// Dezenter Hinweis, das Spiel auf den Startbildschirm zu legen. Früh gezeigt, weil iPhones den
// Spielstand der Startbildschirm-Fassung getrennt vom Browser führen.
import { h, knopf } from './dom'
import { symbol } from './symbole'
import { MENUE } from './texte'

const SCHLUESSEL = 'ronja-tipp'

interface Installationsfrage extends Event {
  prompt(): Promise<unknown>
}
let frage: Installationsfrage | undefined
let beiFrage: (() => void) | undefined
let weggetippt = false

export function hoereAufInstallation(): void {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    frage = e as Installationsfrage
    beiFrage?.()
  })
}

function schonErledigt(): boolean {
  const installiert =
    matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  try {
    return installiert || weggetippt || localStorage.getItem(SCHLUESSEL) !== null
  } catch {
    return installiert || weggetippt
  }
}

export function homescreenTipp(): HTMLElement {
  const el = h('div', { class: 'tipp' })
  const fertig = () => {
    weggetippt = true
    try {
      localStorage.setItem(SCHLUESSEL, '1')
    } catch {
      // Ohne Speicher gilt es für diese Sitzung.
    }
    el.remove()
  }
  const zeichne = () => {
    if (schonErledigt()) return el.replaceChildren()
    const zu = knopf(MENUE.schliessen, fertig, { symbol: 'schliessen', rund: true, art: 'still' })
    if (frage) {
      const installieren = knopf(
        MENUE.tippInstallieren,
        () => {
          void frage?.prompt().catch(() => {})
          frage = undefined
          fertig()
        },
        { symbol: 'handy', art: 'still' },
      )
      return el.replaceChildren(installieren, zu)
    }
    const text = /iPhone|iPod|iPad/.test(navigator.userAgent)
      ? MENUE.tippIphone
      : /Android/.test(navigator.userAgent)
        ? MENUE.tippAndroid
        : ''
    if (text) el.replaceChildren(symbol('handy'), h('p', {}, text), zu)
  }
  beiFrage = zeichne
  zeichne()
  return el
}
